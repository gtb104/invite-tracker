<script lang="ts">
	import { untrack } from 'svelte';
	import * as store from '../lib/data';
	import { toast, errorMessage } from '../lib/ui.svelte';
	import Dashboard from './Dashboard.svelte';
	import Login from './Login.svelte';
	import EventEditor from './EventEditor.svelte';
	let creating = $state(false);
	let { selection = $bindable() }: { selection: string } = $props();
	let pending = $state.raw(load(untrack(() => selection)));
	async function load(eventId = '') {
		const user = store.user();
		if (!user) return { kind: 'login' } as const;
		if (!(await store.isHost())) return { kind: 'denied', uid: user.uid } as const;
		const events = await store.events();
		const event = events.find((e) => e.id === eventId) ?? events[0];
		if (!event) return { kind: 'empty' } as const;
		const [invites, contacts] = await Promise.all([store.invites(event), store.contacts()]);
		return { kind: 'dashboard', events, event, invites, contacts } as const;
	}
	async function refresh(eventId = selection) {
		creating = false;
		selection = eventId;
		pending = load(eventId);
	}
	async function signout() {
		try {
			await store.logout();
			await refresh('');
		} catch (err) {
			toast(errorMessage(err));
		}
	}
</script>

{#await pending}
	<p class="loading">Loading dashboard…</p>
{:then page}
	{#if page.kind === 'login'}
		<Login done={() => refresh()} />
	{:else if page.kind === 'denied'}
		<section class="panel narrow">
			<h1>Host access needed</h1>
			<p>This account hasn’t been added as a host yet. Follow the host setup steps in README.md.</p>
			<p>Your user ID: <code>{page.uid}</code></p>
			<button id="signout" class="secondary" onclick={signout}>Sign out</button>
		</section>
	{:else if page.kind === 'empty'}
		<section class="panel narrow">
			<h1>Create your first celebration</h1>
			<p>Add the details your guests will see on their invitations.</p>
			<button id="new-event" class="button" onclick={() => (creating = true)}>
				New celebration
			</button>
		</section>
	{:else}
		<Dashboard
			event={page.event}
			events={page.events}
			invites={page.invites}
			contacts={page.contacts}
			{refresh}
			{signout}
			create={() => (creating = true)}
		/>
	{/if}
{:catch err}
	<section class="panel narrow">
		<h1>We couldn’t load this page.</h1>
		<p>{errorMessage(err)}</p>
		<button class="button" onclick={() => refresh()}>Try again</button>
	</section>
{/await}
{#if creating}<EventEditor close={() => (creating = false)} saved={refresh} />{/if}
