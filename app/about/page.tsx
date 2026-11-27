import type { Metadata, ResolvingMetadata } from 'next';
import Link from 'next/link';
import { billingLive, billingOffersLive } from '@/lib/billing/runtime';
import { WEEKLY_QUESTION_LIMIT } from '@/lib/billing/terms';
import { ContactEmail, LegalPage, Operator, type LegalSection } from '@/components/site/Legal';
import { JsonLd } from '@/components/site/JsonLd';
import { ABOUT } from '@/lib/site/about';
import { GUIDES, USMLE_STEP1_MATERIALS } from '@/lib/site/guides';
import { LEGAL } from '@/lib/site/legal';
import { pageMetadata } from '@/lib/site/page-metadata';
import { POSITIONING } from '@/lib/site/positioning';
import {
  offerPriceSentence, onePaymentRefundLine, renewingAccessSentence, renewingRefundLine, shownOffer, signupLead,
} from '@/lib/site/pricing-copy';
import { ALTERNATE_NAMES, aboutGraph } from '@/lib/site/structured-data';
import { SITE_URL } from '@/lib/site/url';

export const generateMetadata = (_props: unknown, parent: ResolvingMetadata): Promise<Metadata> =>
  pageMetadata(ABOUT, parent);

// What firstpass is, who it is for, what is in it, what it costs and who runs
// it, as plain sentences under plain headings. It is the page a search engine
// or an assistant reads to answer "what is firstpass" (docs/POSITIONING.md,
// "Search"), so each paragraph can be quoted alone and still be true.
//
// Every fact has one home and is read from it: the price and whether anything
// is on sale from the billing switches, the operator and the address from
// lib/site/legal.ts, the links to the guides from lib/site/guides.ts. The day
// is written out in words, and test/unit/about-page.test.mjs holds those words
// to the day the exam shell runs.
//
// The page states what firstpass is. It does not list what firstpass is not,
// it gives no size for the bank, and it says nothing of the operator beyond
// what the legal pages say.
const HOST = new URL(SITE_URL).host;

// What it costs follows the two billing switches, as the plans page and the
// footer do. While new purchases are paused no price is stated and the plans
// page, which answers "not found" then, is not linked.
function Cost() {
  if (!billingLive()) {
    return <p>Everything on firstpass is free today. No card is needed to create an account.</p>;
  }
  const allowance = (
    <p>
      {signupLead(true)} A free account has {WEEKLY_QUESTION_LIMIT} study questions a week. Full access adds
      the exam day and study blocks without the weekly allowance.
    </p>
  );
  if (!billingOffersLive()) {
    return <>{allowance}<p>New purchases of full access are paused.</p></>;
  }
  const offer = shownOffer();
  return (
    <>
      {allowance}
      <p>
        {offerPriceSentence(offer)}{' '}
        {offer === 'renewing'
          ? `${renewingAccessSentence()} ${renewingRefundLine()}`
          : offer === 'one_payment'
          ? onePaymentRefundLine()
          : `Any payment is refunded in full if you ask within ${LEGAL.payments.refundDays} days of it.`}
      </p>
      <p><Link href="/pricing">Plans</Link> has both plans side by side.</p>
    </>
  );
}

const sections: LegalSection[] = [
  {
    id: 'what-it-is',
    title: 'What it is',
    body: (
      <>
        <p>
          firstpass runs in a web browser. It shows practice questions for Step 1 on a screen laid out
          like the one at the test center, with the tools in the same places: the question list, Mark,
          strikeout, highlighting, notes, lab values, the calculator and the clock. It is an independent
          rebuild of the screen, the tools and the timing, with original questions.
        </p>
        <p>
          It also runs the whole test day in the current format: fourteen 30-minute blocks of 20
          questions, 55 minutes of break time to spend between blocks, and eight hours on one clock.
        </p>
        <p>Four guides go through the exam itself:</p>
        <ul>
          <li><Link href={GUIDES.examScreen.path}>{GUIDES.examScreen.link}</Link></li>
          <li><Link href={GUIDES.testDay.path}>{GUIDES.testDay.link}</Link></li>
          <li><Link href={GUIDES.changes2026.path}>{GUIDES.changes2026.link}</Link></li>
          <li><Link href={GUIDES.fullRehearsal.path}>{GUIDES.fullRehearsal.link}</Link></li>
        </ul>
      </>
    ),
  },
  {
    id: 'who-it-is-for',
    title: 'Who it is for',
    body: (
      <>
        <p>
          Medical students can start in first year with questions on the organ system or subject their course
          is covering. Closer to Step 1, a mixed block rehearses the pace, and a full exam day lets you
          try your breaks and see how eight hours at the screen feels.
        </p>
        <p>
          It is practice in addition to the exam&rsquo;s own materials. The USMLE publishes{' '}
          <a href={USMLE_STEP1_MATERIALS}>a tutorial and practice blocks</a> for Step 1, and they are
          worth doing as well.
        </p>
      </>
    ),
  },
  {
    id: 'what-is-in-it',
    title: 'What is in it',
    body: (
      <>
        <ul>
          <li>A <a href="/sample">sample block</a> of five questions, open without an account.</li>
          <li>
            Study blocks of 10, 20, 30 or 40 questions, timed at exam pace, with your score and an answer
            key when a block ends.
          </li>
          <li>
            A review of each finished study block, one question at a time: your answer, the correct
            answer and the time you spent.
          </li>
          <li>
            In-depth explanations show what the question is testing, why the right answer is right, and
            why each of the others is not. In Study Mode, choose feedback after each question or after
            the block. In Exam Mode, answers and explanations open after the full day ends.
          </li>
          <li>
            The exam day: the full schedule under one clock. When the day is over, your dashboard has its
            report.
          </li>
          <li>A dashboard that shows your progress by subject.</li>
        </ul>
        <p>
          The questions are original. Each is a clinical vignette written in the form of the exam&rsquo;s
          own sample questions, and the bank is built to the share of the exam that the USMLE publishes
          for each organ system.
        </p>
        <p>
          Some questions show a photograph, a radiograph, a scan or a picture taken through a microscope.{' '}
          <Link href="/credits">Image credits</Link> says where they come from.
        </p>
      </>
    ),
  },
  {
    id: 'what-it-costs',
    title: 'What it costs',
    body: <Cost />,
  },
  {
    id: 'who-runs-it',
    title: 'Who runs it',
    body: (
      <>
        <p>
          firstpass is run by <Operator />. Write to <ContactEmail /> with a question, a correction, or a
          mistake you have found in a question.
        </p>
        <p>
          firstpass is independent. USMLE is a joint program of the FSMB and the NBME, and firstpass is
          not affiliated with either.
        </p>
        <p>
          The <Link href="/privacy">privacy policy</Link> says what is kept about you, and the{' '}
          <Link href="/terms">terms</Link> say what you agree to when you use it.
        </p>
      </>
    ),
  },
  {
    id: 'the-name',
    title: 'The name',
    body: (
      <p>
        The name is written firstpass: one word, in lower case. Its address is {HOST}, so you may also see
        it written {ALTERNATE_NAMES.join(' or ')}.
      </p>
    ),
  },
];

export default function About() {
  return (
    <>
      <JsonLd data={aboutGraph(SITE_URL)} />
      <LegalPage
        title={ABOUT.heading}
        dated={false}
        intro={
          <>
            <p>
              firstpass is a practice tool for medical students preparing for USMLE Step 1. Its address is{' '}
              {HOST}.
            </p>
            <p className="mt-4">{POSITIONING.promise}</p>
          </>
        }
        sections={sections}
      />
    </>
  );
}
