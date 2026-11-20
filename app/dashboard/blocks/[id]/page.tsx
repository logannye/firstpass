import { cache } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { missedReviewState } from '@/lib/exam/missed-review';
import { REPORTS_START } from '@/lib/exam/report-core';
import type { InitialMissedVisit } from './MissedReviewWriter';
import { notFound, redirect } from 'next/navigation';
import { loadBlockReview } from '@/lib/exam/block-review';
import { viewOf, type BlockReview } from '@/lib/exam/block-review-core';
import { serviceClient } from '@/lib/exam/db';
import { createClient } from '@/lib/supabase/server';
import { BlockReviewReader } from './BlockReviewReader';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// The block, read once for a request: the title and the page both need it,
// and React's cache() gives the second asker the first one's answer. `user`
// is null with nobody signed in, and then nothing else is read.
const load = cache(async (id: string): Promise<{ user: string | null; review: BlockReview | null }> => {
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) return { user: null, review: null };
  return { user: data.user.id, review: await loadBlockReview(serviceClient(), data.user.id, id) };
});

// The title names the question on the page. The page changes its question
// without leaving its address's path, and the title is what tells a tab, the
// history and a screen reader (which is read the new title when a link is
// followed) that it did.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const { show, q, view } = await searchParams;
  const { review } = await load(id);
  if (review && view === 'summary') return { title: 'Block summary · Study block', robots: { index: false, follow: false } };
  const current = review ? viewOf(review, show, q).current : null;
  return {
    title: current ? `Question ${current.number} of ${review!.questions.length} · Study block` : 'Study block',
    robots: { index: false, follow: false },
  };
}

// Cold HTML can be read, followed, or closed before React hydrates. Only a
// real top-level document navigation records that rendered miss. Metadata,
// link prefetch, speculative prerender and RSC requests are read-only.
function documentVisit(request: Headers) {
  return request.get('sec-fetch-mode') === 'navigate' && request.get('sec-fetch-dest') === 'document' &&
    !request.has('rsc') && !request.has('next-router-prefetch') && !request.has('next-router-segment-prefetch') &&
    ![request.get('purpose'), request.get('sec-purpose'), request.get('x-purpose'), request.get('x-moz')]
      .some(value => /prefetch|prerender/i.test(value ?? ''));
}

export default async function StudyBlockPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { show, q, view, save } = await searchParams;
  const { user, review } = await load(id);
  if (!user) redirect('/login');
  if (!review) notFound();

  let presented = review;
  let visit: InitialMissedVisit | undefined;
  if (show === 'wrong' && view !== 'summary' && save !== 'failed' && save !== 'conflict' && documentVisit(await headers())) {
    const selected = viewOf(review, show, q);
    if (selected.filter === 'wrong' && selected.current) {
      const question = selected.current.number;
      const writer = randomUUID();
      // If the network fails, hydration still attempts the ordinary write.
      const data = await serviceClient().rpc('save_missed_review_position', {
        p_block_id: id, p_user_id: user, p_question: question, p_finished: false,
        p_version: review.missedReview?.version ?? 0, p_reports_start: REPORTS_START,
        p_writer: writer, p_sequence: 1,
      }).then(result => result.data, () => null);
      const state = missedReviewState(data?.state);
      if (data?.status === 'saved' && state && state.question === question && !state.finished) {
        presented = { ...review, missedReview: state };
        visit = { question, writer };
      } else if (data?.status === 'conflict') {
        presented = { ...review, missedReview: state };
        visit = { question, writer: null };
      }
    }
  }

  return <BlockReviewReader key={id} id={id} review={presented} initialVisit={visit}
    initialSave={typeof save === 'string' ? save : undefined}
    initialShow={typeof show === 'string' ? show : undefined}
    initialScreen={typeof view === 'string' ? view : undefined}
    initialQuestion={typeof q === 'string' ? q : undefined} />;
}
