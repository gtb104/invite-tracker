export function parseRoute(hash: string) {
	if (!hash || hash === '#') return { kind: 'home' } as const;
	if (hash === '#host') return { kind: 'host' } as const;
	const invite = /^#invite\/([a-zA-Z0-9_-]+)\/([a-f0-9]{48})$/.exec(hash);
	if (invite) return { kind: 'invite', eventId: invite[1], token: invite[2] } as const;
	const preview = /^#event\/([a-zA-Z0-9_-]+)$/.exec(hash);
	if (preview) return { kind: 'preview', eventId: preview[1] } as const;
	return { kind: 'invalid' } as const;
}
