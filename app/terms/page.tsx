import { billingOffersLive, serviceConfigured } from '@/lib/billing/runtime';
import { paidTermsIntroduction, currencyDisclosure, onePaymentCurrencyDisclosure, shownOffer } from '@/lib/site/pricing-copy';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactEmail, LegalPage, Operator, type LegalSection } from '@/components/site/Legal';
import { LEGAL } from '@/lib/site/legal';

export const metadata: Metadata = {
  alternates: { canonical: '/terms' },
  title: 'Terms of use',
  description: 'The rules for using firstpass, a practice tool for the USMLE Step 1 exam.',
};

// "Fourth", from the number in lib/site/legal.ts, so the terms cannot name a
// different payment from the one the code stops at.
const PAYMENT_ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][LEGAL.payments.paymentsToCap - 1];

// `onePayment`: a new buyer is offered full access as one payment (the
// server's BILLING_ONE_PAYMENT switch, lib/billing/runtime.ts). The paid-plans
// section then opens with that purchase's terms, keeps the monthly terms
// under their own heading for a purchase already started that way, and ends
// with what is true of both. With the switch off the section is the monthly
// terms alone, exactly as before.
//
// `renewing`: a new buyer is offered a monthly or annual plan that renews
// until it is cancelled (BILLING_RENEWING). The section is then written for
// that offer (RenewingTerms below): the plans first, each earlier purchase
// under its own heading for anyone who bought that way, and last what is true
// of every purchase.
function sections(offersLive: boolean, servicing: boolean, onePayment = false, renewing = false): LegalSection[] {
  return [
  {
    id: 'what-firstpass-is',
    title: 'What firstpass is',
    body: (
      <>
        <p>
          firstpass is a practice tool for the USMLE Step 1 exam. You can take timed study blocks by
          subject or rehearse the eight-hour exam day on a screen modeled on the exam software.
        </p>
        <p>
          firstpass is independent. It is not affiliated with, endorsed by, or produced by the FSMB or
          the NBME. USMLE is a joint program of the FSMB and the NBME. The questions are written for
          firstpass. They are not real exam questions and have never appeared on an exam.
        </p>
      </>
    ),
  },
  {
    id: 'not-medical-advice',
    title: 'For exam preparation only',
    body: (
      <>
        <p>
          Everything on firstpass is for studying. It is not medical advice, and it is not a reference
          for the care of patients. Do not rely on it to diagnose or treat anyone, including yourself.
        </p>
        <p>
          We work to make every question accurate, but medicine changes and questions can contain
          mistakes. If you think one is wrong, please tell us at <ContactEmail />.
        </p>
      </>
    ),
  },
  {
    id: 'no-promise',
    title: 'No promise about your result',
    body: (
      <p>
        How you do on firstpass does not predict how you will do on Step 1. We do not promise that
        using firstpass will lead to a passing result or to any particular outcome.
      </p>
    ),
  },
  {
    id: 'your-account',
    title: 'Your account',
    body: (
      <ul>
        <li>You must be at least {LEGAL.minimumAge} to create an account.</li>
        <li>An account is for one person. Do not share it or let anyone else use it.</li>
        <li>
          Register with an email address you control. We do not verify it, and it is the only way to
          reset your password.
        </li>
        <li>Keep your password to yourself. You are responsible for what happens under your account.</li>
        <li>If you think someone else has used your account, tell us at <ContactEmail />.</li>
      </ul>
    ),
  },
  {
    id: 'what-you-may-do',
    title: 'What you may and may not do',
    body: (
      <>
        <p>
          You may use firstpass for your own exam preparation. That permission is personal to you, is
          not for commercial use, and ends if your account is closed.
        </p>
        <p>You may not:</p>
        <ul>
          <li>copy, publish, share, sell or give away the questions, in whole or in part;</li>
          <li>collect the questions in bulk, by hand or with software, or use a script or bot on the site;</li>
          <li>use the questions to build another question bank, study product or dataset;</li>
          <li>try to see another person&rsquo;s account or practice record;</li>
          <li>test, get around or break the site&rsquo;s security, or interfere with how it runs;</li>
          <li>use firstpass in any way that breaks the law.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'our-content',
    title: 'Our content',
    body: (
      <p>
        The questions, the text and design of the site, and the software behind it belong to us and
        are protected by copyright and other laws. Some of the photographs and scans shown in
        questions come from other sources. They are in the public domain or are used under a licence
        from their authors, and the <Link href="/credits">image credits</Link> page lists them. These
        terms give you permission to use firstpass as described above and nothing more.
      </p>
    ),
  },
  {
    id: 'your-information',
    title: 'Your information',
    body: (
      <>
        <p>
          The <Link href="/privacy">privacy policy</Link> says what we collect and how we use it.
        </p>
        <p>
          If you send us a correction, a suggestion or other feedback, we may use it to improve
          firstpass without owing you anything for it.
        </p>
      </>
    ),
  },
  {
    id: 'paid-plans',
    title: 'Paid plans',
    body: (
      <>
        <p>
          {paidTermsIntroduction(offersLive, servicing)}
        </p>
        {renewing ? <RenewingTerms /> : <>
        {onePayment && <>
          <h3>One payment</h3>
          <p>
            Full access is one payment of US${LEGAL.payments.onePaymentUsd}, including tax. You have full
            access for {LEGAL.payments.onePaymentDays} days from that payment. Nothing renews and no further
            payment is taken.
          </p>
          <p>
            {onePaymentCurrencyDisclosure()}
          </p>
          <p>
            If that payment is refunded in full, or disputed with your bank or card issuer, the full access
            it bought ends.
          </p>
          <p>
            After that access ends you may choose to buy again. No new purchase starts automatically.
            When you have no remaining paid or complimentary access, your account returns to the free plan.
          </p>
          <h3>Monthly payments</h3>
          <p>
            Full access was sold by monthly payments before one payment was offered. A purchase started
            that way keeps these terms.
          </p>
        </>}
        <p>
          Full access is US${LEGAL.payments.priceUsd} a month, including tax. The {PAYMENT_ORDINAL} payment is the
          last in that purchase. After it you have full access for {LEGAL.payments.paidUpDays} days from that payment,
          with no further automatic payments. The plan renews each month until then, charged to your payment method.
        </p>
        <p>
          The maximum FirstPass price for a complete purchase is US${LEGAL.payments.priceUsd * LEGAL.payments.paymentsToCap}.
          {' '}{currencyDisclosure()}
        </p>
        <p>
          Stop any time with the Stop future payments button on your dashboard. You keep all access you have
          already paid for and any complimentary access. An unfinished purchase keeps its payment count
          if you choose to resume it later.
        </p>
        {onePayment ? (
          <p>
            After the access from a completed monthly purchase ends you may choose to buy again, by one
            payment as described above. No new purchase starts automatically. When you have no remaining
            paid or complimentary access, your account returns to the free plan.
          </p>
        ) : (
          <p>
            Only after the access from a completed purchase ends may you choose to buy again on the same terms,
            starting a new purchase with its own payment count. No new purchase starts automatically.
            When you have no remaining paid or complimentary access, your account returns to the free plan.
          </p>
        )}
        {onePayment && <h3>Every purchase</h3>}
        {onePayment ? (
          <p>
            We refund any payment in full if you ask within {LEGAL.payments.refundDays} days of it, by
            writing to <ContactEmail />. A refunded monthly payment no longer counts toward the last one. You can also contact{' '}
            <a href="https://support.link.com/topics/sold-through-link">Link support</a> about a payment or refund.{' '}
            {LEGAL.payments.processor} may issue a refund under its own payment terms.
          </p>
        ) : (
          <p>
            We refund any payment in full if you ask within {LEGAL.payments.refundDays} days of it, by
            writing to <ContactEmail />. A refunded payment no longer counts toward the last one. You can also contact{' '}
            <a href="https://support.link.com/topics/sold-through-link">Link support</a> about a payment or refund.{' '}
            {LEGAL.payments.processor} may issue a refund under its own payment terms.
          </p>
        )}
        <p>
          Paid access is sold through Link using {LEGAL.payments.processor} Managed Payments.{' '}
          {LEGAL.payments.processor} is the merchant of record and handles payment-related support;
          we provide firstpass and answer questions about your practice and access.
        </p>
        {onePayment ? (
          <p>
            This is not a promise that you will pass. If you have paid for full access in full, by the
            one payment or by every monthly payment, sit Step 1 and do not pass, write to{' '}
            <ContactEmail /> and you get a further year of full access at no charge.
          </p>
        ) : (
          <p>
            This is not a promise that you will pass. If you have made every payment, sit Step 1 and
            do not pass, write to <ContactEmail /> and you get a further year of full access at no
            charge.
          </p>
        )}
        <p>
          A report for an exam day you have sat stays yours, and you can read it whether or not you
          are paying.
        </p>
        </>}
      </>
    ),
  },
  {
    id: 'annual-referrals',
    title: 'Annual referral rewards',
    body: <>
      <p>During the US annual referral pilot, any FirstPass account holder who can receive a US PayPal or Venmo payout, including a free or founding member, can <Link href="/refer">get a personal referral link</Link>. Tell the person you invite that you can earn a reward.</p>
      <p>The first ten eligible referred buyers across FirstPass are determined by the time of their successful payment. Each must be a different customer whose first paid FirstPass purchase is the US${LEGAL.payments.annualUsd} annual plan and who uses the invitation before paying. One buyer can use one referral. Opening a link or saving it does not reserve a place. Self-referrals, duplicate accounts, monthly plans, renewals, refunded payments and disputed payments do not qualify.</p>
      <p>The buyer pays US${LEGAL.payments.annualUsd} at checkout. We pay US$10 back to the buyer and US$20 to the referrer separately. The annual plan renews at its agreed price until cancelled. The regular first-payment refund and cancellation terms apply.</p>
      <p>We send payout instructions privately to each participant’s FirstPass account email. Payments are handled manually through US PayPal or Venmo on the first Friday after the {LEGAL.payments.refundDays}-day refund period, using Pacific time. To collect, you need to be able to receive US dollars through one of those services. Contact <ContactEmail /> with payout questions.</p>
    </>,
  },
  {
    id: 'changes-to-the-service',
    title: 'Changes to the service',
    body: (
      <p>
        We may add, change or remove questions and features, and we may suspend or stop the service.
        We try to keep your practice record intact, but we do not promise that it will always be
        available, so do not treat firstpass as the only record of your studying.
      </p>
    ),
  },
  {
    id: 'ending',
    title: 'Closing an account',
    body: (
      <p>
        You can stop using firstpass at any time, and you can delete your account from your dashboard.
        If you can no longer sign in, write to <ContactEmail /> and we will delete it for you. We may
        suspend or close an account that breaks these terms.
      </p>
    ),
  },
  {
    id: 'no-warranty',
    title: 'No warranty',
    body: (
      <p className="font-semibold">
        firstpass is provided as it is and as it is available. To the fullest extent the law allows, we
        make no warranties of any kind, express or implied, including that the service will be
        uninterrupted, that it will be free of errors, or that its content is accurate, complete or
        fit for any particular purpose.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Limit of liability',
    body: (
      <>
        <p className="font-semibold">
          To the fullest extent the law allows, we are not liable for any indirect, incidental,
          special or consequential loss arising from your use of the service. That includes an exam
          result, exam fees, lost time, lost opportunities and lost data. Our total liability for any
          claim relating to firstpass is limited to US ${LEGAL.liabilityCapUsd}.
        </p>
        <p>
          Some places do not allow some of these limits. Nothing in these terms limits liability that
          the law does not allow to be limited.
        </p>
      </>
    ),
  },
  {
    id: 'governing-law',
    title: 'Governing law',
    body: (
      <p>
        These terms are governed by the laws of the State of {LEGAL.governingLaw}, without regard to
        its rules on conflicts of law. Any dispute about them or about firstpass will be heard in the
        state or federal courts located in {LEGAL.venue}, and you and we agree to those courts.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        When these terms change, the date at the top changes with them. If a change is significant, we
        will say so on the site or by email before it takes effect. If you keep using firstpass after
        a change takes effect, you accept the new terms.
      </p>
    ),
  },
  {
    id: 'general',
    title: 'General',
    body: (
      <p>
        These terms and the privacy policy are the whole agreement between you and us about
        firstpass. If a court finds part of these terms unenforceable, the rest still applies. If we
        do not enforce a term at some point, we have not given up the right to enforce it later.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: <p>Questions about these terms: <ContactEmail />.</p>,
  },
];
}

// The paid-plans terms while a renewing plan is what a new buyer is offered.
// What is charged, how often, how to cancel and what is refunded are each
// their own paragraph, in that order, because those are what a buyer agrees
// to on /full-access (RENEWING_TERMS_VERSION in lib/billing/terms.ts).
// The further year after a failed sitting belongs to the two earlier
// purchases only, and is stated under them.
function RenewingTerms() {
  const { monthlyUsd, annualUsd, previousAnnualUsd, refundDays, processor } = LEGAL.payments;
  return (
    <>
      <h3>Monthly and annual plans</h3>
      <p>
        For a new plan, full access is US${monthlyUsd} a month or US${annualUsd} a year, including tax. You choose the
        plan when you buy.
      </p>
      <p>
        Your plan renews automatically. The first payment is taken when you buy. Your payment method
        is charged the price you agreed to each month or year until you cancel. If you subscribed
        at US${previousAnnualUsd} a year, your annual renewal stays at US${previousAnnualUsd} until you cancel.
      </p>
      <p>
        {onePaymentCurrencyDisclosure()}
      </p>
      <p>
        Cancel any time with the Cancel renewal button on your dashboard. Cancelling stops every
        future charge. You keep full access to the end of the month or year you have already paid
        for. If you cannot sign in, write to <ContactEmail /> and we will cancel it for you.
      </p>
      <p>
        If a renewal payment does not go through, the plan does not renew, and full access ends with
        the time you have paid for. {processor} may try the payment again. Full access continues once
        a renewal is paid.
      </p>
      <p>
        We refund your first payment in full if you ask within {refundDays} days of it, by writing
        to <ContactEmail />. The refund applies to the first payment only. A renewal payment is not
        refunded unless the law requires it.
      </p>
      <p>
        If a payment is refunded in full, or disputed with your bank or card issuer, the full access
        it bought ends and the plan is cancelled.
      </p>
      <p>
        When a plan ends and you have no remaining paid or complimentary access, your account returns
        to the free plan. No new plan starts automatically.
      </p>
      <h3>Earlier purchases</h3>
      <p>
        Before monthly and annual plans were offered, full access was sold in two other ways. A
        purchase made in either way keeps the terms under its heading below.
      </p>
      <h3>Earlier purchase: one payment</h3>
      <p>
        Full access was sold as one payment of US${LEGAL.payments.onePaymentUsd}, including tax, for{' '}
        {LEGAL.payments.onePaymentDays} days of full access from that payment. Nothing renews and no
        further payment is taken.
      </p>
      <p>
        If that payment is refunded in full, or disputed with your bank or card issuer, the full
        access it bought ends.
      </p>
      <h3>Earlier purchase: monthly payments with a last payment</h3>
      <p>
        Full access was sold at US${LEGAL.payments.priceUsd} a month, including tax, with the{' '}
        {PAYMENT_ORDINAL} payment the last in that purchase. After it you have full access for{' '}
        {LEGAL.payments.paidUpDays} days from that payment, with no further automatic payments.
      </p>
      <p>
        The maximum FirstPass price for a complete purchase of this kind is US${LEGAL.payments.priceUsd * LEGAL.payments.paymentsToCap}.
        {' '}{currencyDisclosure()}
      </p>
      <p>
        Stop any time with the Stop future payments button on your dashboard. You keep all access you
        have already paid for and any complimentary access. An unfinished purchase keeps its payment
        count if you choose to resume it later.
      </p>
      <h3>Both earlier purchases</h3>
      <p>
        We refund any payment of an earlier purchase in full if you ask within {refundDays} days of
        it, by writing to <ContactEmail />. A refunded monthly payment no longer counts toward the
        last one.
      </p>
      <p>
        After the access from an earlier purchase ends you may choose a monthly or annual plan, as
        described above. No new purchase starts automatically.
      </p>
      <p>
        This is not a promise that you will pass. If you paid for an earlier purchase in full, by the
        one payment or by every monthly payment, sit Step 1 and do not pass, write to{' '}
        <ContactEmail /> and you get a further year of full access at no charge. This applies to
        those two earlier purchases only.
      </p>
      <h3>Every purchase</h3>
      <p>
        Paid access is sold through Link using {processor} Managed Payments.{' '}
        {processor} is the merchant of record and handles payment-related support;
        we provide firstpass and answer questions about your practice and access. You can contact{' '}
        <a href="https://support.link.com/topics/sold-through-link">Link support</a> about a payment
        or refund. {processor} may issue a refund under its own payment terms.
      </p>
      <p>
        A report for an exam day you have sat stays yours, and you can read it whether or not you
        are paying.
      </p>
    </>
  );
}

export default function Terms() {
  const offersLive = billingOffersLive();
  const servicing = serviceConfigured();
  // The one-payment terms are shown where paid plans are on sale or being
  // serviced. Before any paid plan the section stays as it was.
  const offer = offersLive || servicing ? shownOffer() : 'capped';
  const onePayment = offer === 'one_payment';
  return (
    <LegalPage
      title="Terms of use"
      intro={
        <>
          <p>
            These are the rules for using firstpass. By creating an account or using the site, you agree
            to them. If you do not agree, please do not use firstpass.
          </p>
          <p>
            firstpass is operated by <Operator />. &ldquo;We&rdquo; and &ldquo;us&rdquo; in these terms
            mean the operator, and these terms are an agreement between you and the operator.
          </p>
        </>
      }
      sections={sections(offersLive, servicing, onePayment, offer === 'renewing')}
    />
  );
}
