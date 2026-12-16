<script lang="ts">
	import Dialog from './Dialog.svelte';
	import * as store from '../lib/data';
	import type { Contact, Celebration, Invitation, Saved } from '../lib/types';
	import { errorMessage, toast, copy } from '../lib/ui.svelte';

	import EmailDraft from './EmailDraft.svelte';
	import { invitationLink } from '../lib/model';
	let {
		invite,
		event,
		contact,
		edit,
		saved,
		sent,
	}: {
		invite: Invitation;
		event: Celebration;
		contact?: Contact;
		edit: (id: string) => void;
		saved: Saved;
		sent: (value: boolean) => void;
	} = $props();
	let draft = $state(false),
		removing = $state(false),
		busy = $state(false);
	const labels = { pending: 'Awaiting reply', accepted: 'Attending', declined: 'Declined' };
	async function mark(input: HTMLInputElement) {
		const value = input.checked;
		busy = true;
		try {
			await store.markSent(event.id, invite.id, value);
			sent(value);
		} catch (err) {
			input.checked = invite.sent;
			toast(errorMessage(err));
		} finally {
			busy = false;
		}
	}
</script>

<article class="family">
	<div class="family-top">
		<div>
			<h3>{invite.name}</h3>
			<p>{contact?.email || ''}</p>
		</div>
		<span class="status {invite.status}">{labels[invite.status]}</span>
	</div>
	{#if invite.status === 'accepted'}<p class="headcount">
			{invite.adults} adults · {invite.children} children
		</p>{/if}
	{#if invite.notes}<div class="family-note">
			<strong>Guest note</strong>
			<p>{invite.notes}</p>
		</div>{/if}
	<div class="family-actions">
		<button class="secondary" data-draft={invite.id} onclick={() => (draft = true)}>
			Email draft
		</button>
		<button
			class="text-button"
			data-link={invite.id}
			onclick={() => copy(invitationLink(event.id, invite.id))}
		>
			Copy link
		</button>
		<label class="sent">
			<input
				type="checkbox"
				data-sent={invite.id}
				checked={invite.sent}
				disabled={busy}
				onchange={(ev) => mark(ev.currentTarget)}
			/> Sent
		</label>
	</div>
	<div class="record-actions">
		{#if contact}<button
				class="text-button"
				data-edit={invite.contactId}
				onclick={() => edit(invite.contactId)}
			>
				Edit contact
			</button>{/if}
		<button class="text-button danger" data-remove={invite.id} onclick={() => (removing = true)}>
			Remove invitation
		</button>
	</div>
</article>
{#if draft}<EmailDraft {event} {invite} {contact} close={() => (draft = false)} />{/if}
{#if removing}
	<Dialog
		title="Remove invitation?"
		close={() => (removing = false)}
		submit="Remove invitation"
		danger
		save={async () => {
			await store.removeInvitation(event.id, invite.id);
			await saved();
		}}
	>
		<p>Remove {invite.name} from {event.title}?</p>
		<p>
			This permanently deletes the RSVP and notes and disables the invitation link. Saved contacts
			and other events are unaffected.
		</p>
	</Dialog>
{/if}
