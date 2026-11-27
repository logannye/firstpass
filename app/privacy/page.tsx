import { billingOffersLive, serviceConfigured } from '@/lib/billing/runtime';
import { shownOffer } from '@/lib/site/pricing-copy';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactEmail, LegalPage, Operator, type LegalSection } from '@/components/site/Legal';
import { LEGAL } from '@/lib/site/legal';

export const metadata: Metadata = {
  title: 'Privacy policy',
  alternates: { canonical: '/privacy' },
  description: 'What firstpass collects when you use it, why, and what you can do about it.',
};

// Every statement of fact below describes the code as it is. If the site
// starts storing something new, sending something new to the server, or using
// a new outside service, this page changes in the same commit.
// test/unit/legal.test.mjs checks the claims it can.
function sections(offersLive: boolean, servicing: boolean): LegalSection[] {
  const handlesPayments = offersLive || servicing;
  // Full access is offered as one payment (the server's BILLING_ONE_PAYMENT
  // switch). What is kept for such a purchase is said beside the rest, in the
  // paragraph shown once payments are handled.
  // A renewing plan (BILLING_RENEWING) replaced it for new buyers; a purchase
  // made by one payment before then is still kept as described.
  const offer = shownOffer();
  const renewing = offer === 'renewing';
  const onePayment = offer === 'one_payment' || renewing;
  return [
  {
    id: 'what-we-collect',
    title: 'What we collect',
    body: (
      <>
        <h3>Your account</h3>
        <p>
          Your email address and a password. The password is stored only as a scrambled value (a hash)
          by our sign-in provider. We cannot read it and nobody can look it up.
        </p>
        <p>
          We do not check that an email address belongs to the person who registers it. Use an address
          you control: it is the only way to reset your password, and the address we answer privacy
          requests at.
        </p>

        <h3>Your practice record</h3>
        <p>When you practice, we store on our servers:</p>
        <ul>
          <li>the study blocks and exam days you start, and when each began and ended;</li>
          <li>which questions were in each block;</li>
          <li>the answer you chose for each question, and whether you marked it;</li>
          <li>in Study Mode, the notes you write and the passages you highlight for your own question review;</li>
          <li>your place in missed-question review, when it was last saved, and whether you chose to finish that review;</li>
          <li>where you are in an unfinished exam day, including the time left on its clocks;</li>
          <li>when each question was open and for how long, each change of your answer and of its mark, and when in the block each happened;</li>
          <li>
            how you used the tools on each question: how many answers you had struck out, how many
            highlights you had made, whether you had written a note, and how often you opened the lab
            values and the calculator;
          </li>
          <li>how each block ended, by its clock or by you, and how much of its clock was used.</li>
        </ul>

        <h3>What stays in your browser</h3>
        <p>
          Your browser keeps a working copy of your active block and your display settings. The
          specific answers you strike out stay on your device. In Exam Mode and the public sample,
          the contents of notes and highlights also stay on your device. Clearing your browser&rsquo;s
          site data removes its local copies. Your account still holds your saved Study Mode notes
          and highlights with the corresponding block.
        </p>

        <h3>Annual referrals</h3>
        <p>If you participate, we record the invitation, the referring and referred accounts, the eligible purchase and payout status. We use your account email to contact you privately and arrange your reward through US PayPal or Venmo. The payout provider receives the delivery information it needs to process your reward. Your classmate does not receive your payment details or account email from FirstPass.</p>

        <h3>Technical records</h3>
        <p>
          Like every website, the services that host firstpass keep a log of requests: your IP address,
          your browser type, the page or file asked for, and the time. Sign-ins are recorded the same
          way.
        </p>

        <h3>What you send us</h3>
        <p>
          If you write to us, we receive your email address and whatever you put in the message.
        </p>

        <h3>What we do not collect</h3>
        <p>
          Creating a firstpass account does not require your name, your school or your exam date.
          We never see or store a full card number. The site
          carries no advertising, no analytics trackers and no social media buttons.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: (
      <>
        <p>firstpass sets only the cookies it needs to work:</p>
        <ul>
          <li>if you sign up from an invitation and need to confirm your email, a cookie keeps the referral link in that browser for up to one day;</li>
          <li>sign-in cookies, which keep you signed in as you move between pages;</li>
          <li>
            one cookie that lasts up to an hour after you ask for a password reset. It holds the email
            address you entered, so the page can carry on with the reset when you come back from your
            email. It is removed by the time your new password is saved.
          </li>
        </ul>
        <p>There are no advertising or tracking cookies, which is why you are not shown a cookie banner.</p>
      </>
    ),
  },
  {
    id: 'how-we-use-it',
    title: 'How we use it',
    body: (
      <>
        <ul>
          <li>
            To run the service: sign you in, resume a block or exam day you left, score a study block, and
            show you a report of an exam day when it is over: your answers counted by block and by subject,
            and how you used the clock.
          </li>
          <li>To give you feedback on answers you check during Study Mode, and show your completed answers and available explanations after a study block or exam day.</li>
          <li>To return your own note and highlights to the same question when you review a study block, and to reopen a missed-question review where you left it.</li>
          <li>
            To show you how you took a finished study block: how long each question was open and the
            answers you chose on the way.
          </li>
          <li>
            To build the reports of your own practice from the rest of what is recorded about how you
            took a block: each change of a question&rsquo;s mark, your use of the tools, and how each
            block ended.
          </li>
          <li>
            To show you how you are doing across your blocks and exam days: your answers counted over time
            and by subject.
          </li>
          <li>To send the emails an account needs, such as the one for a password reset. We do not send marketing email.</li>
          <li>To keep the service working and secure: finding faults, and spotting and stopping abuse.</li>
          <li>
            To improve the questions. We may study answers across all accounts together to find questions
            that are flawed, ambiguous, or far easier or harder than intended.
          </li>
        </ul>
        <p>We do not sell your information, and we do not share it with anyone for advertising.</p>
      </>
    ),
  },
  {
    id: 'who-handles-it',
    title: 'Who else handles it',
    body: (
      <>
        <p>{handlesPayments ? 'Four' : 'Three'} companies help firstpass run and handle information as described below.</p>
        <ul>
          <li>
            <strong>Supabase</strong> runs our sign-in service and database. Your account and practice
            record are stored there, in {LEGAL.dataLocation}.
          </li>
          <li>
            <strong>Vercel</strong> hosts the website and keeps the request logs described above.
          </li>
          <li>
            <strong>Resend</strong> delivers the emails an account needs, such as the one for a
            password reset. It is given your email address and the email itself.
          </li>
          {handlesPayments && <li><strong>{LEGAL.payments.processor}</strong> sells paid access through Link as merchant of record.</li>}
        </ul>
        <p>
          Two more carry the email you send us. <strong>ImprovMX</strong> forwards mail sent to{' '}
          <ContactEmail /> to our mailbox, and <strong>Google</strong> runs that mailbox, in Gmail.
          They are given what you write and the address you write from.
        </p>
        {handlesPayments && !offersLive && <p>New purchases are paused. {LEGAL.payments.processor} continues to handle payments and payment records for existing purchases.</p>}
        {handlesPayments ? (
          <p>
            {LEGAL.payments.processor} Managed Payments independently handles payments, tax, fraud,
            disputes, transaction support and refunds. Its hosted payment pages receive your email,
            billing name and address, payment details, and information needed to calculate tax.
            This processing is covered by <a href="https://stripe.com/privacy">its privacy policy</a>.
            We never see or store a full card number. We keep references to your customer record,
            purchase cycles, invoices and their payment, refund or dispute status, confirmation of
            the payment terms you accepted, access grants, and the date your access runs to.
            {renewing && ' For a monthly or annual plan, the references are to that plan, to each of its payments, to whether a payment was refunded or disputed, and to when the plan renews or ends.'}
            {onePayment && ' For a purchase made by one payment, the references are to that purchase, to its payment, and to whether the payment was refunded or disputed.'}
          </p>
        ) : (
          <p>
            firstpass takes no payment today. When paid plans begin, {LEGAL.payments.processor} Managed Payments
            will sell paid access through Link as merchant of record. It will independently handle payments,
            tax, fraud, disputes, transaction support and refunds. Its hosted pages will receive your email,
            billing name and address, payment details, and information needed to calculate tax, under{' '}
            <a href="https://stripe.com/privacy">its privacy policy</a>. We will never see or store a full card number.
            We will keep references to your customer record, purchase cycles, invoices and their payment,
            refund or dispute status, confirmation of the payment terms you accepted, access grants,
            and the date your access runs to. This page will name {LEGAL.payments.processor} among the
            companies above before the first payment is taken.
          </p>
        )}
        <p>Beyond those {handlesPayments ? 'six' : 'five'}, we share personal information only in these cases:</p>
        <ul>
          <li>when the law requires it, for example in response to a valid court order;</li>
          <li>
            if firstpass is transferred to a new operator, in which case your account moves with it and
            this policy keeps applying until you are told otherwise.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'how-long',
    title: 'How long we keep it',
    body: (
      <>
        <p>
          We keep your account and your practice record until you delete your account.
          Once account deletion succeeds, its blocks, answers and exam days are deleted with it, at once.
        </p>
        {handlesPayments && <p>
          Deleting your firstpass account does not delete payment records {LEGAL.payments.processor} keeps
          under its own policies and legal obligations. You can contact it through Link support about those records.
        </p>}
        <p>
          Request logs are kept by our hosting and database providers for a limited period that they
          set, and are then deleted. Resend keeps its record of an email it has delivered for a
          limited period that it sets.
        </p>
        <p>
          Email you send us stays in our mailbox until we delete it, and ImprovMX keeps a log of the
          mail it forwards for a limited period that it sets.
        </p>
      </>
    ),
  },
  {
    id: 'your-choices',
    title: 'Your choices',
    body: (
      <>
        <p>
          You can request account deletion from the Delete account link on your dashboard. We stop
          future payments before deleting the account. If that step cannot be completed, your account
          stays intact and the page asks you to try again. Once deletion succeeds, it takes effect
          immediately and cannot be undone.
        </p>
        <p>
          You can also ask us for a copy of the information we hold about you, ask us to correct it,
          or ask us to delete your account for you if you can no longer sign in. Write to{' '}
          <ContactEmail /> from the email address on your account, so we know the request is yours.
          We answer within {LEGAL.responseDays} days.
        </p>
        <p>
          You can change your password at any time from your dashboard, and you can remove what is
          stored in your browser by clearing the site&rsquo;s data.
        </p>
        <p>
          Depending on where you live, the law may give you further rights over your personal
          information. We honor these requests wherever you live, and we will not treat you differently
          for making one.
        </p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <>
        <p>
          All traffic to firstpass is encrypted in transit. The database enforces that an account can
          read only its own practice record, and the answer key is never sent to your browser before a
          block has ended.
        </p>
        <p>
          No system is perfectly secure. If you find a weakness, please tell us at <ContactEmail /> so
          we can fix it.
        </p>
      </>
    ),
  },
  {
    id: 'age',
    title: 'Age',
    body: (
      <p>
        firstpass is for adults preparing for a medical licensing exam. You must be at least{' '}
        {LEGAL.minimumAge} to have an account, and we do not knowingly collect information from anyone
        younger. If you believe a child has created an account, write to us and we will delete it.
      </p>
    ),
  },
  {
    id: 'where',
    title: 'Where your information is held',
    body: (
      <p>
        firstpass is run from {LEGAL.dataLocation}. Our account and practice database is stored there.
        If you use firstpass from another country, that information is transferred to and processed in{' '}
        {LEGAL.dataLocation}. Payment information {handlesPayments ? 'is' : 'will be'} handled by {LEGAL.payments.processor} under its own
        privacy policy, which describes where it processes information.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <p>
        When this policy changes, the date at the top changes with it. If a change affects how we use
        information we already hold about you, we will say so on the site or by email before it takes
        effect.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about this policy or about your information: <ContactEmail />. The rules for using
        firstpass are in the <Link href="/terms">terms of use</Link>.
      </p>
    ),
  },
];
}

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      effective={LEGAL.privacyEffective}
      intro={
        <>
          <p>
            firstpass is a practice tool for the USMLE Step 1 exam. This page says what we collect when
            you use it, why, and what you can do about it.
          </p>
          <p>
            firstpass is operated by <Operator />. &ldquo;We&rdquo; and &ldquo;us&rdquo; on this page
            mean the operator.
          </p>
        </>
      }
      sections={sections(billingOffersLive(), serviceConfigured())}
    />
  );
}
