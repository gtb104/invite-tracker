import { firebaseConfig } from './firebase-config.js';
import { invitationDetails, validateResponse } from './model.js';
let db, auth, fs, au;

export function token() {
	return [...crypto.getRandomValues(new Uint8Array(24))]
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export async function init() {
	if (!firebaseConfig?.projectId) throw Error('Firebase configuration is missing.');
	[fs, au] = await Promise.all([
		import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js'),
		import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
	]);
	const { initializeApp } =
		await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js');
	const app = initializeApp(firebaseConfig);
	db = fs.getFirestore(app);
	auth = au.getAuth(app);
	await auth.authStateReady();
}

export async function login(email, password) {
	await au.signInWithEmailAndPassword(auth, email, password);
}

export async function resetPassword(email) {
	try {
		await au.sendPasswordResetEmail(auth, email);
	} catch (error) {
		if (error.code !== 'auth/user-not-found') throw error;
	}
}

export async function logout() {
	await au.signOut(auth);
}

export function user() {
	return auth.currentUser;
}

export async function isHost() {
	if (!user()) return false;
	return (await fs.getDoc(fs.doc(db, 'hosts', user().uid))).exists();
}

export async function events() {
	return (await fs.getDocsFromServer(fs.collection(db, 'events'))).docs.map((d) => ({
		...d.data(),
		id: d.id,
	}));
}

export async function event(id) {
	const d = await fs.getDocFromServer(fs.doc(db, 'events', id));
	return d.exists() ? { ...d.data(), id: d.id } : null;
}

export async function saveEvent(e) {
	await fs.setDoc(fs.doc(db, 'events', e.id), {
		...e,
		closesAt: fs.Timestamp.fromDate(new Date(e.closesAt)),
	});
}

export async function contacts() {
	return (await fs.getDocs(fs.collection(db, 'contacts'))).docs.map((d) => ({
		...d.data(),
		id: d.id,
	}));
}

// Refresh guest copies on host access, including invitations created before private events.
export async function invites(event) {
	const details = invitationDetails(event);
	const collection = fs.collection(db, 'events', event.id, 'invites');
	const snapshot = await fs.getDocsFromServer(collection);
	const changed = snapshot.docs.filter((doc) => {
		const previous = doc.data().details;
		return Object.entries(details).some(([key, value]) =>
			value instanceof fs.Timestamp
				? !(previous?.[key] instanceof fs.Timestamp && value.isEqual(previous[key]))
				: value !== previous?.[key],
		);
	});
	for (let start = 0; start < changed.length; start += 400) {
		const batch = fs.writeBatch(db);
		for (const doc of changed.slice(start, start + 400)) batch.update(doc.ref, { details });
		await batch.commit();
	}
	return snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
}

export async function invite(eid, id) {
	const d = await fs.getDocFromServer(fs.doc(db, 'events', eid, 'invites', id));
	return d.exists() ? { ...d.data(), id: d.id } : null;
}

export async function addFamily(event, name, email, existingId) {
	const eid = event.id;
	const cid = existingId || token();
	const i = {
		id: token(),
		contactId: cid,
		details: invitationDetails(event),
		name,
		status: 'pending',
		adults: 0,
		children: 0,
		notes: '',
		sent: false,
	};
	const c = { id: cid, name, email };
	const batch = fs.writeBatch(db);
	if (!existingId) batch.set(fs.doc(db, 'contacts', cid), c);
	batch.set(fs.doc(db, 'events', eid, 'invites', i.id), i);
	await batch.commit();
	return i;
}

export async function respond(eid, id, r) {
	validateResponse(r);
	await fs.updateDoc(fs.doc(db, 'events', eid, 'invites', id), {
		...r,
		updatedAt: fs.serverTimestamp(),
	});
}

export async function markSent(eid, id, sent) {
	await fs.updateDoc(fs.doc(db, 'events', eid, 'invites', id), { sent });
}

export async function removeInvitation(eventId, inviteId) {
	return fs.deleteDoc(fs.doc(db, 'events', eventId, 'invites', inviteId));
}

export async function deleteContact(id) {
	return fs.deleteDoc(fs.doc(db, 'contacts', id));
}

export async function updateContact(id, name, email) {
	// Invitations have a guest-readable greeting. Keep email in the private record.
	const batch = fs.writeBatch(db);
	batch.update(fs.doc(db, 'contacts', id), { name, email });
	await Promise.all(
		(await events()).map(async (event) => {
			const collection = fs.collection(db, 'events', event.id, 'invites');
			const matches = await fs.getDocs(fs.query(collection, fs.where('contactId', '==', id)));
			for (const invitation of matches.docs) batch.update(invitation.ref, { name });
		}),
	);
	await batch.commit();
}

export async function responses(eventId) {
	const result = await fs.getDocsFromServer(fs.collection(db, 'events', eventId, 'invites'));
	return result.docs.map((doc) => doc.data());
}

export async function importContacts(rows) {
	const current = (await fs.getDocsFromServer(fs.collection(db, 'contacts'))).docs.map((doc) =>
		doc.data(),
	);
	const existing = new Set(current.map((c) => c.email.trim().toLowerCase()));
	if (rows.some((c) => existing.has(c.email.toLowerCase())))
		throw Error('Contacts changed since preview. Reopen the import to check duplicates.');
	const additions = rows.map(({ name, email }) => ({ id: token(), name, email }));
	const batch = fs.writeBatch(db);
	for (const c of additions) batch.set(fs.doc(db, 'contacts', c.id), c);
	await batch.commit();
}
