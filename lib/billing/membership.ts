import { emptyBillingState, entitlement, type BillingState, type Entitlement } from './entitlement-core.ts';
import { weeklyAllowance } from './allowance-core.ts';
import { PAYMENTS_TO_CAP, WEEK_MS, WEEKLY_QUESTION_LIMIT } from './terms.ts';
import { billingLive, billingLaunchAt, onePaymentOffered, renewingOffered, type FullAccessOffer } from './runtime.ts';
import { openOnePaymentAttempt } from './one-payment-store.ts';
import { activeRenewing, openRenewingAttempt } from './renewing-store.ts';

export type PaymentState = 'pending' | 'action_required' | 'failed' | 'canceled' | 'stopping' | null;
export type PaymentStatus = { state: Exclude<PaymentState, 'stopping'>; invoiceId?: string; updatedAt: string; invoiceCreated?: number; recoverable?: boolean };

export type MembershipRow = {
  user_id: string; version: number; state: BillingState;
  stripe_customer_id: string | null; stripe_subscription_id: string | null;
  checkout_flow?: 'setup_schedule' | 'managed'; checkout_attempt?: string | null; checkout_expires_at?: string | null; deleting?: boolean;
  checkout_session_pending?: boolean; checkout_session_id?: string | null; checkout_setup_pending?: boolean; checkout_setup_started_at?: string | null;
  checkout_managed_terms?: { cycleId: string; payments: number } | null;
  checkout_cycle_id?: string | null; checkout_payment_count?: number | null; stripe_schedule_id?: string | null;
  billing_stopping?: boolean; payment_status?: PaymentStatus | null; payment_status_version?: number;
};

export async function membershipFor(db: any, userId: string): Promise<MembershipRow | null> {
  const { data, error } = await db.from('memberships').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

type LaunchMembership = {
  configured: boolean; launched: boolean; startsAt: string | null; evaluatedAt: string;
  row: MembershipRow | null;
};

// The database clock and account creation timestamp decide the founding cohort.
// The grant is committed under the same row lock used by billing state writes,
// before an access decision or a new purchase can observe this membership.
export async function launchMembershipFor(db: any, userId: string): Promise<LaunchMembership> {
  const { data, error } = await db.rpc('ensure_billing_launch_membership', { p_user_id: userId });
  if (error) throw error;
  if (!data || typeof data.configured !== 'boolean' || typeof data.launched !== 'boolean' ||
      !Number.isFinite(Date.parse(data.evaluatedAt)) || (data.launched && (!data.configured || !data.row))) {
    throw new Error('billing launch state unavailable');
  }
  const expected = billingLaunchAt();
  if (expected !== null && data.configured && Date.parse(data.startsAt) !== expected) {
    throw new Error('billing launch configuration mismatch');
  }
  return data;
}

export async function purchaseMembershipFor(db: any, userId: string): Promise<MembershipRow> {
  const launch = await launchMembershipFor(db, userId);
  if (!launch.launched || !launch.row) throw new Error('billing launch is not active');
  if (entitlement(launch.row.state, Date.parse(launch.evaluatedAt), true).full) {
    throw new Error('full access is already available');
  }
  return launch.row;
}

export async function accessFor(db: any, userId: string, now = Date.now(), live = billingLive()) {
  if (!live) return entitlement(null, now, false);
  const launch = await launchMembershipFor(db, userId);
  return entitlement(launch.row?.state ?? null, Date.parse(launch.evaluatedAt), launch.launched);
}

export async function weeklyFor(db: any, userId: string, now = Date.now()) {
  const rows = [];
  const pageSize = 500;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await db.from('blocks').select('size, mode, started_at')
      .eq('user_id', userId).eq('mode', 'study')
      .gt('started_at', new Date(now - WEEK_MS).toISOString())
      .order('started_at', { ascending: true }).order('id', { ascending: true })
      .range(start, start + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < pageSize) break;
  }
  return weeklyAllowance(rows, now);
}

// State and event identity are committed in the same database transaction.
// A version conflict reruns the pure transition against the winner's state.
export async function changeMembership(
  db: any, userId: string, change: (state: BillingState) => BillingState, eventId: string | null = null,
): Promise<{ applied: boolean; duplicate: boolean; row: MembershipRow }> {
  const initial = await db.rpc('ensure_billing_membership', { p_user_id: userId });
  if (initial.error) throw initial.error;
  let row: MembershipRow = initial.data;
  for (let attempt = 0; attempt < 8; attempt++) {
    const state = change(row.state ?? emptyBillingState());
    const { data, error } = await db.rpc('commit_billing_state', {
      p_user_id: userId, p_expected_version: row.version, p_state: state, p_event_id: eventId,
    });
    if (error) throw error;
    if (data?.applied || data?.duplicate) return data;
    if (!data?.row) throw new Error('billing write returned no state');
    row = data.row;
  }
  throw new Error('billing state changed; retry');
}

// Where the monthly purchase alone stands for this account.
function monthlyPayment(row: MembershipRow | null, now: number) {
  const checkoutPending = !!row?.checkout_session_pending || !!row?.checkout_setup_pending || Date.parse(row?.checkout_expires_at ?? '') > now;
  const storedState = row?.payment_status?.state ?? null;
  // Only durable server state controls this view. A checkout return URL never
  // grants access or reports a successful payment. A new reservation takes
  // precedence over an earlier purchase's cancellation notice.
  const paymentState: PaymentState = row?.billing_stopping ? 'stopping' : checkoutPending ? 'pending'
    : storedState ?? (row?.stripe_subscription_id && !row.state.invoices.length ? 'pending' : null);
  return { checkoutPending, storedState, paymentState };
}

// A monthly purchase this account has begun and not finished: one being set
// up, paid, recovered or stopped; a subscription not known to have ended; or
// an interrupted purchase with payments already counted, which keeps its count
// and is picked up where it stopped. Such an account is never offered the
// one-payment purchase on top of it. The purchase screen (planFor) and the
// server (startOnePayment) both decide with this one function.
export function monthlyPurchaseInProgress(row: MembershipRow | null, now: number, access: Entitlement): boolean {
  if (!row) return false;
  const { storedState, paymentState } = monthlyPayment(row, now);
  return ['stopping', 'pending', 'failed', 'action_required'].includes(paymentState ?? '') ||
    (!!row.stripe_subscription_id && storedState !== 'canceled') ||
    (access.cycleId !== null && access.paymentsLeft < PAYMENTS_TO_CAP);
}

export async function planFor(db: any, userId: string, now = Date.now(), accessLive = true,
  env: Record<string, string | undefined> = process.env) {
  // Purchase visibility is separate: a release pause must not skip founding
  // grants or the allowance still enforced by the active access rollout.
  const launch = accessLive ? await launchMembershipFor(db, userId) : null;
  if (launch) now = Date.parse(launch.evaluatedAt);
  const row = launch ? launch.row : await membershipFor(db, userId);
  const access = entitlement(row?.state ?? null, now, launch ? launch.launched : true);
  const grants = (row?.state.grants ?? []).filter(g => Date.parse(g.expiresAt) > now);
  const grant = grants.find(g => g.expiresAt === access.until);
  const allowance = !accessLive || access.full ? null : await weeklyFor(db, userId, now);
  const { checkoutPending, storedState, paymentState } = monthlyPayment(row, now);
  const canManage = !!row?.stripe_customer_id;
  const needsRecovery = paymentState === 'failed' || paymentState === 'action_required';
  // A Checkout page the buyer opened and has not paid on. The server hands
  // that same page back until its hour is up (startManagedCheckout), so the
  // way to it stays on screen; otherwise someone who steps back from Stripe
  // is told a payment is pending and has nowhere to go. If they did pay and
  // the confirmation is still on its way, the server refuses the second ask.
  const canResumeCheckout = (!launch || launch.launched) && !access.full && !row?.deleting && !row?.billing_stopping &&
    row?.checkout_flow === 'managed' && !!row.checkout_managed_terms && !row.checkout_setup_started_at &&
    !row.checkout_setup_pending && Date.parse(row.checkout_expires_at ?? '') > now &&
    storedState !== 'failed' && storedState !== 'action_required';
  const mayBuy = (!launch || launch.launched) && !access.full && !row?.deleting;
  // Which purchase this account is offered. An account part-way through a
  // capped monthly purchase keeps it. Otherwise it is whatever the server's
  // switches offer a new buyer: a renewing plan, one payment, or (with both
  // switches off) the capped monthly purchase, in which case neither of the
  // other two records is read.
  const offer: FullAccessOffer = monthlyPurchaseInProgress(row, now, access) ? 'capped'
    : renewingOffered(env) ? 'renewing' : onePaymentOffered(env) ? 'one_payment' : 'capped';
  // A one-payment Checkout page the buyer opened and has not finished. Like the
  // monthly one, the way back to that same page stays on screen for its hour.
  const opened = offer === 'one_payment' && mayBuy ? await openOnePaymentAttempt(db, userId) : null;
  // A finished page whose payment has not settled keeps the purchase pending
  // however old its lease is.
  const onePaymentOpen = !!opened && (Date.parse(opened.expires_at) > now || !!opened.pending_since);
  const pass = (row?.state.passes ?? []).find(p => p.status === 'paid' && access.until !== null && Date.parse(p.expiresAt) === Date.parse(access.until));
  // A renewing plan. Its record is read when the plans are on offer, or when
  // this account has ever paid for one, so a plan already bought is shown and
  // can be cancelled with the offer switched off.
  const readsRenewing = !row?.deleting && (renewingOffered(env) || (row?.state.passes ?? []).some(p => p.kind === 'renewing'));
  const renewingPlan = readsRenewing ? await activeRenewing(db, userId) : null;
  // The same for a renewing Checkout page opened and not finished.
  const renewingOpened = offer === 'renewing' && mayBuy && !renewingPlan ? await openRenewingAttempt(db, userId) : null;
  const renewingOpen = !!renewingOpened && (Date.parse(renewingOpened.expires_at) > now || !!renewingOpened.pending_since);
  // Stripe's own word for a renewal that has not been paid.
  const renewalUnpaid = !!renewingPlan && !['active', 'trialing', null].includes(renewingPlan.provider_status);
  const pageOpen = onePaymentOpen || renewingOpen;
  return {
    ...access,
    source: grant?.source ?? (pass ? (pass.kind === 'renewing' ? 'renewing' as const : 'one_payment' as const)
      : row?.state.invoices.some(i => i.status === 'paid') ? 'stripe' as const : null),
    canManage, paymentState: pageOpen ? 'pending' as const : paymentState, initialInvoiceDelay: !pageOpen && row?.checkout_flow === 'setup_schedule',
    offer,
    // A one-payment page was opened and its outcome is not recorded yet.
    // "Check payment status" then asks Stripe and confirms a payment made.
    ...(opened?.session_id ? { onePaymentCheck: true } : {}),
    // The same for a renewing page, and for a plan whose renewal is unpaid:
    // the check reads the plan at Stripe and records a payment made since.
    ...(renewingOpened?.session_id || renewalUnpaid ? { renewingCheck: true } : {}),
    // The account's renewing plan, as Stripe last reported it. `renewsAt` is
    // the next charge; once the buyer has cancelled there is none, and
    // `endsAt` says when the plan stops. No access is decided from this.
    ...(renewingPlan ? { renewing: { plan: renewingPlan.plan, amountUsd: renewingPlan.amount_cents / 100,
      renewsAt: renewingPlan.ends_at ? null : renewingPlan.current_period_end, endsAt: renewingPlan.ends_at, unpaid: renewalUnpaid },
      canCancelRenewal: !renewingPlan.ends_at } : {}),
    // A plan that has not ended is paid or cancelled, never bought again.
    canCheckout: mayBuy && !pageOpen && !renewingPlan && !['pending', 'failed', 'action_required', 'stopping'].includes(paymentState ?? ''),
    canResumeCheckout: canResumeCheckout || (onePaymentOpen && !opened?.pending_since) || (renewingOpen && !renewingOpened?.pending_since),
    canRecover: canManage && needsRecovery && !!row?.payment_status?.invoiceId && row?.payment_status?.recoverable === true,
    canStop: canManage && !row?.deleting && paymentState !== 'canceled' &&
      (!!row?.stripe_subscription_id || checkoutPending || paymentState !== null),
    weekly: allowance
      ? { served: allowance.served, left: allowance.left, ...(!allowance.allowed ? { retryAt: allowance.retryAt } : {}) }
      : { served: 0, left: WEEKLY_QUESTION_LIMIT },
  };
}
