import assert from 'node:assert/strict';
import test from 'node:test';
import Papa from 'papaparse';
import { calendar, parseContacts, report } from '../src/lib/files.ts';
import { sampleEvent } from './fixtures.mjs';

test('CSV handles quoted fields and skips invalid and duplicate emails', () => {
	const csv =
		'\uFEFFEmail,Name\r\nlee@example.com,"Lee, Sam"\r\nLEE@example.com,Sam\r\nbad,Alex\r\nknown@example.org,Known';
	const { contacts, skipped } = parseContacts(csv, [{ email: 'Known@example.org' }], Papa);
	assert.deepEqual(contacts, [{ name: 'Lee, Sam', email: 'lee@example.com' }]);
	assert.equal(skipped.length, 3);
	assert.throws(() => parseContacts('Name,Phone\nSam,123', [], Papa));
	assert.throws(() => parseContacts('Name,Email\n"Sam,x@example.com', [], Papa));
});

test('calendar converts Eastern time, escapes fields, folds UTF-8 and omits private data', () => {
	const event = { ...sampleEvent, name: 'é'.repeat(70), venue: 'A;B\nOther', notes: 'secret' };
	const text = calendar(event, 'sample');
	assert.match(text, /DTSTART:20300615T180000Z/);
	assert.match(calendar({ ...event, date: '2030-01-15' }, 'sample'), /DTEND:20300115T210000Z/);
	assert.ok(text.includes('A\\;B\\nOther\\,'));
	assert.ok(text.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
	assert.ok(!text.includes('secret'));
});

test('report uses confirmed attendance only and omits private addresses and tokens', () => {
	const doc = report(sampleEvent, [
		{
			status: 'accepted',
			name: 'Lee',
			adults: 2,
			children: 1,
			notes: 'No nuts',
			email: 'private',
			id: 'token',
		},
		{ status: 'declined', notes: 'Declined note' },
		{ status: 'pending', notes: 'Pending note' },
	]);
	const table = doc.content.find((item) => item.table).table;
	assert.deepEqual(
		table.body[1].map((x) => x.text),
		['3', '2', '1', '1'],
	);
	assert.match(JSON.stringify(doc), /No nuts/);
	assert.doesNotMatch(JSON.stringify(doc), /private|token|Declined note|Pending note/);
});
