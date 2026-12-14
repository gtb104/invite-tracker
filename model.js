export const sampleEvent = {
	id: 'sample-event',
	title: 'Alex’s 30th Birthday',
	name: 'Alex',
	milestone: '30',
	date: '2030-06-15',
	start: '14:00',
	end: '16:00',
	timezone: 'America/New_York',
	venue: 'Example Park',
	address: '123 Sample Street, Example City',
	deadline: '2030-06-01',
	closesAt: '2030-06-02T04:00:00.000Z',
};

// Only copy the fields guests need, never host-only event metadata.
export function invitationDetails(event) {
	const { name, milestone, date, start, end, venue, address, deadline, closesAt } = event;
	return { name, milestone, date, start, end, venue, address, deadline, closesAt };
}

export function validateResponse(r) {
	if (!['accepted', 'declined'].includes(r.status))
		throw Error('Please choose whether you can attend.');
	if (![r.adults, r.children].every((n) => Number.isInteger(n) && n >= 0 && n <= 10))
		throw Error('Enter whole-number guest counts between 0 and 10.');
	if (r.status === 'accepted' && r.adults + r.children < 1)
		throw Error('Please include at least one guest.');
	if (r.status === 'declined' && r.adults + r.children !== 0)
		throw Error('Declined invitations must have zero guests.');
	if (typeof r.notes !== 'string' || r.notes.length > 2000)
		throw Error('Please keep your notes under 2,000 characters.');
	return r;
}

export function totals(invites) {
	return invites.reduce(
		(s, i) => {
			s[i.status] = (s[i.status] || 0) + 1;
			if (i.status === 'accepted') {
				s.adults += i.adults;
				s.children += i.children;
			}
			return s;
		},
		{ accepted: 0, declined: 0, pending: 0, adults: 0, children: 0 },
	);
}

export function dateLabel(date, opts = { month: 'long', day: 'numeric', year: 'numeric' }) {
	return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}

export function timeLabel(t) {
	const [h, m] = t.split(':').map(Number);
	return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

export function invitationLink(eventId, token, base = location.href) {
	const u = new URL(base);
	u.search = '';
	u.hash = `invite/${encodeURIComponent(eventId)}/${encodeURIComponent(token)}`;
	return u.href;
}

export function emailDraft(event, invite, base) {
	return {
		subject: `You’re invited: ${event.title}`,
		body: `Hi ${invite.name},

Please join us to celebrate ${event.title}! Your family is warmly invited.

${dateLabel(event.date)} · ${timeLabel(event.start)} – ${timeLabel(event.end)} (Eastern time)
${event.venue}
${event.address}

Please RSVP by ${dateLabel(event.deadline)} using your family’s personal link:
${invitationLink(event.id, invite.id, base)}

You can let us know how many adults and children are coming, and share any dietary restrictions or other notes. Keep this link to update your response.

We hope to celebrate with you!`,
	};
}


export function ordinal(n) {
	const x = Number(n);
	return `${x}${x % 100 >= 11 && x % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[x % 10] || 'th'}`;
}

export function zoneLabel(date) {
	return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'short' })
		.formatToParts(new Date(date + 'T17:00:00Z'))
		.find((p) => p.type === 'timeZoneName').value;
}

export function deadlineInstant(date) {
	const next = new Date(date + 'T12:00:00Z');
	next.setUTCDate(next.getUTCDate() + 1);
	const day = next.toISOString().slice(0, 10);
	const offset = new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/New_York',
		timeZoneName: 'shortOffset',
	})
		.formatToParts(new Date(day + 'T05:00:00Z'))
		.find((p) => p.type === 'timeZoneName').value;
	return new Date(
		day + `T${String(Math.abs(Number(offset.replace('GMT', '')))).padStart(2, '0')}:00:00Z`,
	).toISOString();
}
