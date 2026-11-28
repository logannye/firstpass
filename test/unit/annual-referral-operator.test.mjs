import assert from 'node:assert/strict';
import { test } from 'node:test';
import { referralCommand, runReferralCommand } from '../../tools/annual-referrals.mjs';

const key = '00000000-0000-4000-8000-000000000045';

test('the default is a private-data-free accounting list; operator actions select a single referral or transfer', () => {
  assert.deepEqual(referralCommand([]), ['list_annual_referrals', {}]);
  assert.deepEqual(referralCommand(['review', key]), ['review_annual_referral', { p_referral: key }]);
  assert.deepEqual(referralCommand(['begin', key, 'buyer']), ['begin_annual_referral_payout', { p_referral: key, p_recipient: 'buyer' }]);
  assert.deepEqual(referralCommand(['show', key]), ['annual_referral_payout_detail', { p_payout: key }]);
  assert.deepEqual(referralCommand(['record', key, 'transfer_id']), ['record_annual_referral_payout', { p_payout: key, p_reference: 'transfer_id' }]);
  assert.deepEqual(referralCommand(['decline', key, 'payout_ineligible']), ['decline_annual_referral', { p_referral: key, p_reason: 'payout_ineligible' }]);
});

test('invalid arguments and missing account settings fail before an operator request', async () => {
  for (const args of [['record', key], ['record', key, ' '], ['record', key, 'x'.repeat(161)], ['show', 'bad-id'],
    ['begin', key, 'other'], ['decline', key, 'typo'], ['list',key], ['send',key,'buyer']]) {
    assert.throws(() => referralCommand(args));
  }
  await assert.rejects(runReferralCommand([], {}), /authorized environment/);
});
