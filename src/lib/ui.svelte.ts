export const notice = $state({ text: '' });
let timer: ReturnType<typeof setTimeout>;
export function toast(message: string) {
	clearTimeout(timer);
	notice.text = message;
	timer = setTimeout(() => (notice.text = ''), 3500);
}
export function errorCode(e: unknown) {
	return e && typeof e === 'object' && 'code' in e ? e.code : '';
}
export function errorMessage(e: unknown) {
	if (errorCode(e) === 'permission-denied')
		return 'Access was denied. Check host access, the RSVP deadline, and the deployed Firebase rules.';
	return e instanceof Error ? e.message : 'Something went wrong. Please try again.';
}
export async function copy(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast('Copied to clipboard.');
	} catch {
		toast('Copy unavailable here. Select and copy the text from the draft.');
	}
}
