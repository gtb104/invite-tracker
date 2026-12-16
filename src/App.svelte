<script lang="ts">
	import * as store from './lib/data';
	import { parseRoute } from './lib/routes';
	import { notice, errorMessage, errorCode } from './lib/ui.svelte';
	import Guest from './components/Guest.svelte';
	import Host from './components/Host.svelte';
	let selection = $state('');
	let hash = $state(location.hash);
	let route = $derived(parseRoute(hash));
	const ready = store.init();
	async function resolvePage(path: ReturnType<typeof parseRoute>) {
		await ready;
		try {
			if (path.kind === 'invite') {
				const invite = await store.invite(path.eventId, path.token);
				if (invite?.details) return { eventId: path.eventId, details: invite.details, invite };
			}
			if (path.kind === 'preview' && (await store.isHost())) {
				const details = await store.event(path.eventId);
				if (details) return { eventId: path.eventId, details, invite: null };
			}
		} catch (e) {
			if (errorCode(e) !== 'permission-denied') throw e;
		}
		return null;
	}
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />
<main id="app">
	{#key hash}
		{#await resolvePage(route)}
			<p class="loading">Preparing your invitation…</p>
		{:then page}
			{#if route.kind === 'host'}<Host bind:selection />
			{:else if page}<Guest {...page} />
			{:else}
				<section class="panel narrow">
					<p class="eyebrow">PRIVATE INVITATION</p>
					<h1>{route.kind === 'home' ? 'You’re invited' : 'Invitation unavailable'}</h1>
					<p>
						{route.kind === 'home'
							? 'Open the personal link in your email to view the event details and RSVP.'
							: 'Please check your link or ask your host for another invitation.'}
					</p>
				</section>
			{/if}
		{:catch error}
			<section class="panel narrow">
				<h1>We couldn’t load this page.</h1>
				<p>{errorMessage(error)}</p>
				<button class="button" id="retry" onclick={() => location.reload()}>Try again</button>
			</section>
		{/await}
	{/key}
</main>
<nav class="bottom-nav">
	<a href={route.kind === 'host' ? './' : '#host'} id="host-nav">
		{route.kind === 'host' ? 'Home' : 'Host dashboard'}
	</a>
</nav>
<div id="toast" class:show={!!notice.text} role="status" aria-live="polite">{notice.text}</div>
