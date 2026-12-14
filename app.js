import { calendar, download, loadScript, parseContacts, exportPdf } from './files.js';
import * as store from './data.js';
import {
	dateLabel,
	timeLabel,
	totals,
	emailDraft,
	invitationLink,
	ordinal,
	zoneLabel,
	deadlineInstant,
} from './model.js';
const app = document.querySelector('#app');
const esc = (s) =>
	String(s ?? '').replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
	);
const $ = (s) => document.querySelector(s);
let selectedEvent;
let renderId = 0;

function toast(message) {
	$('#toast').textContent = message;
	$('#toast').classList.add('show');
	setTimeout(() => $('#toast').classList.remove('show'), 3500);
}

function errorMessage(e) {
	console.error(e);
	if (e.code === 'permission-denied')
		return 'Access was denied. Check host access, the RSVP deadline, and the deployed Firebase rules.';
	return e.message || 'Something went wrong. Please try again.';
}

async function action(button, fn) {
	const label = button.textContent;
	button.disabled = true;
	try {
		await fn();
	} catch (e) {
		toast(errorMessage(e));
	} finally {
		button.disabled = false;
		button.textContent = label;
	}
}
const cake = /* HTML */ `
	<svg
		class="cake"
		viewBox="0 0 220 170"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		aria-hidden="true"
	>
		<ellipse cx="110" cy="151" rx="88" ry="12" />
		<path
			d="M35 83v49c0 24 150 24 150 0V83M35 103q10 13 19 0 9 13 19 0 9 13 19 0 9 13 19 0 9 13 19 0 9 13 19 0 9 13 19 0 8 13 17 0"
		/>
		<ellipse cx="110" cy="83" rx="75" ry="22" />
		<path
			d="M47 83c15 19 111 22 127 0M66 77V43h6v36m22-7V31h6v43m23 1V39h6v38m23 4V47h6v36"
		/>
		<g class="flames">
			<path d="M69 36c-9-10 6-12 0-24 12 9 5 17 0 24Z" />
			<path d="M97 24c-9-10 6-12 0-24 12 9 5 17 0 24Z" />
			<path d="M126 32c-9-10 6-12 0-24 12 9 5 17 0 24Z" />
			<path d="M155 40c-9-10 6-12 0-24 12 9 5 17 0 24Z" />
		</g>
		<g class="sparkles">
			<path d="M27 40l3-8 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
			<path d="M190 55l2-6 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
		</g>
	</svg>
`;

function eventCard(e, hasInvite) {
	return /* HTML */ `
		<section class="invitation" aria-label="Birthday invitation">
			<div class="invitation-border">
				${cake}
				<p class="eyebrow">PLEASE JOIN US TO CELEBRATE</p>
				<h1>
					${esc(e.name)}’s
					<span class="age">
						${esc(e.milestone)}<sup>${ordinal(e.milestone).replace(String(Number(e.milestone)), '')}</sup>
					</span>
					<span class="birthday">birthday</span>
				</h1>
				<div class="fine-line"></div>
				<p class="party-date">
					${esc(
						dateLabel(e.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
					)}
				</p>
				<p class="party-time">
					${timeLabel(e.start)} – ${timeLabel(e.end)}
					<span>${zoneLabel(e.date)}</span>
				</p>
				<p class="venue">${esc(e.venue)}</p>
				<p class="address">${esc(e.address)}</p>
				<a
					class="directions"
					href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
						e.venue + ' ' + e.address,
					)}"
					target="_blank"
					rel="noreferrer"
				>
					View directions
				</a>
				<a class="button light" href="#rsvp" id="rsvp-jump">
					${hasInvite ? 'Kindly RSVP' : 'RSVP details'}
				</a>
				<p class="deadline">by ${esc(dateLabel(e.deadline, { month: 'long', day: 'numeric' }))}</p>
			</div>
		</section>
	`;
}

function privatePage(invalid = false) {
	app.innerHTML = /* HTML */ `
		<section class="panel narrow">
			<p class="eyebrow">PRIVATE INVITATION</p>
			<h1>${invalid ? 'Invitation unavailable' : 'You’re invited'}</h1>
			<p>${invalid
				? 'Please check your link or ask your host for another invitation.'
				: 'Open the personal link in your email to view the event details and RSVP.'}</p>
			${store.demo ? '<a href="#invite/sample-event/sample-invitation">Try a sample family RSVP</a>' : ''}
		</section>
	`;
}

async function guest(eid, token) {
	const id = ++renderId;
	let e, i;
	try {
		if (token) {
			i = await store.invite(eid, token);
			e = store.demo && i ? await store.event(eid) : i?.details;
		} else if (await store.isHost()) {
			e = await store.event(eid);
		}
	} catch (error) {
		if (id !== renderId) return;
		if (error.code !== 'permission-denied') throw error;
	}
	if (id !== renderId) return;
	if (!e) return privatePage(true);
	const closed =
		Date.now() > new Date(e.closesAt?.toDate ? e.closesAt.toDate() : e.closesAt).getTime();
	app.innerHTML = /* HTML */ `
		<div class="guest-layout">
			${eventCard(e, !!i)}
			<section id="rsvp" class="rsvp-panel">
				<p class="eyebrow">A CELEBRATION IS BETTER TOGETHER</p>
				<h2>${i ? `Hello, ${esc(i.name)}.` : 'We’d love to see you.'}</h2>
				${i
					? /* HTML */ `
							<p>Let us know who’s joining the celebration.</p>
							${closed
								? /* HTML */ `
										<div class="notice">
											The RSVP deadline has passed. Please contact your host for changes.
										</div>
									`
								: ''}
							<form id="rsvp-form">
								<fieldset ${closed ? 'disabled' : ''}>
									<legend>Will your family be joining us?</legend>
									<div class="choices">
										<label class="choice">
											<input
												type="radio"
												name="status"
												value="accepted"
												${i.status === 'accepted' ? 'checked' : ''}
												required
											/>
											Happily accepts
										</label>
										<label class="choice">
											<input
												type="radio"
												name="status"
												value="declined"
												${i.status === 'declined' ? 'checked' : ''}
											/>
											Regretfully declines
										</label>
									</div>
									<div id="counts" class="count-grid">
										<label>
											Adults
											<input
												type="number"
												name="adults"
												min="0"
												max="10"
												step="1"
												value="${i.adults || 0}"
												required
											/>
										</label>
										<label>
											Children
											<input
												type="number"
												name="children"
												min="0"
												max="10"
												step="1"
												value="${i.children || 0}"
												required
											/>
										</label>
									</div>
									<label class="notes-label">
										Dietary restrictions or anything else?
										<span class="hint">
											Optional · Let us know about allergies or anything that will help us welcome
											your family.
										</span>
										<textarea
											name="notes"
											rows="4"
											maxlength="2000"
											placeholder="Anything you’d like your host to know…"
										>${esc(i.notes)}</textarea>
									</label>
									<p id="form-error" class="error" role="alert"></p>
									<button class="button" type="submit">
										${i.status === 'pending' ? 'Send RSVP' : 'Update RSVP'}
									</button>
									<p class="hint">
										You can return to this personal link to update your response before the
										deadline.
									</p>
								</fieldset>
							</form>
							<div
								id="confirmation"
								class="notice"
								role="status"
								${i.status === 'pending' ? 'hidden' : ''}
							>
								${i.status === 'accepted'
									? 'Your family is on the guest list. We can’t wait to celebrate!'
									: 'Your response has been saved. Thank you for letting us know.'}
							</div>
							<button id="calendar" class="secondary" ${i.status !== 'accepted' ? 'hidden' : ''}>
								Add to calendar
							</button>
						`
					: /* HTML */ `
							<p>Your family’s personal email invitation contains the link to RSVP.</p>

						`}
			</section>
		</div>
	`;
	$('#rsvp-jump').onclick = (ev) => {
		ev.preventDefault();
		$('#rsvp').scrollIntoView({ behavior: 'smooth' });
	};
	if (i) {
		const calendarButton = $('#calendar');
		calendarButton.onclick = () => action(calendarButton, () => {
			download('celebration.ics', new Blob([calendar(e, eid)], {type:'text/calendar;charset=utf-8'}));
		});
		const form = $('#rsvp-form');
		function counts() {
			const declined = form.status.value === 'declined';
			$('#counts').hidden = declined;
			form.adults.disabled = declined;
			form.children.disabled = declined;
		}
		form.onchange = counts;
		counts();
		form.onsubmit = async (ev) => {
			ev.preventDefault();
			const b = form.querySelector('button');
			b.disabled = true;
			$('#form-error').textContent = '';
			try {
				const declined = form.status.value === 'declined';
				await store.respond(eid, token, {
					status: form.status.value,
					adults: declined ? 0 : Number(form.adults.value),
					children: declined ? 0 : Number(form.children.value),
					notes: form.notes.value.trim(),
				});
				calendarButton.hidden = declined;
				$('#confirmation').hidden = false;
				$('#confirmation').textContent = store.demo
					? 'Demo response saved in this browser only.'
					: declined
						? 'Your response has been saved. Thank you for letting us know.'
						: 'You’re on the guest list! We can’t wait to celebrate with you.';
				b.textContent = 'Update RSVP';
				$('#confirmation').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
			} catch (err) {
				$('#form-error').textContent = errorMessage(err);
			} finally {
				b.disabled = false;
			}
		};
	}
}

async function copy(text) {
	try {
		await navigator.clipboard.writeText(text);
		toast('Copied to clipboard.');
	} catch {
		toast('Copy unavailable here. Select and copy the text from the draft.');
	}
}

function draftDialog(e, i, contact) {
	const d = emailDraft(e, i);
	const el = document.createElement('dialog');
	el.innerHTML = /* HTML */ `
		<div class="dialog-head">
			<h2>Your invitation email</h2>
			<button class="text-button" id="close-dialog">Close</button>
		</div>
		<p>To: ${esc(contact?.email || 'No email saved')}</p>
		${store.demo
			? /* HTML */ `
					<p class="notice">
						Demo links work only with data in this browser. Connect Firebase before sending real
						invitations.
					</p>
				`
			: ''}
		<label>
			Subject
			<input id="draft-subject" readonly value="${esc(d.subject)}" />
		</label>
		<button class="secondary" id="copy-subject">Copy subject</button>
		<label>
			Message
			<textarea id="draft-body" rows="12" readonly>${esc(d.body)}</textarea>
		</label>
		<button class="button" id="copy-body">Copy message</button>
		<p class="hint">
			After sending it from your email app, mark this invitation as sent in the dashboard.
		</p>
	`;
	document.body.append(el);
	el.showModal();
	el.querySelector('#close-dialog').onclick = () => el.close();
	el.onclose = () => el.remove();
	el.querySelector('#copy-subject').onclick = () => copy(d.subject);
	el.querySelector('#copy-body').onclick = () => copy(d.body);
}

async function host() {
	const id = ++renderId;
	if (!store.user()) {
		app.innerHTML = /* HTML */ `
			<section class="panel narrow">
				<p class="eyebrow">FOR THE HOST</p>
				<h1>
					A little planning.
					<br />
					A lovely celebration.
				</h1>
				<form id="host-login">
					<label>Email address
						<input type="email" name="email" autocomplete="username" required />
					</label>
					<label id="password-field">Password
						<input type="password" name="password" autocomplete="current-password" required />
					</label>
					<p id="login-message" role="status"></p>
					<button class="button" id="login" type="submit">Sign in</button>
					<button class="text-button" id="reset-mode" type="button">Forgot password?</button>
				</form>
			</section>
		`;
		const form = $('#host-login');
		const { email, password } = form.elements;
		const submit = $('#login');
		const toggle = $('#reset-mode');
		const message = $('#login-message');
		toggle.onclick = () => {
			const reset = !password.disabled;
			password.value = '';
			password.disabled = reset;
			$('#password-field').hidden = reset;
			message.textContent = '';
			submit.textContent = reset ? 'Send reset email' : 'Sign in';
			toggle.textContent = reset ? 'Back to sign in' : 'Forgot password?';
			email.focus();
		};
		form.onsubmit = async (event) => {
			event.preventDefault();
			if (submit.disabled) return;
			const reset = password.disabled;
			submit.disabled = toggle.disabled = true;
			message.className = '';
			message.textContent = reset ? 'Requesting reset…' : 'Signing in…';
			try {
				if (reset) {
					await store.resetPassword(email.value.trim());
					message.textContent = 'If this email has an account, check your inbox for a reset link.';
				} else {
					await store.login(email.value.trim(), password.value);
					password.value = '';
					if (id === renderId) await route();
				}
			} catch (error) {
				message.className = 'error';
				message.textContent = error.code === 'auth/too-many-requests'
					? 'Too many attempts. Please try again later.'
					: error.code === 'auth/network-request-failed'
						? 'Check your internet connection and try again.'
						: reset
							? 'Could not request a reset. Please try again later.'
							: 'Could not sign in. Check your email and password and try again.';
			} finally {
				submit.disabled = toggle.disabled = false;
			}
		};
		return;
	}
	if (!(await store.isHost())) {
		app.innerHTML = /* HTML */ `
			<section class="panel narrow">
				<h1>Host access needed</h1>
				<p>
					This account hasn’t been added as a host yet. Follow the host setup steps in README.md.
				</p>
				<p>
					Your user ID:
					<code>${esc(store.user().uid)}</code>
				</p>
				<button id="signout" class="secondary">Sign out</button>
			</section>
		`;
		$('#signout').onclick = async () => {
			await store.logout();
			await host();
		};
		return;
	}
	const es = await store.events();
	const e = es.find((e) => e.id === selectedEvent) || es[0];
	if (!e) {
		app.innerHTML = /* HTML */ `
			<section class="panel narrow">
				<h1>Create your first celebration</h1>
				<p>Add the details your guests will see on their invitations.</p>
				<button id="seed" class="button">New celebration</button>
			</section>
		`;
		$('#seed').onclick = eventDialog;
		return;
	}
	selectedEvent = e.id;
	const [invites, contacts] = await Promise.all([store.invites(e), store.contacts()]);
	if (id !== renderId) return;
	const t = totals(invites);
	app.innerHTML = /* HTML */ `
		<section class="dashboard">
			<div class="dashboard-heading">
				<div>
					<p class="eyebrow">HOST SPACE</p>
					<h1>The guest list</h1>
					<p>${esc(e.title)} · ${dateLabel(e.date)}</p>
				</div>
				<div class="header-actions">
					<button id="import" class="secondary">Import Contacts</button>
					<button id="manage" class="secondary" ${contacts.length ? '' : 'disabled'}>
						Manage contacts
					</button>
					<button id="refresh" class="secondary">Refresh responses</button>
					${!store.demo ? '<button id="signout" class="text-button">Sign out</button>' : ''}
				</div>
			</div>
			<div class="event-switch">
				<label>
					Celebration
					<select id="event-select">
						${es
							.map(
								(x) => /* HTML */ `
									<option value="${esc(x.id)}" ${x.id === e.id ? 'selected' : ''}>
										${esc(x.title)}
									</option>
								`,
							)
							.join('')}
					</select>
				</label>
				<button id="new-event" class="secondary">New celebration</button>
				<a class="text-link" href="#event/${esc(e.id)}">Preview invitation</a>
			</div>
			<div class="report-actions">
				<button class="secondary" id="pdf">Export attendance PDF</button>
				<span class="hint">Includes confirmed headcounts and all notes from attending families.</span>
			</div>
			<div class="stats">
				<div>
					<strong>${t.adults + t.children}</strong>
					<span>Guests attending</span>
					<small>${t.adults} adults · ${t.children} children</small>
				</div>
				<div>
					<strong>${t.accepted}</strong>
					<span>Families attending</span>
				</div>
				<div>
					<strong>${t.pending}</strong>
					<span>Awaiting response</span>
				</div>
				<div>
					<strong>${t.declined}</strong>
					<span>Declined</span>
				</div>
			</div>
			<div class="dashboard-columns">
				<section class="panel guest-list">
					<div class="list-head">
						<h2>
							Family invitations
							<span class="badge">${invites.length}</span>
						</h2>
						<label class="sr-only" for="filter">Filter invitations</label>
						<select id="filter">
							<option value="all">All families</option>
							<option value="pending">Awaiting response</option>
							<option value="accepted">Attending</option>
							<option value="declined">Declined</option>
							<option value="unsent">Not sent</option>
						</select>
					</div>
					<div id="family-list"></div>
				</section>
				<aside>
					<section class="panel">
						<p class="eyebrow">MAKE ROOM AT THE TABLE</p>
						<h2>Invite a family</h2>
						<form id="family-form">
							<label>
								Contact or family name
								<input
									name="name"
									autocomplete="name"
									placeholder="Sarah & family"
									required
									maxlength="120"
								/>
							</label>
							<label>
								Email address
								<input
									name="email"
									type="email"
									autocomplete="email"
									placeholder="sarah@example.com"
									required
									maxlength="254"
								/>
							</label>
							<button class="button" type="submit">Create invitation</button>
						</form>
					</section>
					<section class="panel reuse">
						<h2>A familiar face?</h2>
						<p>Bring a saved family contact into this celebration.</p>
						<form id="reuse-form">
							<label class="sr-only" for="contact-select">Saved family</label>
							<select id="contact-select" required>
								<option value="">Choose a saved contact</option>
								${contacts
									.filter((c) => !invites.some((i) => i.contactId === c.id))
									.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
									.join('')}
							</select>
							<button class="secondary" type="submit">Invite saved family</button>
						</form>
					</section>
					<p class="hint">
						Responses are current as of
						${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Refresh to
						check for new RSVPs.
					</p>
				</aside>
			</div>
		</section>
	`;
	$('#import').onclick = () => importDialog(contacts);
	$('#pdf').onclick = (event) => action(event.currentTarget, async () => {
		event.currentTarget.textContent = 'Preparing PDF…';
		await exportPdf(e, await store.responses(e.id));
	});
	$('#manage').onclick = () => editContacts(contacts);
	function list() {
		const filter = $('#filter').value;
		const rows = invites.filter(
			(i) => filter === 'all' || (filter === 'unsent' ? !i.sent : i.status === filter),
		);
		$('#family-list').innerHTML = rows.length
			? rows
					.map(
						(i) => /* HTML */ `
							<article class="family">
								<div class="family-top">
									<div>
										<h3>${esc(i.name)}</h3>
										<p>${esc(contacts.find((c) => c.id === i.contactId)?.email || '')}</p>
									</div>
									<span class="status ${i.status}">
										${{ pending: 'Awaiting reply', accepted: 'Attending', declined: 'Declined' }[
											i.status
										]}
									</span>
								</div>
								${i.status === 'accepted'
									? `<p class="headcount">${i.adults} adults · ${i.children} children</p>`
									: ''}${i.notes
									? /* HTML */ `
											<div class="family-note"><strong>Guest note</strong><p>${esc(i.notes)}</p></div>
										`
									: ''}
								<div class="family-actions">
									<button class="secondary" data-draft="${esc(i.id)}">Email draft</button>
									<button class="text-button" data-link="${esc(i.id)}">Copy link</button>
									<label class="sent">
										<input type="checkbox" data-sent="${esc(i.id)}" ${i.sent ? 'checked' : ''} />
										Sent
									</label>
								</div>
								<div class="record-actions">
									${contacts.some((c) => c.id === i.contactId)
										? /* HTML */ `
												<button class="text-button" data-edit="${esc(i.contactId)}">
													Edit contact
												</button>
											`
										: ''}
									<button class="text-button danger" data-remove="${esc(i.id)}">
										Remove invitation
									</button>
								</div>
							</article>
						`,
					)
					.join('')
			: /* HTML */ `
					<div class="empty">
						<h3>No families here yet.</h3>
						<p>Add a family to prepare their personal invitation.</p>
					</div>
				`;
		for (const button of document.querySelectorAll('[data-edit]')) {
			button.onclick = () => editContacts(contacts, button.dataset.edit);
		}
		for (const button of document.querySelectorAll('[data-remove]')) {
			button.onclick = () => {
				const i = invites.find((item) => item.id === button.dataset.remove);
				managementDialog(
					'Remove invitation?',
					/* HTML */ `
						<p>Remove ${esc(i.name)} from ${esc(e.title)}?</p>
						<p>
							This permanently deletes the RSVP and notes and disables the invitation link. Saved
							contacts and other events are unaffected.
						</p>
					`,
					'Remove invitation',
					() => store.removeInvitation(e.id, i.id),
					true,
				);
			};
		}
		for (const b of document.querySelectorAll('[data-draft]'))
			b.onclick = () => {
				const i = invites.find((i) => i.id === b.dataset.draft);
				draftDialog(
					e,
					i,
					contacts.find((c) => c.id === i.contactId),
				);
			};
		for (const b of document.querySelectorAll('[data-link]'))
			b.onclick = () => copy(invitationLink(e.id, b.dataset.link));
		for (const b of document.querySelectorAll('[data-sent]'))
			b.onchange = async () => {
				const desired = b.checked;
				b.disabled = true;
				try {
					await store.markSent(e.id, b.dataset.sent, desired);
					invites.find((i) => i.id === b.dataset.sent).sent = desired;
					list();
				} catch (err) {
					b.checked = !desired;
					toast(errorMessage(err));
				} finally {
					b.disabled = false;
				}
			};
	}
	list();
	$('#filter').onchange = list;
	$('#refresh').onclick = () => action($('#refresh'), host);
	$('#event-select').onchange = (ev) => {
		selectedEvent = ev.target.value;
		host().catch((e) => toast(errorMessage(e)));
	};
	$('#new-event').onclick = () => eventDialog();
	if ($('#signout'))
		$('#signout').onclick = async () => {
			await store.logout();
			await host();
		};
	$('#family-form').onsubmit = (ev) => {
		ev.preventDefault();
		const f = ev.target;
		action(f.querySelector('button'), async () => {
			if (!f.elements.namedItem('name').value.trim()) throw Error('Enter a family name.');
			await store.addFamily(e, f.elements.namedItem('name').value.trim(), f.email.value.trim());
			await host();
			toast('Family invitation created. Open Email draft to copy it.');
		});
	};
	$('#reuse-form').onsubmit = (ev) => {
		ev.preventDefault();
		action(ev.target.querySelector('button'), async () => {
			const c = contacts.find((c) => c.id === $('#contact-select').value);
			if (!c) return;
			await store.addFamily(e, c.name, c.email, c.id);
			await host();
		});
	};
}

function eventDialog() {
	const d = document.createElement('dialog');
	d.innerHTML = /* HTML */ `
		<div class="dialog-head">
			<h2>A new celebration</h2>
			<button id="close-event" class="text-button">Close</button>
		</div>
		<p>Saved family contacts stay available. Responses start fresh.</p>
		<form id="event-form">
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
			<p id="event-error" role="alert" class="error"></p>
			<button class="button">Create celebration</button>
		</form>
	`;
	document.body.append(d);
	d.showModal();
	d.querySelector('#close-event').onclick = () => d.close();
	d.onclose = () => d.remove();
	d.querySelector('form').onsubmit = async (ev) => {
		ev.preventDefault();
		const f = ev.target,
			b = f.querySelector('button');
		b.disabled = true;
		try {
			const v = Object.fromEntries(new FormData(f));
			if (v.deadline > v.date)
				throw Error('The RSVP deadline must be on or before the event date.');
			if (v.end <= v.start) throw Error('The end time must be after the start time.');
			if (!v.person.trim() || !v.venue.trim() || !v.address.trim())
				throw Error('Please fill in the event details.');
			const close = deadlineInstant(v.deadline);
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
				closesAt: close,
			};
			await store.saveEvent(e);
			selectedEvent = e.id;
			d.close();
			await host();
		} catch (err) {
			d.querySelector('#event-error').textContent = errorMessage(err);
		} finally {
			b.disabled = false;
		}
	};
}

async function route() {
	try {
		const h = location.hash.slice(1);
		const link = $('#host-nav');
		link.href = h === 'host' ? '#' : '#host';
		link.textContent = h === 'host' ? 'Home' : 'Host dashboard';
		++renderId;
		app.replaceChildren();
		for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
		if (h === 'host') return await host();
		if (!h) return privatePage();
		const invitation = /^invite\/([a-zA-Z0-9_-]+)\/([a-f0-9]{48})$/.exec(h);
		if (invitation) return await guest(invitation[1], invitation[2]);
		if (store.demo && h === 'invite/sample-event/sample-invitation')
			return await guest('sample-event', 'sample-invitation');
		const preview = /^event\/([a-zA-Z0-9_-]+)$/.exec(h);
		if (preview) return await guest(preview[1]);
		privatePage(true);
	} catch (e) {
		app.innerHTML = /* HTML */ `
			<section class="panel narrow">
				<h1>We couldn’t load this page.</h1>
				<p>${esc(errorMessage(e))}</p>
				<button class="button" id="retry">Try again</button>
			</section>
		`;
		$('#retry').onclick = () => location.reload();
	}
}
try {
	await store.init();
	window.addEventListener('hashchange', route);
	await route();
} catch (e) {
	app.innerHTML = /* HTML */ `
		<section class="panel narrow">
			<h1>Connection unavailable</h1>
			<p>${esc(errorMessage(e))}</p>
			<p>Check your Firebase web configuration and connection, then reload.</p>
		</section>
	`;
}


function managementDialog(title, content, submitLabel, save, destructive = false) {
	const dialog = document.createElement('dialog');
	dialog.setAttribute('aria-labelledby', 'management-title');
	dialog.innerHTML = /* HTML */ `
		<h2 id="management-title">${esc(title)}</h2>
		<form>
			${content}
			<p class="error" role="alert"></p>
			<div class="family-actions">
				<button type="button" class="secondary" autofocus>Cancel</button>
				<button type="submit" class="button ${destructive ? 'danger' : ''}">
					${esc(submitLabel)}
				</button>
			</div>
		</form>
	`;
	const form = dialog.querySelector('form');
	const cancel = form.querySelector('.secondary');
	cancel.onclick = () => dialog.close();
	dialog.onclose = () => dialog.remove();
	dialog.oncancel = (event) => {
		if (cancel.disabled) event.preventDefault();
	};
	form.onsubmit = async (event) => {
		event.preventDefault();
		const data = new FormData(form);
		for (const control of form.elements) control.disabled = true;
		try {
			await save(data);
		} catch (error) {
			form.querySelector('.error').textContent = errorMessage(error);
			for (const control of form.elements) control.disabled = false;
			return;
		}
		dialog.close();
		if (location.hash === '#host') {
			try {
				await host();
			} catch (error) {
				toast('Change saved. Reload to refresh the guest list.');
			}
		}
	};
	document.body.append(dialog);
	dialog.showModal();
	return dialog;
}


function editContacts(contacts, selectedId) {
	const options = contacts
		.map(
			(c) => /* HTML */ `
				<option value="${esc(c.id)}">${esc(c.name)} · ${esc(c.email)}</option>
			`,
		)
		.join('');
	const dialog = managementDialog(
		'Manage contacts',
		/* HTML */ `
			<label>
				Saved contact
				<select name="contact">
					${options}
				</select>
			</label>
			<label>
				Contact or family name
				<input name="family" required maxlength="120" />
			</label>
			<label>
				Email address
				<input name="email" type="email" required maxlength="254" />
			</label>
			<p class="hint">
				Name changes update greetings across all linked invitations. Links and RSVPs stay the same.
			</p>
			<button type="button" class="text-button danger" id="delete-contact">Delete contact</button>
		`,
		'Save changes',
		(data) => {
			const name = data.get('family').trim();
			if (!name) throw Error('Enter a family name.');
			return store.updateContact(data.get('contact'), name, data.get('email').trim());
		},
	);
	const fields = dialog.querySelector('form').elements;
	const current = () => contacts.find((c) => c.id === fields.contact.value);
	if (selectedId) fields.contact.value = selectedId;
	fields.contact.onchange = () => {
		fields.family.value = current().name;
		fields.email.value = current().email;
	};
	fields.contact.onchange();
	dialog.querySelector('#delete-contact').onclick = () => {
		const c = current();
		managementDialog(
			'Delete contact?',
			/* HTML */ `
				<p>Permanently delete ${esc(c.name)} (${esc(c.email)}) from saved contacts?</p>
				<p>
					Existing invitations keep their names, working links and RSVPs. To revoke a link, use
					Remove invitation on that event.
				</p>
			`,
			'Delete contact',
			async () => {
				await store.deleteContact(c.id);
				dialog.close();
			},
			true,
		);
	};
}

function importDialog(contacts) {
	let preview;
	const dialog = managementDialog(
		'Import contacts',
		/* HTML */ `
			<p>Choose a CSV with Name and Email columns. Contacts are saved for reuse without creating invitations.</p>
			<button type="button" class="text-button" id="template">Download CSV template</button>
			<label>Contact file<input type="file" accept=".csv,text/csv" required /></label>
			<div role="status" id="import-summary"></div>
			<div class="csv-preview"></div>
		`,
		'Import contacts',
		async () => {
			if (!preview?.contacts.length) throw Error('Choose a CSV with new contacts.');
			await store.importContacts(preview.contacts);
			toast('Saved ' + preview.contacts.length + ' new contacts.');
		},
	);
	const file = dialog.querySelector('input');
	const submit = dialog.querySelector('[type=submit]');
	const summary = dialog.querySelector('#import-summary');
	const rows = dialog.querySelector('.csv-preview');
	submit.disabled = true;
	dialog.querySelector('#template').onclick = () => {
		download('contacts.csv', new Blob(['Name,Email\r\n'], {type:'text/csv'}));
	};
	file.onchange = async () => {
		const selected = file.files[0];
		preview = null;
		rows.replaceChildren();
		summary.textContent = '';
		submit.disabled = true;
		if (!selected) return;
		try {
			if (selected.size > 2000000) throw Error('Please choose a CSV smaller than 2 MB.');
			await loadScript('./node_modules/papaparse/papaparse.min.js');
			const csv = await selected.text();
			if (selected !== file.files[0]) return;
			preview = parseContacts(csv,contacts,window.Papa);
			const { contacts: additions, skipped } = preview;
			summary.textContent = additions.length+' ready to import · '+skipped.length+' skipped';
			rows.innerHTML = [
				...skipped.map(reason => '<div class="error">'+esc(reason)+'</div>'),
				...additions.map(c => '<div><strong>'+esc(c.name)+'</strong> · '+esc(c.email)+'</div>'),
			].join('');
			submit.disabled = !additions.length;
		} catch (error) {
			summary.textContent = error.message;
		}
	};
}
