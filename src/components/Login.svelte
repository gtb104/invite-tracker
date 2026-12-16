<script lang="ts">
	import { login, resetPassword } from '../lib/data';
	import { errorCode } from '../lib/ui.svelte';
	let { done }: { done: () => void } = $props();
	let email = $state(''),
		password = $state(''),
		reset = $state(false),
		busy = $state(false),
		message = $state(''),
		failed = $state(false);
	let field: HTMLInputElement;
	function toggle() {
		reset = !reset;
		password = '';
		message = '';
		failed = false;
		field.focus();
	}
	async function submit(ev: SubmitEvent) {
		ev.preventDefault();
		if (busy) return;
		busy = true;
		failed = false;
		message = reset ? 'Requesting reset…' : 'Signing in…';
		try {
			if (reset) {
				await resetPassword(email.trim());
				message = 'If this email has an account, check your inbox for a reset link.';
			} else {
				await login(email.trim(), password);
				password = '';
				done();
			}
		} catch (error) {
			failed = true;
			message =
				errorCode(error) === 'auth/too-many-requests'
					? 'Too many attempts. Please try again later.'
					: errorCode(error) === 'auth/network-request-failed'
						? 'Check your internet connection and try again.'
						: reset
							? 'Could not request a reset. Please try again later.'
							: 'Could not sign in. Check your email and password and try again.';
		} finally {
			busy = false;
		}
	}
</script>

<section class="panel narrow">
	<p class="eyebrow">FOR THE HOST</p>
	<h1>A little planning.<br />A lovely celebration.</h1>
	<form id="host-login" onsubmit={submit}>
		<label>
			Email address<input
				bind:this={field}
				bind:value={email}
				type="email"
				name="email"
				autocomplete="username"
				required
			/>
		</label>
		<label id="password-field" hidden={reset}>
			Password<input
				bind:value={password}
				disabled={reset}
				type="password"
				name="password"
				autocomplete="current-password"
				required
			/>
		</label>
		<p id="login-message" class:error={failed} role="status">{message}</p>
		<button class="button" disabled={busy} id="login" type="submit">
			{reset ? 'Send reset email' : 'Sign in'}
		</button>
		<button class="text-button" disabled={busy} id="reset-mode" type="button" onclick={toggle}>
			{reset ? 'Back to sign in' : 'Forgot password?'}
		</button>
	</form>
</section>
