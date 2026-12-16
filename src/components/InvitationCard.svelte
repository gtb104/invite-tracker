<script lang="ts">
	import Cake from './Cake.svelte';
	import type { Details } from '../lib/types';
	import { dateLabel, timeLabel, ordinal, zoneLabel } from '../lib/model';
	let { details, hasInvite }: { details: Details; hasInvite: boolean } = $props();
	function jump(event: MouseEvent) {
		event.preventDefault();
		document.getElementById('rsvp')?.scrollIntoView({ behavior: 'smooth' });
	}
</script>

<section class="invitation" aria-label="Birthday invitation">
	<div class="invitation-border">
		<Cake />
		<p class="eyebrow">PLEASE JOIN US TO CELEBRATE</p>
		<h1>
			{details.name}’s
			<span class="age">
				{details.milestone}<sup>
					{ordinal(details.milestone).replace(String(Number(details.milestone)), '')}
				</sup>
			</span>
			<span class="birthday">birthday</span>
		</h1>
		<div class="fine-line"></div>
		<p class="party-date">
			{dateLabel(details.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
		</p>
		<p class="party-time">
			{timeLabel(details.start)} – {timeLabel(details.end)}
			<span>{zoneLabel(details.date)}</span>
		</p>
		<p class="venue">{details.venue}</p>
		<p class="address">{details.address}</p>
		<a
			class="directions"
			href="https://www.google.com/maps/search/?api=1&query={encodeURIComponent(
				details.venue + ' ' + details.address,
			)}"
			target="_blank"
			rel="noreferrer"
		>
			View directions
		</a>
		<a class="button light" href="#rsvp" onclick={jump} id="rsvp-jump">
			{hasInvite ? 'Kindly RSVP' : 'RSVP details'}
		</a>
		<p class="deadline">by {dateLabel(details.deadline, { month: 'long', day: 'numeric' })}</p>
	</div>
</section>
