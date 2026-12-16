<script lang="ts">
	import Dialog from './Dialog.svelte';

	import type { Contact, Celebration, Invitation } from '../lib/types';
	import { copy } from '../lib/ui.svelte';

	import { emailDraft } from '../lib/model';
	let {
		event,
		invite,
		contact,
		close,
	}: { event: Celebration; invite: Invitation; contact?: Contact; close: () => void } = $props();
	const draft = $derived(emailDraft(event, invite));
</script>

<Dialog title="Your invitation email" {close}>
	<div class="dialog-head">
		<h2>Your invitation email</h2>
		<button class="text-button" id="close-dialog" onclick={close}>Close</button>
	</div>
	<p>To: {contact?.email || 'No email saved'}</p>
	<label>
		Subject
		<input id="draft-subject" readonly value={draft.subject} />
	</label>
	<button class="secondary" id="copy-subject" onclick={() => copy(draft.subject)}>
		Copy subject
	</button>
	<label>
		Message
		<textarea id="draft-body" rows="12" readonly value={draft.body}></textarea>
	</label>
	<button class="button" id="copy-body" onclick={() => copy(draft.body)}>Copy message</button>
	<p class="hint">
		After sending it from your email app, mark this invitation as sent in the dashboard.
	</p>
</Dialog>
