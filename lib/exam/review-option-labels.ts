import type { ReviewItem } from './block-review-core';
import { questionHash } from './explanations.ts';

// Short headings for quoted responses, reviewed against every alternative in
// the item. The full option remains available verbatim beside the rationale.
export const reviewOptionHeadings: Record<string, { revision: string; labels: Record<string, string> }> = {
  q2244: {
    revision: 'fe24baa8403cbb57a03bebd0e2be1fef19e3398a3ba5723b3b2569c10d12ab2f',
    labels: {
      D: 'Discuss clinical confirmation with a new sample and what it could mean for the family',
    },
  },
  q2403: {
    revision: 'b27e247d5db4e503fc1b29e1fe26814523e5fa67acf2340cd51d854d2e0a3409',
    labels: {
      A: 'Request contrast premedication because the shrimp reaction affected breathing',
      B: 'Document both histories and explain why neither alone calls for premedication here',
    },
  },
  q2404: {
    revision: 'd3b16eb229a707d1015e1bd5ba44eeb01111e039e2c65828849dfcfdc3034153',
    labels: {
      D: 'Explain that the findings involve different genes and each partner’s negative screen reduces but cannot eliminate risk',
    },
  },
  q2922: {
    revision: 'b8bfaaa2963c617e9903d78041b25fc194d4563257cf6d8725ab917026ba4e3a',
    labels: {
      D: 'Discuss testing whether the tumor finding is also present in normal tissue and what it could mean for the family',
    },
  },
  q2923: {
    revision: 'e932526c5122fa57cd3308c0f7a653d813a2de20dda8514c9d5abd9065f9d8ee',
    labels: {
      D: 'Record consent for each research option and continue care regardless of that choice',
    },
  },
  q2963: {
    revision: 'ecee2cf0ad4ced8cce362f8bfe4f213c89699f1577f659797cefd16efc825bcc',
    labels: {
      E: 'Validate the pain, explain the diary showed no clear added statin effect, and plan next steps together',
    },
  },
  q3004: {
    revision: 'a584ab14b6ab380cec576847c3c8117c7b1693ffa9dffad98f6bb44a3d53be78',
    labels: {
      D: 'Explain the usual immediate allergy risk after a tolerated challenge and ask permission to update the pharmacy alert',
    },
  },
  q3125: {
    revision: '57d3a1f0c06c036eec3ec5f083a4fddba3f590b29652021f5228f3543fef1ca8',
    labels: {
      C: 'Ask how the patient weighs screening’s delayed potential benefit against its burdens today',
    },
  },
  q4263: {
    revision: '52a7bb74569074f111475156e8aab488ff02f326bc2e4fec2d4dd2cd12ecfc39',
    labels: {
      C: 'Explain that limited access can keep spending low despite illness, then discuss symptoms and support',
    },
  },
  q4637: {
    revision: 'c70e5b6e26a3d972f47a827995bafabc6fdd18450404143ef624c8bf6c5323e8',
    labels: {
      B: 'Acknowledge the deadline, arrange urgent assessment for possible stroke, and send restrictions today',
    },
  },
  q4702: {
    revision: '008370c75ce8c13ce1f20f9b2d2c688bb0702821bc387f2e6a8dc9a67fec1efd',
    labels: {
      E: 'Ask how the patient weighs 2 people avoiding a serious complication against 25 more undergoing an invasive procedure per 1,000 screened over 10 years',
    },
  },
  q4723: {
    revision: '8ae8c2a6f2e6c01f0e86abd8f122151b4ec8d123c64c7ccb9ba6d3a55192f026',
    labels: {
      D: 'Acknowledge self-blame, explain the FGFR3 cause, and ask what still weighs on the parent',
    },
  },
  q4966: {
    revision: '103d43aa30b67c7d101e37ea5dd62b667de5a39ef799ecde5f0681c8a544fb75',
    labels: {
      C: 'Hold the dose, verify it with the prescriber, and confirm the corrected order with the team',
    },
  },
  q5884: {
    revision: '5de71e7ae28d606a25053059a6251a7b9ade3e166c31cd7b555217f7e1a918b2',
    labels: {
      D: 'Keep the earlier note, correct the active list, and invite other concerns about the record',
    },
  },
  q7434: {
    revision: '9ca1eebcb67b6c25f5a37e91878e01fc6fe07b75bfbfb3af1c01fc9644f9319a',
    labels: {
      A: 'Ask the patient to draw tonight’s dose from a fresh vial',
      B: 'Suggest using the thawed pen tonight and sending a replacement to the next stop',
      C: 'Suggest waiting until tomorrow for a replacement and technique review',
      D: 'Ask whether delivery of the usual pen works and confirm arrival before the next dose',
      E: 'Suggest buying a fresh vial and skipping tonight’s dose until help arrives',
    },
  },
  q7645: {
    revision: '35e2d09c2563bdf9b2eb73166d2c2371ef6549cc66138e2e856ec3c2389d0af5',
    labels: {
      D: 'Acknowledge the fear and offer to review yesterday’s images and explain the findings',
    },
  },
  q7913: {
    revision: '58c027a8fe23e8be3a10efe8d260e7016a664c2d98bd7062a9d142ab0ab3e161',
    labels: {
      D: 'Document the earlier stones but say only a trial under the new plan can count',
    },
  },
};

export function reviewOptionLabels(item: ReviewItem): Record<string, string> | undefined {
  if (!item.parts || !Object.hasOwn(reviewOptionHeadings, item.id)) return undefined;
  const entry = reviewOptionHeadings[item.id];
  return entry.revision === questionHash(item) ? entry.labels : undefined;
}
