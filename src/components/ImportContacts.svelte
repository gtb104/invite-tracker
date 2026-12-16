<script lang="ts">
	import Dialog from './Dialog.svelte';
	import { parseContacts, download } from '../lib/files';
	import { importContacts } from '../lib/data';
	import type { Contact, Saved } from '../lib/types';
	import { toast, errorMessage } from '../lib/ui.svelte';
	let { contacts, saved, close }: { contacts: Contact[]; saved: Saved; close: () => void } =
		$props();
	let preview = $state.raw<ReturnType<typeof parseContacts>>(),
		summary = $state('');
	async function read(input: HTMLInputElement) {
		const file = input.files?.[0];
		preview = undefined;
		summary = '';
		if (!file) return;
		try {
			if (file.size > 2000000) throw Error('Please choose a CSV smaller than 2 MB.');
			const [csv, parser] = await Promise.all([file.text(), import('papaparse')]);
			if (input.files?.[0] !== file) return;
			preview = parseContacts(csv, contacts, parser.default);
			summary =
				preview.contacts.length + ' ready to import · ' + preview.skipped.length + ' skipped';
		} catch (err) {
			summary = errorMessage(err);
		}
	}
	async function save() {
		if (!preview?.contacts.length) return;
		await importContacts(preview.contacts);
		toast('Saved ' + preview.contacts.length + ' new contacts.');
		await saved();
	}
	function template() {
		download('contacts.csv', new Blob(['Name,Email\r\n'], { type: 'text/csv' }));
	}
</script>

<Dialog
	title="Import contacts"
	{close}
	submit="Import contacts"
	{save}
	disabled={!preview?.contacts.length}
>
	<p>
		Choose a CSV with Name and Email columns. Contacts are saved for reuse without creating
		invitations.
	</p>
	<button type="button" class="text-button" id="template" onclick={template}>
		Download CSV template
	</button>
	<label>
		Contact file<input
			type="file"
			accept=".csv,text/csv"
			required
			onchange={(ev) => read(ev.currentTarget)}
		/>
	</label>
	<div role="status" id="import-summary">{summary}</div>
	<div class="csv-preview">
		{#if preview}
			{#each preview.skipped as reason}<div class="error">{reason}</div>{/each}
			{#each preview.contacts as c}<div><strong>{c.name}</strong> · {c.email}</div>{/each}
		{/if}
	</div>
</Dialog>
