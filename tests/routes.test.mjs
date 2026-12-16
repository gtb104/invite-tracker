import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRoute } from '../src/lib/routes.ts';
import { invitationLink } from '../src/lib/model.ts';

test('previously issued links open the same family under the Pages subpath', () => {
	const token = '0123456789abcdef'.repeat(3);
	for (const eventId of ['original-50', 'event_2', 'b'.repeat(48)]) {
		const url = new URL(
			'https://example.github.io/invite-tracker/#invite/' + eventId + '/' + token,
		);
		assert.deepEqual(parseRoute(url.hash), { kind: 'invite', eventId, token });
		assert.equal(
			invitationLink(eventId, token, 'https://example.github.io/invite-tracker/#host'),
			url.href,
		);
	}
});

test('host preview and incomplete or malformed links never resolve as guest invitations', () => {
	const token = 'a'.repeat(48);
	assert.deepEqual(parseRoute('#event/original-50'), { kind: 'preview', eventId: 'original-50' });
	for (const id of ['', token.slice(1), token + 'a', token + '/extra', 'z'.repeat(48)])
		assert.equal(parseRoute('#invite/original-50/' + id).kind, 'invalid');
});
