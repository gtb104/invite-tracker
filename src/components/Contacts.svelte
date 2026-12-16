<script lang="ts">
	import { untrack } from 'svelte';
	import Dialog from './Dialog.svelte';
	import { updateContact, deleteContact } from '../lib/data';
	import type { Contact, Saved } from '../lib/types';
	let {
		contacts,
		selected,
		saved,
		close,
	}: { contacts: Contact[]; selected: string; saved: Saved; close: () => void } = $props();
	let id = $state(untrack(() => selected)),
		deleting = $state(false);
	const current = $derived(contacts.find((c) => c.id === id)!);
	async function save(form: FormData) {
		const name = String(form.get('family')).trim();
		if (!name) throw Error('Enter a family name.');
		await updateContact(id, name, String(form.get('email')).trim());
		await saved();
	}
</script>

<Dialog title="Manage contacts" {close} {save} submit="Save changes">
	<label>
		Saved contact<select name="contact" bind:value={id}>
			{#each contacts as c}<option value={c.id}>{c.name} · {c.email}</option>{/each}
		</select>
	</label>
	{#key id}
		<label>
			Contact or family name<input name="family" value={current.name} required maxlength="120" />
		</label>
		<label>
			Email address<input
				name="email"
				type="email"
				value={current.email}
				required
				maxlength="254"
			/>
		</label>
	{/key}
	<p class="hint">
		Name changes update greetings across all linked invitations. Links and RSVPs stay the same.
	</p>
	<button
		type="button"
		class="text-button danger"
		id="delete-contact"
		onclick={() => (deleting = true)}
	>
		Delete contact
	</button>
</Dialog>
{#if deleting}
	<Dialog
		title="Delete contact?"
		close={() => (deleting = false)}
		danger
		submit="Delete contact"
		save={async () => {
			await deleteContact(id);
			await saved();
		}}
	>
		<p>Permanently delete {current.name} ({current.email}) from saved contacts?</p>
		<p>
			Existing invitations keep their names, working links and RSVPs. To revoke a link, use Remove
			invitation on that event.
		</p>
	</Dialog>
{/if}
