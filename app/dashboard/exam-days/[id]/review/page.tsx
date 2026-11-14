import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { serviceClient } from '@/lib/exam/db';
import { loadExamReview } from '@/lib/exam/review';
import { Wordmark } from '@/components/site/Wordmark';

export const metadata: Metadata = { title: 'Completed answers', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function ExamReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) redirect('/login');
  const review = await loadExamReview(serviceClient(), data.user.id, id);
  if (!review) notFound();
  return <div className="min-h-dvh">
    <header className="border-b border-rule px-5 py-4 sm:px-8"><div className="mx-auto max-w-3xl"><Wordmark href="/dashboard" className="text-chrome" /></div></header>
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
      <Link href={`/dashboard/exam-days/${id}`} className="font-semibold text-chrome underline underline-offset-4">Back to your exam-day report</Link>
      <h1 className="mt-8 font-display text-3xl text-ink">Completed answers</h1>
      <p className="mt-4 leading-relaxed text-muted">Your day has ended. These are the answers from blocks you opened and finished. Explanations appear when reviewed text is available for that question.</p>
      {review.blocks.map(block => <section key={block.number} className="mt-10" aria-labelledby={`block-${block.number}`}>
        <h2 id={`block-${block.number}`} className="font-display text-2xl text-ink">Block {block.number}</h2>
        <ol className="mt-5 space-y-6">{block.questions.map(q => <li key={q.number} className="break-words border-t border-rule pt-5">
          <h3 className="font-semibold text-ink">Question {q.number}</h3>
          <p className="mt-3 leading-relaxed text-muted">Your answer: {q.chosen ? `${q.chosen}. ${q.chosenText ?? ''}` : 'Not answered'}</p>
          <p className="mt-2 leading-relaxed text-ink">Correct answer: {q.answer}. {q.answerText}</p>
          {q.explanation ? <div className="mt-4 space-y-3 leading-relaxed text-ink"><h4 className="font-semibold">Explanation</h4>{q.explanation.split(/\n\s*\n/).map((paragraph,index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}</div>
            : <p className="mt-4 text-sm text-muted">An explanation is not available for this question.</p>}
        </li>)}</ol>
      </section>)}
    </main>
  </div>;
}
