import { cache } from 'react';
import type { Metadata } from 'next';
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
const load = cache(async (id: string): Promise<{ user: boolean; review: BlockReview | null }> => {
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) return { user: false, review: null };
  return { user: true, review: await loadBlockReview(serviceClient(), data.user.id, id) };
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

export default async function StudyBlockPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { show, q, view } = await searchParams;
  const { user, review } = await load(id);
  if (!user) redirect('/login');
  if (!review) notFound();

  return <BlockReviewReader key={id} id={id} review={review}
    initialShow={typeof show === 'string' ? show : undefined}
    initialScreen={typeof view === 'string' ? view : undefined}
    initialQuestion={typeof q === 'string' ? q : undefined} />;
}
