<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { respond } from '../lib/data';
	import { calendar, download } from '../lib/files';
	import { toast, errorMessage } from '../lib/ui.svelte';
	import type { Invitation, RSVP } from '../lib/types';
	let { invite, eventId }: { invite: Invitation; eventId: string } = $props();
	const initial = untrack(() => invite);
	const end = initial.details.closesAt;
	const closed = Date.now() >= (typeof end === 'string' ? Date.parse(end) : end.toMillis());
	let saved = $state(initial.status),
		status = $state<RSVP['status']>(initial.status);
	let adults = $state(initial.adults),
		children = $state(initial.children),
		notes = $state(initial.notes);
	let error = $state(''),
		busy = $state(false);
	function addCalendar() {
		try {
			download(
				'celebration.ics',
				new Blob([calendar(invite.details, eventId)], { type: 'text/calendar;charset=utf-8' }),
			);
		} catch (err) {
			toast(errorMessage(err));
		}
	}
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || closed) return;
		busy = true;
		error = '';
		const declined = status === 'declined';
		try {
			await respond(eventId, invite.id, {
				status,
				adults: declined ? 0 : adults,
				children: declined ? 0 : children,
				notes: notes.trim(),
			});
			saved = status;
			await tick();
			document
				.getElementById('confirmation')
				?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		} catch (err) {
			error = errorMessage(err);
		} finally {
			busy = false;
		}
	}
</script>

<p>Let us know who’s joining the celebration.</p>
{#if closed}<div class="notice">
		The RSVP deadline has passed. Please contact your host for changes.
	</div>{/if}
<form id="rsvp-form" onsubmit={submit}>
	<fieldset disabled={closed || busy}>
		<legend>Will your family be joining us?</legend>
		<div class="choices">
			<label class="choice">
				<input type="radio" name="status" value="accepted" bind:group={status} required />
				Happily accepts
			</label>
			<label class="choice">
				<input type="radio" name="status" value="declined" bind:group={status} />
				Regretfully declines
			</label>
		</div>
		<div id="counts" hidden={status === 'declined'} class="count-grid">
			<label>
				Adults
				<input
					type="number"
					inputmode="numeric"
					name="adults"
					min="0"
					max="10"
					step="1"
					bind:value={adults}
					disabled={status === 'declined'}
					required
				/>
			</label>
			<label>
				Children
				<input
					type="number"
					inputmode="numeric"
					name="children"
					min="0"
					max="10"
					step="1"
					bind:value={children}
					disabled={status === 'declined'}
					required
				/>
			</label>
		</div>
		<label class="notes-label">
			Dietary restrictions or anything else?
			<textarea
				name="notes"
				rows="4"
				maxlength="2000"
				placeholder="Anything you’d like your host to know…"
				bind:value={notes}></textarea>
		</label>
		<p id="form-error" class="error" role="alert">{error}</p>
		<button class="button" type="submit">
			{saved === 'pending' ? 'Send RSVP' : 'Update RSVP'}
		</button>
		<p class="hint">
			You can return to this personal link to update your response before the deadline.
		</p>
	</fieldset>
</form>
<div id="confirmation" class="notice" role="status" hidden={saved === 'pending'}>
	{saved === 'accepted'
		? 'Your family is on the guest list. We can’t wait to celebrate!'
		: 'Your response has been saved. Thank you for letting us know.'}
</div>
<button id="calendar" class="secondary" hidden={saved !== 'accepted'} onclick={addCalendar}>
	Add to calendar
</button>
