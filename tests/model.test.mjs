import assert from 'node:assert/strict';
import test from 'node:test';
import {
	deadlineInstant,
	emailDraft,
	invitationDetails,
	invitationLink,
	ordinal,
	totals,
	validateResponse,
} from '../src/lib/model.ts';
import { sampleEvent } from './fixtures.mjs';

test('RSVP requires a real headcount and bounded integer counts', () => {
	for (const counts of [
		[0, 0],
		[-1, 2],
		[1.5, 0],
		[11, 0],
		[0, 11],
	])
		assert.throws(() =>
			validateResponse({ status: 'accepted', adults: counts[0], children: counts[1], notes: '' }),
		);
	assert.doesNotThrow(() =>
		validateResponse({ status: 'accepted', adults: 10, children: 10, notes: '' }),
	);
	assert.doesNotThrow(() =>
		validateResponse({ status: 'accepted', adults: 0, children: 2, notes: 'Nut allergy' }),
	);
});

test('declines cannot inflate totals and notes are bounded', () => {
	assert.throws(() => validateResponse({ status: 'declined', adults: 2, children: 0, notes: '' }));
	assert.throws(() =>
		validateResponse({ status: 'accepted', adults: 1, children: 0, notes: 'a'.repeat(2001) }),
	);
});

test('dashboard counts only accepted guests', () => {
	assert.deepEqual(
		totals([
			{ status: 'accepted', adults: 2, children: 3 },
			{ status: 'pending', adults: 5, children: 0 },
			{ status: 'declined', adults: 0, children: 0 },
		]),
		{ accepted: 1, pending: 1, declined: 1, adults: 2, children: 3 },
	);
});

test('family links preserve GitHub Pages repository path and remove old routes', () => {
	assert.equal(
		invitationLink('sample-event', 'abc', 'https://example.github.io/invite-tracker/?old=yes#host'),
		'https://example.github.io/invite-tracker/#invite/sample-event/abc',
	);
});

test('email draft contains exact party details and family link', () => {
	const d = emailDraft(
		sampleEvent,
		{ id: 'secret', name: 'Sarah' },
		'https://example.github.io/invite-tracker/',
	);
	assert.match(d.body, /June 15, 2030/);
	assert.match(d.body, /2 PM – 4 PM/);
	assert.match(d.body, /June 1, 2030/);
	assert.match(d.body, /Example Park/);
	assert.match(d.body, /#invite\/sample-event\/secret/);
});

test('deadline is midnight after RSVP date in Eastern time, including DST boundaries', () => {
	assert.equal(deadlineInstant('2030-01-31'), '2030-02-01T05:00:00.000Z');
	assert.equal(deadlineInstant('2027-07-01'), '2027-07-02T04:00:00.000Z');
	assert.equal(deadlineInstant('2027-03-13'), '2027-03-14T05:00:00.000Z');
	assert.equal(deadlineInstant('2027-11-06'), '2027-11-07T04:00:00.000Z');
});

test('reusable events display the correct ordinal', () => {
	assert.deepEqual([1, 2, 3, 11, 12, 13, 21, 50].map(ordinal), [
		'1st',
		'2nd',
		'3rd',
		'11th',
		'12th',
		'13th',
		'21st',
		'50th',
	]);
});

test('guest copies include only invitation fields even when private metadata is present', () => {
	const details = invitationDetails({ ...sampleEvent, email: 'host@example.org', privateNotes: 'private' });
	assert.deepEqual(Object.keys(details).sort(), [
		'address', 'closesAt', 'date', 'deadline', 'end', 'milestone', 'name', 'start', 'venue',
	]);
	assert.equal(details.address, sampleEvent.address);
	assert.equal(details.closesAt, sampleEvent.closesAt);
});
