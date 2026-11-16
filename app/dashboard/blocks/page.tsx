import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LocalTime } from '@/components/site/LocalTime';
import { Wordmark } from '@/components/site/Wordmark';
import { serviceClient } from '@/lib/exam/db';
import { loadStudyBlocks } from '@/lib/exam/progress';
import { percentOf } from '@/lib/exam/report-core';
import { createClient } from '@/lib/supabase/server';

// Every finished study block of the student who is signed in, newest first,
// each a way to its own page. The score of a block is the dashboard's rule 4
// (lib/exam/progress-core.ts): its own questions, repeats included.

export const metadata: Metadata = { title: 'Study blocks', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const link = 'font-semibold text-chrome underline underline-offset-4';

export default async function StudyBlocksPage() {
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) redirect('/login');
  const blocks = await loadStudyBlocks(serviceClient(), data.user.id);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-rule px-5 py-4 sm:px-8">
        <div className="mx-auto max-w-3xl"><Wordmark href="/dashboard" className="text-chrome" /></div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <Link href="/dashboard" className={link}>Back to your dashboard</Link>
        <h1 className="mt-8 font-display text-3xl text-ink">Study blocks</h1>
        {blocks.length === 0
          ? <p className="mt-6 leading-relaxed text-muted">No finished study blocks yet.</p>
          : (
            <ul className="mt-8">
              {blocks.map((block) => {
                const percent = percentOf(block.correct, block.given);
                const scoreId = `block-score-${block.id}`;
                return (
                  <li key={block.id} className="grid grid-cols-2 gap-x-8 gap-y-1 border-t border-rule py-3 last:border-b sm:grid-cols-[11rem_9rem_minmax(0,1fr)]">
                    <Link href={`/dashboard/blocks/${block.id}`} aria-describedby={scoreId} className={link}>
                      <LocalTime iso={block.endedAt} kind="date" />
                    </Link>
                    <span className="text-right text-muted sm:text-left">{`${block.size} questions`}</span>
                    <span id={scoreId} className="col-span-2 tabular-nums text-ink sm:col-span-1">
                      {`${block.correct} of ${block.given} correct${percent === null ? '' : ` (${percent}%)`}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
      </main>
    </div>
  );
}
