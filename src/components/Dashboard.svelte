<script lang="ts">
	import * as store from '../lib/data';
	import type { Contact, Celebration, Invitation, Saved } from '../lib/types';
	import { errorMessage, toast } from '../lib/ui.svelte';

	import { untrack } from 'svelte';
	import FamilyCard from './FamilyCard.svelte';
	import Contacts from './Contacts.svelte';
	import ImportContacts from './ImportContacts.svelte';
	import { dateLabel, totals } from '../lib/model';
	import { exportPdf } from '../lib/files';
	let {
		event,
		events,
		contacts,
		invites: initial,
		create,
		refresh,
		signout,
	}: {
		event: Celebration;
		events: Celebration[];
		contacts: Contact[];
		invites: Invitation[];
		create: () => void;
		refresh: Saved;
		signout: () => void;
	} = $props();
	let invites = $state(untrack(() => initial));
	const loaded = new Date();
	let filter = $state('all'),
		editing = $state(''),
		importing = $state(false),
		saving = $state(false),
		exporting = $state(false);
	const counts = $derived(totals(invites));
	const rows = $derived(
		invites.filter(
			(i) => filter === 'all' || (filter === 'unsent' ? !i.sent : i.status === filter),
		),
	);
	const available = $derived(contacts.filter((c) => !invites.some((i) => i.contactId === c.id)));
	const saved = () => refresh(event.id);
	async function exportReport() {
		exporting = true;
		try {
			await exportPdf(event, await store.responses(event.id));
		} catch (err) {
			toast(errorMessage(err));
		} finally {
			exporting = false;
		}
	}
	async function add(ev: SubmitEvent & { currentTarget: HTMLFormElement }) {
		ev.preventDefault();
		if (saving) return;
		const data = new FormData(ev.currentTarget);
		const contact = available.find((c) => c.id === data.get('contact'));
		const name = contact?.name ?? String(data.get('name') ?? '').trim();
		const email = contact?.email ?? String(data.get('email') ?? '').trim();
		if (!name || !email) return toast('Enter a family name and email.');
		saving = true;
		try {
			await store.addFamily(event, name, email, contact?.id);
			await saved();
			if (!contact) toast('Family invitation created. Open Email draft to copy it.');
		} catch (err) {
			toast(errorMessage(err));
		} finally {
			saving = false;
		}
	}
</script>

<section class="dashboard">
	<div class="dashboard-heading">
		<div>
			<p class="eyebrow">HOST SPACE</p>
			<h1>The guest list</h1>
			<p>{event.title} · {dateLabel(event.date)}</p>
		</div>
		<div class="header-actions">
			<button id="import" onclick={() => (importing = true)} class="secondary">
				Import Contacts
			</button>
			<button
				id="manage"
				onclick={() => (editing = contacts[0].id)}
				class="secondary"
				disabled={!contacts.length}
			>
				Manage contacts
			</button>
			<button id="refresh" onclick={() => saved()} class="secondary">Refresh responses</button>
			<button id="signout" onclick={signout} class="text-button">Sign out</button>
		</div>
	</div>
	<div class="event-switch">
		<label>
			Celebration
			<select id="event-select" value={event.id} onchange={(ev) => refresh(ev.currentTarget.value)}>
				{#each events as item}<option value={item.id}>{item.title}</option>{/each}
			</select>
		</label>
		<button id="new-event" onclick={create} class="secondary">New celebration</button>
		<a class="text-link" href="#event/{event.id}">Preview invitation</a>
	</div>
	<div class="report-actions">
		<button class="secondary" id="pdf" disabled={exporting} onclick={exportReport}>
			{exporting ? 'Preparing PDF…' : 'Export attendance PDF'}
		</button>
		<span class="hint">Includes confirmed headcounts and all notes from attending families.</span>
	</div>
	<div class="stats">
		<div>
			<strong>{counts.adults + counts.children}</strong>
			<span>Guests attending</span>
			<small>{counts.adults} adults · {counts.children} children</small>
		</div>
		<div>
			<strong>{counts.accepted}</strong>
			<span>Families attending</span>
		</div>
		<div>
			<strong>{counts.pending}</strong>
			<span>Awaiting response</span>
		</div>
		<div>
			<strong>{counts.declined}</strong>
			<span>Declined</span>
		</div>
	</div>
	<div class="dashboard-columns">
		<section class="panel guest-list">
			<div class="list-head">
				<h2>
					Family invitations
					<span class="badge">{invites.length}</span>
				</h2>
				<label class="sr-only" for="filter">Filter invitations</label>
				<select id="filter" bind:value={filter}>
					<option value="all">All families</option>
					<option value="pending">Awaiting response</option>
					<option value="accepted">Attending</option>
					<option value="declined">Declined</option>
					<option value="unsent">Not sent</option>
				</select>
			</div>
			<div id="family-list">
				{#each rows as i (i.id)}
					<FamilyCard
						invite={i}
						{event}
						contact={contacts.find((c) => c.id === i.contactId)}
						edit={(id) => (editing = id)}
						{saved}
						sent={(value) => {
							i.sent = value;
						}}
					/>
				{:else}<div class="empty">
						<h3>No families here yet.</h3>
						<p>Add a family to prepare their personal invitation.</p>
					</div>
				{/each}
			</div>
		</section>
		<aside>
			<section class="panel">
				<p class="eyebrow">MAKE ROOM AT THE TABLE</p>
				<h2>Invite a family</h2>
				<form id="family-form" onsubmit={add}>
					<label>
						Contact or family name
						<input name="name" autocomplete="name" required maxlength="120" />
					</label>
					<label>
						Email address
						<input name="email" type="email" autocomplete="email" required maxlength="254" />
					</label>
					<button class="button" type="submit" disabled={saving}>Create invitation</button>
				</form>
			</section>
			<section class="panel reuse">
				<h2>A familiar face?</h2>
				<p>Bring a saved family contact into this celebration.</p>
				<form id="reuse-form" onsubmit={add}>
					<label class="sr-only" for="contact-select">Saved family</label>
					<select id="contact-select" name="contact" required>
						<option value="">Choose a saved contact</option>
						{#each available as c}<option value={c.id}>{c.name}</option>{/each}
					</select>
					<button class="secondary" type="submit" disabled={saving}>Invite saved family</button>
				</form>
			</section>
			<p class="hint">
				Responses are current as of
				{loaded.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Refresh to check
				for new RSVPs.
			</p>
		</aside>
	</div>
</section>
{#if editing}<Contacts {contacts} selected={editing} {saved} close={() => (editing = '')} />{/if}
{#if importing}<ImportContacts {contacts} {saved} close={() => (importing = false)} />{/if}
