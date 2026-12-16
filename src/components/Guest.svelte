<script lang="ts">
	import InvitationCard from './InvitationCard.svelte';
	import RSVPForm from './RSVPForm.svelte';
	import type { Invitation, Details } from '../lib/types';
	let {
		eventId,
		details,
		invite,
	}: { eventId: string; details: Details; invite: Invitation | null } = $props();
</script>

<div class="guest-layout">
	<InvitationCard {details} hasInvite={!!invite} />
	<section id="rsvp" class="rsvp-panel">
		<p class="eyebrow">A CELEBRATION IS BETTER TOGETHER</p>
		<h2>{invite ? 'Hello, ' + invite.name + '.' : 'We’d love to see you.'}</h2>
		{#if invite}<RSVPForm {invite} {eventId} />{:else}<p>
				Your family’s personal email invitation contains the link to RSVP.
			</p>{/if}
	</section>
</div>
