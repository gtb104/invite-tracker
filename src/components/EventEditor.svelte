<script lang="ts">
	import Dialog from './Dialog.svelte';
	import * as store from '../lib/data';
	import type { Saved } from '../lib/types';
	import { errorMessage } from '../lib/ui.svelte';

	import { deadlineInstant, ordinal } from '../lib/model';
	let { close, saved }: { close: () => void; saved: Saved } = $props();
	let busy = $state(false),
		error = $state('');
	async function submit(ev: SubmitEvent & { currentTarget: HTMLFormElement }) {
		ev.preventDefault();
		if (busy) return;
		const v = Object.fromEntries(new FormData(ev.currentTarget)) as Record<string, string>;
		busy = true;
		error = '';
		try {
			if (v.deadline > v.date)
				throw Error('The RSVP deadline must be on or before the event date.');
			if (v.end <= v.start) throw Error('The end time must be after the start time.');
			if (!v.person.trim() || !v.venue.trim() || !v.address.trim())
				throw Error('Please fill in the event details.');
			const closesAt = deadlineInstant(v.deadline);
			const e = {
				id: store.token(),
				title: `${v.person.trim()}’s ${ordinal(v.age)} Birthday`,
				name: v.person.trim(),
				milestone: v.age,
				date: v.date,
				start: v.start,
				end: v.end,
				venue: v.venue.trim(),
				address: v.address.trim(),
				deadline: v.deadline,
				timezone: 'America/New_York',
				closesAt,
			};
			await store.saveEvent(e);
			await saved(e.id);
		} catch (err) {
			error = errorMessage(err);
		} finally {
			busy = false;
		}
	}
</script>

<Dialog
	title="A new celebration"
	close={() => {
		if (!busy) close();
	}}
>
	<div class="dialog-head">
		<h2>A new celebration</h2>
		<button id="close-event" onclick={close} disabled={busy} class="text-button">Close</button>
	</div>
	<p>Saved family contacts stay available. Responses start fresh.</p>
	<form id="event-form" onsubmit={submit}>
		<label>
			Birthday person
			<input name="person" required maxlength="80" />
		</label>
		<label>
			Age
			<input name="age" type="number" min="1" max="120" required />
		</label>
		<label>
			Date
			<input name="date" type="date" required />
		</label>
		<div class="count-grid">
			<label>
				Start
				<input name="start" type="time" required value="17:00" />
			</label>
			<label>
				End
				<input name="end" type="time" required value="20:00" />
			</label>
		</div>
		<label>
			Venue
			<input name="venue" required maxlength="200" />
		</label>
		<label>
			Address
			<input name="address" required maxlength="300" />
		</label>
		<label>
			RSVP deadline
			<input name="deadline" type="date" required />
		</label>
		<p class="hint">Times use America/New_York. This version supports same-day events.</p>
		<p id="event-error" role="alert" class="error">{error}</p>
		<button class="button" disabled={busy}>Create celebration</button>
	</form>
</Dialog>
