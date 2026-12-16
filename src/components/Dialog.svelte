<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { errorMessage } from '../lib/ui.svelte';
	let {
		title,
		close,
		children,
		submit,
		save,
		danger = false,
		disabled = false,
	}: {
		title: string;
		close: () => void;
		children: Snippet;
		submit?: string;
		save?: (data: FormData) => Promise<void>;
		danger?: boolean;
		disabled?: boolean;
	} = $props();
	let dialog: HTMLDialogElement;
	let busy = $state(false),
		error = $state('');
	onMount(() => {
		dialog.showModal();
		return () => dialog.close();
	});
	async function apply(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
		event.preventDefault();
		if (!save || busy || disabled) return;
		const data = new FormData(event.currentTarget);
		busy = true;
		error = '';
		try {
			await save(data);
		} catch (err) {
			error = errorMessage(err);
		} finally {
			busy = false;
		}
	}
</script>

<dialog
	bind:this={dialog}
	aria-label={title}
	oncancel={(ev) => {
		ev.preventDefault();
		if (!busy) close();
	}}
>
	{#if submit}
		<h2>{title}</h2>
		<form onsubmit={apply}>
			<fieldset disabled={busy} style="margin:0">
				{@render children()}
				<p class="error" role="alert">{error}</p>
				<div class="family-actions">
					<button type="button" class="secondary" onclick={close}>Cancel</button>
					<button class="button" class:danger type="submit" {disabled}>{submit}</button>
				</div>
			</fieldset>
		</form>
	{:else}
		{@render children()}
	{/if}
</dialog>
