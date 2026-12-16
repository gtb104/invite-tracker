import type { Timestamp } from 'firebase/firestore';

export interface Details {
	name: string;
	milestone: string;
	date: string;
	start: string;
	end: string;
	venue: string;
	address: string;
	deadline: string;
	closesAt: Timestamp | string;
}
export interface Celebration extends Details {
	id: string;
	title: string;
	timezone: string;
}
export interface ContactInput {
	name: string;
	email: string;
}
export interface Contact extends ContactInput {
	id: string;
}
export interface RSVP {
	status: 'pending' | 'accepted' | 'declined';
	adults: number;
	children: number;
	notes: string;
}
export interface Invitation extends RSVP {
	id: string;
	contactId: string;
	details: Details;
	name: string;
	sent: boolean;
}
export type Saved = (eventId?: string) => Promise<void>;
