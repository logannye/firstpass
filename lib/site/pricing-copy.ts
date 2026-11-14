import { LEGAL } from './legal.ts';

export function signupLead(live: boolean): string {
  return live ? 'Free to start. No card needed.' : 'Free. No card needed.';
}

export function priceSentence(): string {
  const ordinal = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][LEGAL.payments.paymentsToCap - 1];
  if (!ordinal) throw new Error('The payment cap needs a written ordinal.');
  return `$${LEGAL.payments.priceUsd} a month. The ${ordinal} payment is the last.`;
}

export function accessSentence(): string {
  return 'After it you have full access for two years from that payment, with no further automatic payments.';
}

export function searchDescription(live: boolean): string {
  return live
    ? 'Rehearse USMLE Step 1 exactly as on test day: the same screen, tools, clock and eight-hour schedule. Practice until it feels familiar. Free to start.'
    : 'Rehearse USMLE Step 1 exactly as you will take it: the same screen, tools, clock and eight-hour schedule. Practice until test day is just another block. Free.';
}
