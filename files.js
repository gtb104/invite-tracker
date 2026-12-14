import { dateLabel, totals, ordinal } from './model.js';

export function parseContacts(csv, existing, parser) {
	const { data, errors } = parser.parse(csv, {
		delimiter: ',',
		skipEmptyLines: 'greedy',
	});
	if (errors.length) throw Error('Check the CSV for unmatched or misplaced quotation marks.');
	const headers = (data.shift() || []).map((h) =>
		h
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]/g, ''),
	);
	const name = headers.findIndex((h) =>
		['name', 'fullname', 'familyname', 'contactname'].includes(h),
	);
	const email = headers.findIndex((h) => ['email', 'emailaddress', 'email1value'].includes(h));
	if (name < 0 || email < 0) throw Error('Include Name and Email in the first row of your CSV.');
	const seen = new Set(existing.map((c) => c.email.trim().toLowerCase()));
	const contacts = [];
	const skipped = [];
	for (const [index, row] of data.entries()) {
		const contact = { name: row[name]?.trim(), email: row[email]?.trim() };
		const key = contact.email?.toLowerCase();
		let reason;
		if (row.length !== headers.length) reason = 'Unexpected column count';
		else if (!contact.name || contact.name.length > 120) reason = 'Missing or long name';
		else if (!key || key.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(key))
			reason = 'Invalid email';
		else if (seen.has(key)) reason = 'Duplicate email';
		if (reason) skipped.push('Row ' + (index + 2) + ' · ' + reason);
		else {
			seen.add(key);
			contacts.push(contact);
		}
	}
	if (contacts.length > 400) throw Error('Import at most 400 new contacts at a time.');
	return { contacts, skipped };
}

function stamp(date) {
	return date
		.toISOString()
		.replace(/[-:]/g, '')
		.replace(/\.\d{3}Z$/, 'Z');
}

// Resolve Eastern wall time independently of the guest's device time zone.
function eventTime(date, time) {
	const local = Date.parse(date + 'T' + time + ':00Z');
	const formatter = new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/New_York',
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
	});
	let instant = local;
	for (let n = 0; n < 3; n++) {
		const p = Object.fromEntries(formatter.formatToParts(instant).map((x) => [x.type, x.value]));
		const delta = local - Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute);
		if (!delta) return stamp(new Date(instant));
		instant += delta;
	}
	throw Error('This time falls inside the daylight saving clock change.');
}

function calendarText(value) {
	return value
		.replaceAll('\\', '\\\\')
		.replace(/\r\n?|\n/g, '\\n')
		.replace(/[,;]/g, '\\$&');
}

function fold(line) {
	const encoder = new TextEncoder();
	let result = '',
		bytes = 0;
	for (const character of line) {
		const width = encoder.encode(character).length;
		if (bytes + width > 75) {
			result += '\r\n ';
			bytes = 1;
		}
		result += character;
		bytes += width;
	}
	return result;
}

export function calendar(event, eventId) {
	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//Invite Tracker//Celebration//EN',
		'BEGIN:VEVENT',
		'UID:' + encodeURIComponent(eventId) + '@invite-tracker.local',
		'DTSTAMP:' + stamp(new Date()),
		'DTSTART:' + eventTime(event.date, event.start),
		'DTEND:' + eventTime(event.date, event.end),
		'SUMMARY:' + calendarText(event.name + '’s ' + ordinal(event.milestone) + ' Birthday'),
		'LOCATION:' + calendarText(event.venue + ', ' + event.address),
		'END:VEVENT',
		'END:VCALENDAR',
		'',
	]
		.map(fold)
		.join('\r\n');
}

export function download(name, blob) {
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// Keep each section with its family name even on a multi-page report.
function noteSections(notes) {
	const sections = [];
	let section = '';
	for (const word of notes.trim().split(/(\s)/u)) {
		for (const part of word.match(/.{1,48}/gsu) || []) {
			if (section.length + part.length > 850 || section.split('\n').length > 12) {
				if (section.trim()) sections.push(section.trim());
				section = '';
			}
			section += part;
		}
	}
	if (section.trim()) sections.push(section.trim());
	return sections;
}

export function report(event, invitations) {
	const attending = invitations.filter((i) => i.status === 'accepted');
	const counts = totals(attending);
	const notes = attending
		.filter((i) => i.notes?.trim())
		.sort((a, b) => a.name.localeCompare(b.name));
	const blue = '#36525f';
	const muted = '#526975';
	const heading = (text) => ({
		text,
		bold: true,
		color: blue,
		fontSize: 16,
		margin: [0, 22, 0, 8],
	});
	return {
		pageSize: 'LETTER',
		pageMargins: [44, 48, 44, 56],
		defaultStyle: { fontSize: 11, color: '#253e48', lineHeight: 1.22 },
		footer: (page, pages) => ({
			margin: [44, 12],
			fontSize: 9,
			color: muted,
			columns: [
				'Invite Tracker   /   Confirmed attendance',
				{ text: page + ' / ' + pages, alignment: 'right' },
			],
		}),
		content: [
			{ text: 'ATTENDANCE REPORT', characterSpacing: 2, fontSize: 10, bold: true, color: muted },
			{ text: event.title, fontSize: 24, bold: true, color: blue, margin: [0, 8, 0, 4] },
			{ text: dateLabel(event.date) + '   /   ' + event.venue, color: muted },
			heading('Confirmed attendance'),
			{
				table: {
					widths: ['*', '*', '*', '*'],
					body: [
						['Total guests', 'Adults', 'Children', 'Families'].map((text) => ({
							text,
							color: muted,
							fontSize: 10,
							margin: [6, 6, 0, 0],
						})),
						[counts.adults + counts.children, counts.adults, counts.children, attending.length].map(
							(n) => ({
								text: String(n),
								bold: true,
								fontSize: 20,
								color: blue,
								margin: [6, 0, 0, 6],
							}),
						),
					],
				},
				layout: { hLineWidth: () => 0, vLineWidth: () => 0, fillColor: () => '#e9f0f3' },
			},
			heading('Dietary restrictions and guest notes'),
			{
				text: 'Only attending families who submitted notes are listed below.',
				fontSize: 10,
				color: muted,
				margin: [0, 0, 0, 10],
			},
			notes.length
				? {
						table: {
							headerRows: 1,
							dontBreakRows: true,
							widths: [128, '*'],
							body: [
								['Family', 'Notes'].map((text) => ({ text, bold: true, color: blue })),
								...notes.flatMap((i) =>
									noteSections(i.notes).map((section, index) => [
										{
											stack: [
												{ text: index ? i.name + ' (continued)' : i.name, bold: true },
												{
													text: 'Adults ' + i.adults + '  /  Children ' + i.children,
													fontSize: 9,
													color: muted,
												},
											],
										},
										{ text: section },
									]),
								),
							],
						},
						layout: {
							hLineWidth: () => 0.5,
							vLineWidth: () => 0,
							hLineColor: () => '#ccd9df',
							paddingTop: () => 7,
							paddingBottom: () => 7,
						},
					}
				: { text: 'No notes submitted.', italics: true },
		],
	};
}

// The packaged browser builds expose globals and require classic script loading.
const scripts = new Map();
export function loadScript(path) {
	if (!scripts.has(path)) {
		scripts.set(
			path,
			new Promise((resolve, reject) => {
				const script = document.createElement('script');
				script.src = new URL(path, import.meta.url);
				script.onload = () => resolve();
				script.onerror = () => {
					scripts.delete(path);
					reject(Error('Could not load the file tools. Check your connection and try again.'));
				};
				document.head.append(script);
			}),
		);
	}
	return scripts.get(path);
}

export async function exportPdf(event, invitations) {
	await loadScript('./node_modules/pdfmake/build/pdfmake.min.js');
	await loadScript('./node_modules/pdfmake/build/vfs_fonts.js');
	const pdf = window.pdfMake.createPdf(report(event, invitations));
	pdf.download('attendance-' + event.date + '.pdf');
}
