'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { MIN_PASSWORD, requestOrigin } from '@/lib/site/auth';
import { forgetLinkCookies } from '@/lib/site/link-cookies';
import { RESET_COOKIE, RESET_EMAIL_HAS_CODE, codeDigits, waitSeconds } from '@/lib/site/reset';
import { savePassword } from '@/lib/site/save-password';

// Resetting a password, start to finish, on one address:
//
//   1. requestReset     an email address  ->  the sign-in service emails it
//   2. finishWithCode   the code and a new password, typed on the same page
//      finishWithLink   or the link in the email, opened in any browser
//
// Both ways of finishing redeem the same token, set the password and sign the
// account in, in one step. Which screen /forgot-password shows is decided by
// the page from the cookie set here, so a reload never loses the place.
//
// Step 2 is for the email in supabase/templates/recovery.html, the one that
// goes out (RESET_EMAIL_HAS_CODE in lib/site/reset.ts). Supabase's default
// email, which goes out if that one is ever parked, has no code, and its link
// comes back through /auth/callback instead: that route signs the account in,
// in the browser that asked, and hands over to /account/password.

export type RequestState = { status: 'idle' } | { status: 'error'; message: string; email: string };
export type CodeState = { error?: string };
export type AgainState =
  | { status: 'idle' }
  | { status: 'sent' }
  // Asked for again inside the sign-in service's one minute per address.
  | { status: 'soon'; seconds: number | null }
  | { status: 'error'; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EXPIRED = '/forgot-password?expired=1';
const CHANGED = '/dashboard?notice=password-changed';
const CAPPED = 'We have sent as many emails as we can for now. Try again in an hour.';
const BUSY = 'Too many requests. Wait a minute, then try again.';
const FAILED = 'We could not send the email. Try again in a few minutes.';

type Sent = 'sent' | 'capped' | 'busy' | 'failed' | { soon: number };

async function send(email: string): Promise<Sent> {
  // None of what follows matters to the site's own email: its code and its
  // link need nothing kept in the browser, and while that email is the one
  // going out, what the library keeps is removed again below. It is about
  // Supabase's default email, which goes out if the site's own is ever
  // parked, and it is why that email's link opens.
  //
  // The link in Supabase's default email opens only with what the sign-in
  // library keeps in this browser when the email is asked for (a "verifier"
  // cookie), and the browser has to be left holding the NEWEST request's,
  // even when the service refused that request. The service pairs a link
  // with the newest request it has seen for the account, a refused one
  // included (GoTrue v2.195.0 makes the request's "flow state" before it
  // checks the one-minute and hourly limits, and a link is answered from the
  // newest one).
  //
  // The browser is left that way by two libraries between them, and by the
  // design of neither. auth-js writes the new verifier before it asks, over
  // the one kept for the last email, and when the service refuses it asks
  // for it to be removed again. @supabase/ssr sends the write to the browser
  // at once and, in a server action like this one, never sends that removal
  // (its cookies.js, removeItem: the fixed "-code-verifier" key is left for
  // a sign-in event to clear, and a refusal has none). Read in both at
  // 2.112.4 and 0.12.5. The upgrade of 2026-11-13, to 2.119.0 and 0.12.7,
  // changed none of it.
  //
  // That cookie has company. auth-js also keeps each request's verifier in
  // a cookie of its own ("-flow-<id>-code-verifier": the newest five, listed
  // in "-flows-code-verifier"), and @supabase/ssr does send the removal of
  // those at once. They change nothing here: /auth/callback finishes a link
  // without naming a request, and auth-js then reads the fixed key, which
  // it writes on every ask. Its source calls that a "deprecation-window
  // dual write", so a later version may stop. The link would then need its
  // request's id, which auth-js can add to the return address as
  // "sb_flow_id" (experimental.appendPkceFlowIdToRedirects, off by default).
  //
  // An upgrade of either can change what the browser is left with.
  // test/unit/reset-cookies.test.mjs holds the libraries to all of this
  // with the service stubbed out, on every pull request.
  // test/web/password-reset.test.mjs ("asking again too soon") holds it in
  // a browser against the live service: run that tier after an upgrade.
  //
  // Holding the earlier cookie back, so that "Send a new link" pressed too
  // soon would leave the link in the inbox working, was tried with a real
  // email on 2026-11-13, and that link then failed. With the cookie left as
  // the libraries leave it, the same steps finished the reset.
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // Read only by Supabase's own default email, whose link comes back
    // through /auth/callback. The email in supabase/templates/recovery.html
    // does not use it.
    redirectTo: `${await requestOrigin()}/auth/callback`,
  });
  // The site's own email needs nothing kept in the browser, so what the
  // library has just kept goes again in this same answer, whatever the
  // service said. While Supabase's default email is the one going out it
  // stays, exactly as described above.
  if (RESET_EMAIL_HAS_CODE) forgetLinkCookies(await cookies());
  if (!error) return 'sent';
  if (error.code === 'over_email_send_rate_limit') {
    const seconds = waitSeconds(error.message);
    return seconds === null ? 'capped' : { soon: seconds };
  }
  if (error.status === 429) return 'busy';
  console.error('password reset email not sent:', error.status, error.code);
  return 'failed';
}

async function remember(email: string) {
  (await cookies()).set(RESET_COOKIE, email, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60,
  });
}

async function remembered(): Promise<string> {
  const email = (await cookies()).get(RESET_COOKIE)?.value;
  // The hour is up, and the code with it.
  if (!email) redirect(EXPIRED);
  return email;
}

export async function requestReset(_prev: RequestState, formData: FormData): Promise<RequestState> {
  const email = String(formData.get('email') ?? '').trim();
  if (!EMAIL.test(email)) {
    return { status: 'error', message: 'That email address looks incomplete. Check it and try again.', email };
  }

  const sent = await send(email);
  if (sent === 'capped') return { status: 'error', message: CAPPED, email };
  if (sent === 'busy') return { status: 'error', message: BUSY, email };
  if (sent === 'failed') return { status: 'error', message: FAILED, email };

  // Sent, or sent less than a minute ago: either way an email is on its way,
  // and the page goes on to its next screen. An address with no account gets
  // that screen too, but this does not hide who has one. The sign-in service
  // answers "sent" for such an address whatever its limits (GoTrue v2.195.0
  // returns before it reaches them), so the hourly refusal above, and both
  // refusals on "Send a new link", only ever come for an address that has an
  // account. Sign-up says as much outright (app/signup/actions.ts).
  await remember(email);
  return { status: 'idle' };
}

export async function sendAgain(_prev: AgainState): Promise<AgainState> {
  const email = await remembered();
  const sent = await send(email);
  if (sent === 'capped') return { status: 'error', message: CAPPED };
  if (sent === 'busy') return { status: 'error', message: BUSY };
  if (sent === 'failed') return { status: 'error', message: FAILED };
  if (sent !== 'sent') return { status: 'soon', seconds: sent.soon };
  // The new email has an hour of its own.
  await remember(email);
  return { status: 'sent' };
}

// "Use a different email": the first screen again, at the plain address, so a
// note about a link that expired does not follow the visitor there.
export async function startOver() {
  (await cookies()).delete(RESET_COOKIE);
  redirect('/forgot-password');
}

// Signed in by the code or the link by now. If the password itself was
// refused, /account/password is where a signed-in account sets one, and it
// says what was wrong.
async function finish(supabase: Awaited<ReturnType<typeof createClient>>, password: string): Promise<never> {
  const saved = await savePassword(supabase, password);
  const jar = await cookies();
  jar.delete(RESET_COOKIE);
  // And anything an ask left here before the site began removing it.
  if (RESET_EMAIL_HAS_CODE) forgetLinkCookies(jar);
  revalidatePath('/', 'layout');
  redirect(saved === 'ok' ? CHANGED : `/account/password?error=${saved}`);
}

export async function finishWithCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const email = await remembered();
  const token = codeDigits(formData.get('code'));
  const password = String(formData.get('password') ?? '');
  if (!token) return { error: 'Enter the code from the email.' };
  // The field holds to this in the browser. Checked before the code is
  // redeemed, so a request made around the field does not spend it.
  if (password.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters for your password.` };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
  if (error) {
    if (error.status === 429) return { error: 'Too many tries. Wait a few minutes, then try again.' };
    // Wrong, used or expired: the sign-in service does not say which.
    return { error: 'That code did not work. Check it against the email and try again, or send a new code. A code works once and lasts an hour.' };
  }
  return finish(supabase, password);
}

export async function finishWithLink(formData: FormData) {
  const token_hash = String(formData.get('token_hash') ?? '');
  const password = String(formData.get('password') ?? '');
  if (password.length < MIN_PASSWORD) {
    redirect(`/forgot-password?token_hash=${encodeURIComponent(token_hash)}&error=short`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash, type: 'recovery' });
  if (error) redirect(EXPIRED);
  await finish(supabase, password);
}
