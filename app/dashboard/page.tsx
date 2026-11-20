import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Notice } from '@/components/site/FormControls';
import { LocalTime } from '@/components/site/LocalTime';
import { Disclaimer } from '@/components/site/SiteChrome';
import { Wordmark } from '@/components/site/Wordmark';
import { serviceClient } from '@/lib/exam/db';
import { loadProgress, type OpenBlock } from '@/lib/exam/progress';
import type { Progress } from '@/lib/exam/progress-core';
import { LIST_LIMIT, listExamDays, type DayList, type DayListRow } from '@/lib/exam/report';
import { createClient } from '@/lib/supabase/server';
import { BySubject, HowYouAreDoing, RecentBlocks, Today } from './Progress';
import { FullAccessPrompt, Plan } from './Plan';
import { billingLive, billingOffersLive, serviceConfigured } from '@/lib/billing/runtime';
import { planFor } from '@/lib/billing/membership';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false, follow: false } };

const rowLink = 'whitespace-nowrap font-semibold text-chrome underline-offset-4 hover:underline';

// One exam day in the list. A day that is still running shows where it is and
// no number of any kind: its score is shown when the day is over, as the real
// exam's is, and never before.
function ExamDayRow({ day }: { day: DayListRow }) {
  const dateId = `exam-day-${day.id}`;
  return (
    <li className="grid gap-x-8 gap-y-1 border-t border-rule py-4 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-baseline">
      <span id={dateId} className="font-semibold text-ink">
        <LocalTime iso={day.startedAt} kind="date" />
      </span>
      {day.kind === 'running' && (
        <>
          <span className="leading-relaxed text-ink">
            {day.phase === 'block' && (
              <>In progress: block {day.blockIndex} of {day.blockCount}, on the clock until <LocalTime iso={day.phaseDeadlineAt} kind="time" />.</>
            )}
            {day.phase === 'break' && <>In progress: on a break after block {day.blockIndex} of {day.blockCount}.</>}
            {day.phase === 'tutorial' && <>In progress: in the tutorial.</>}
            <span className="block text-muted">Its report will be here when the day is over.</span>
          </span>
          {/* A plain link, for the same reason as the button above. */}
          <a href="/exam" aria-describedby={dateId} className={rowLink}>Open the exam</a>
        </>
      )}
      {day.kind === 'report' && (
        <>
          <span className="flex flex-wrap gap-x-8 gap-y-1 tabular-nums text-ink">
            <span>{`${day.opened} of ${day.blockCount} blocks opened`}</span>
            <span>{`${day.total.correct} of ${day.total.given} correct${day.total.percent === null ? '' : ` (${day.total.percent}%)`}`}</span>
          </span>
          <Link href={`/dashboard/exam-days/${day.id}`} aria-describedby={dateId} className={rowLink}>View report</Link>
        </>
      )}
      {day.kind === 'empty' && (
        <span className="text-muted sm:col-span-2">
          {day.opened === 0 ? 'No block was opened.' : 'No block was finished.'}
        </span>
      )}
      {day.kind === 'unavailable' && (
        <span className="text-muted sm:col-span-2">This day&rsquo;s report cannot be shown right now.</span>
      )}
    </li>
  );
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  // proxy.ts lets a request through on a token whose signature is good, and a
  // token outlives a deleted account by up to an hour. This asks the sign-in
  // service, so it is where such a session is turned away.
  if (!data.user) redirect('/login');

  // The list is an addition to this page, so a failure to read it leaves the
  // rest of the page standing: the way into the exam matters more.
  let examDays: DayList | null = null;
  try {
    examDays = await listExamDays(serviceClient(), data.user.id);
  } catch (problem) {
    console.error('dashboard: the list of exam days could not be read', problem);
  }

  // The figures are an addition too, and fail apart from the list: a question
  // missing from the bank stops them (there is no total that leaves one out)
  // and must not take the list of exam days, or the way into the exam, with it.
  // They are read after the list, which brings a day whose time ran out up to
  // date; a second reading of such a day would find it already over.
  let progress: Progress | null = null;
  let open: OpenBlock | null = null;
  try {
    ({ progress, open } = await loadProgress(serviceClient(), data.user.id));
  } catch (problem) {
    console.error('dashboard: the figures could not be worked out', problem);
  }
  const running = examDays?.days.find((day) => day.kind === 'running') ?? null;
  const offersLive = billingOffersLive();
  const accessLive = billingLive();
  const canService = serviceConfigured();
  let showPlan = accessLive;
  let plan: Awaited<ReturnType<typeof planFor>> | null = null;
  if (accessLive || canService) {
    try {
      plan = await planFor(serviceClient(), data.user.id, Date.now(), accessLive);
      showPlan = accessLive || plan.canManage;
    } catch {
      // A failed read must not remove the only route to stop existing payments.
      showPlan = true;
      console.error('dashboard: plan unavailable');
    }
  }

  // A payment that is waiting on something goes above everything else. Any
  // other plan keeps its place lower down, and a free account is shown the
  // way to full access under the day's first action instead.
  const attention = plan !== null && ['pending', 'failed', 'action_required', 'stopping'].includes(plan.paymentState ?? '');
  const planSection = showPlan
    ? <Plan plan={plan} offersLive={offersLive} accessLive={accessLive} canService={canService} first={attention} />
    : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Wordmark href="/dashboard" className="text-chrome" />
          <div className="flex items-center gap-4 text-[0.9375rem]">
            <span className="hidden text-muted sm:inline">{data.user?.email}</span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="font-semibold text-chrome underline-offset-4 hover:underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-14 sm:px-8 sm:py-20">
        {/* Where a password reset or change ends: the answer to "did that work?" */}
        {notice === 'password-changed' && (
          <div className="mb-10 max-w-[56ch]">
            <Notice tone="info">Your password has been changed.</Notice>
          </div>
        )}
        {attention && planSection}
        <Today
          running={running && running.kind === 'running' ? running : null}
          open={open}
          started={progress === null ? null : progress.started}
          latest={progress?.recent[0] ?? null}
          latestMarked={progress?.latestMarked ?? 0}
        />
        {offersLive && plan?.canCheckout && <FullAccessPrompt offer={plan.offer} />}

        <HowYouAreDoing progress={progress} examDays={examDays} />
        <BySubject progress={progress} />
        <RecentBlocks progress={progress} />
        {!attention && planSection}

        <section aria-labelledby="exam-days" className="mt-16 border-t border-rule pt-10">
          <h2 id="exam-days" className="font-display text-[1.75rem] font-medium leading-tight tracking-[-0.01em] text-ink">
            Your exam days
          </h2>
          <p className="mt-3 max-w-prose leading-relaxed text-muted">
            Eight hours on the clock. The last screen shows no score, as on the real exam, and the
            day&rsquo;s report is here when it is over.
          </p>
          {examDays === null && (
            <p className="mt-3 leading-relaxed text-muted">Your exam days cannot be shown right now.</p>
          )}
          {examDays !== null && examDays.days.length === 0 && (
            <p className="mt-3 leading-relaxed text-muted">Your exam-day reports appear here.</p>
          )}
          {examDays !== null && examDays.days.length > 0 && (
            <ul className="mt-5">
              {examDays.days.map((day) => <ExamDayRow key={day.id} day={day} />)}
            </ul>
          )}
          {examDays?.more && (
            <p className="mt-3 text-sm text-muted">{`These are your ${LIST_LIMIT} most recent exam days.`}</p>
          )}
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-6 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Disclaimer className="max-w-[70ch] text-xs leading-relaxed text-muted" />
          {/* Four links do not fit one line on a phone. They wrap as whole
              links, never in the middle of one. */}
          <nav aria-label="Footer" className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link href="/privacy" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
            <Link href="/terms" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">Terms</Link>
            <Link href="/account/password" className="whitespace-nowrap font-semibold text-chrome underline-offset-4 hover:underline">
              Change password
            </Link>
            <Link href="/account/delete" className="whitespace-nowrap text-muted underline-offset-4 hover:text-ink hover:underline">
              Delete account
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
