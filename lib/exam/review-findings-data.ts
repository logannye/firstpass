import type { FindingRecord } from './review-findings';

// Published only through the owner’s completed Study block. The keys and the
// comparisons are editorial decisions for one exact revision of each item.
export const reviewFindings: Record<string, FindingRecord> = {
  q969: {
    questionHash: '672e1a0ba04f18721054c52d8cdcbc1ccbcac8f49b849f2e8cc7977cd28d4a7f',
    assetHash: 'b477c4c91af32de0c266cffd2d4d897e7565a9bddc2088f937426f3d8de85ad6',
    finding: {
      target: { kind: 'figure', figureIndex: 0, region: { x: 83, y: 26, width: 3.5, height: 48 } },
      why: 'At 40 minutes, 86% of the tagged protein remains with drug and 9% with vehicle. The solid drug curve shows that protein already carrying ubiquitin persists.',
    },
    counterfactuals: {
      A: 'An attachment defect would fit if newly made protein acquired fewer ubiquitin chains with drug and already tagged protein still cleared normally.',
    },
  },
  q1071: {
    questionHash: 'f76614dec35b13a781f4bdf4a6f81a99a821d09711c56bef55eecff7ec849f10',
    finding: {
      target: { kind: 'matrix', rowLabel: 'D', columnIndex: 0 },
      why: 'The insulin cell is increased. The meal raises circulating amino acids, which stimulate insulin release even without added carbohydrate.',
    },
    findingsByChoice: {
      C: {
        target: { kind: 'matrix', rowLabel: 'D', columnIndex: 1 },
        why: 'Glucagon rises as the amino acids stimulate alpha cells. This supports hepatic glucose output while insulin promotes amino acid uptake.',
      },
    },
    counterfactuals: {
      B: 'If glucose fell during a continuing fast, insulin secretion would fall and glucagon secretion would rise.',
    },
  },
  q7002: {
    questionHash: '4ceea85862b3630b6f159d641d40a906348180351b57b6278d68af471986477d',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'tones at 600, 800, and 1000 Hz' },
      why: 'The three tones are consecutive harmonics spaced 200 Hz apart. Together they repeat every 5 ms.',
    },
    counterfactuals: {
      A: 'Tones at 600, 700, and 800 Hz would be consecutive harmonics of 100 Hz. Together they would repeat every 10 ms.',
    },
  },
  q3127: {
    questionHash: 'ffd099326c6e4d5f285dc54aa4d2afaad98e9d963d2c65a37ba8466f8ca4d397',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'the ventricular rate becomes 102/min, while repetitive sawtooth atrial deflections continue uninterrupted at 205/min' },
      why: 'The atrial rhythm continues as conduction changes from one ventricular response per atrial impulse to one per two. That exposes flutter already present before the slowing.',
    },
    counterfactuals: {
      A: 'Atrial fibrillation would fit disorganized atrial activity with an irregular ventricular response during AV conduction.',
      E: 'Sinus tachycardia would require discrete sinus P waves preceding the conducted QRS complexes.',
    },
  },
  q3470: {
    questionHash: '988bb6e6de9f6295e17714d334d68f67c08efaafc33419cb7316de4467470101',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'Measurements over the nutritive capillary loops explain only a small fraction of the additional fingertip flow.' },
      why: 'Most of the extra blood bypasses the measured exchange vessels. Its rapid arrival in the superficial veins supports opening of arteriovenous channels.',
    },
    counterfactuals: {
      A: 'Closure would fit a cooling digit with less direct delivery of warm arterial blood to the superficial venous plexus.',
    },
  },
  q3600: {
    questionHash: '3006818ce13f3019a1f52e9758a5119c57a38cc4721440ffa4455fb8c7575151',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'Atrial electrograms continue independently and no consistent PR interval is present during the faster rhythm.' },
      why: 'The ventricles accelerate while the sinus rate stays at 68/min. The narrow QRS complexes continue even when conduction from the atrium is blocked.',
    },
    counterfactuals: {
      B: 'For sinus acceleration to drive the faster rhythm, sinus P waves would speed up and consistently precede the conducted QRS complexes.',
      C: 'Flutter with variable conduction would require rapid, regular atrial activity, with only some atrial impulses reaching the ventricles.',
    },
  },
  q3828: {
    questionHash: '6ab0b12cf7749c8a8e12c76d0453dd1591b3c3dd2d318da048ea1f5ab803cb11',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'Fractional phosphate excretion remains elevated during hypophosphatemia.' },
      why: 'The kidneys are losing phosphate when they should be conserving it. This finding separates renal wasting from low dietary intake.',
    },
    counterfactuals: {
      A: 'Dietary depletion with appropriate conservation would require low phosphate intake and a low fraction of filtered phosphate lost in urine.',
      C: 'Generalized proximal tubular dysfunction would be more plausible if phosphate loss accompanied other proximal losses, such as glucosuria with normal blood glucose or aminoaciduria.',
    },
  },
  q3839: {
    questionHash: '17a2d875501c4bdc47a600653334220f1ebcc58e41fdb8bfab9fb059c9cb7096',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: '32 seconds at the slower pacing rate and 24 seconds at the faster rate' },
      why: 'The same 4,800 mL crosses the valve each minute. Dividing by 32 and then by 24 seconds of filling gives 150 and 200 mL/s.',
    },
    counterfactuals: {
      D: 'For flow to stay at 150 mL/s during 24 seconds of filling, output at the faster rate would have to fall to 3.6 L/min.',
    },
  },
  q4404: {
    questionHash: '286e8bf6df63d7cc08a32487dde8578a56721be8a9da972d54d1fee1ebec22fb',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'Over the first 10 seconds' },
      why: 'With venous drainage blocked, the early volume gain measures arterial inflow. Multiplying each ten-second gain by six gives 3.0 and 5.1 mL/min per 100 mL.',
    },
    counterfactuals: {
      B: 'The stated 0.50 and 0.85 would already be per-minute rates if those gains had accumulated over 60 seconds at constant inflow.',
    },
  },
  q5106: {
    questionHash: 'd4422d820dd36f37d547a885ebf52cd62155b37b04d328b3a74f4f22eacbdb92',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'while local endothelial responses to histamine remain intact' },
      why: 'The endothelium can still produce a local wheal. Blocking sensory conduction interrupts the axon reflex that spreads the surrounding flare.',
    },
    counterfactuals: {
      A: 'Both responses would shrink if the intervention also blocked histamine-induced vascular leakage at the injection site.',
    },
  },
  q5131: {
    questionHash: '9e608112d9910647f2157a2d673d5327f4b99733029d66ec17cd9414e056f77e',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'a new high-velocity jet through a narrowed ductus arteriosus' },
      why: 'The narrowed ductus restricts an outlet for the fetal right ventricle. Right ventricular pressure can rise enough to produce tricuspid regurgitation.',
    },
    counterfactuals: {
      A: 'Relief of a previous ductal constriction would reduce the right ventricular pressure load and could lessen tricuspid regurgitation.',
      D: 'Loss of umbilical venous return would fit an interruption of placental flow, such as cord clamping after birth.',
    },
  },
  q5855: {
    questionHash: 'd7e7038c51922bc1bbac5116ac722f78869c5a1e15fb1ed677c95d113d97f564',
    finding: {
      target: {
        kind: 'table', partIndex: 1, caption: 'Oxygen saturation (%)',
        columns: ['Branch open', 'Branch occluded'],
        rows: [
          { label: 'Coronary sinus', values: ['89', '38'] },
          { label: 'Right atrium', values: ['77', '70'] },
        ],
      },
      why: 'Occluding the branch lowers oxygen saturation from 89% to 38% in the coronary sinus and from 77% to 70% in the right atrium. The larger fall in the coronary sinus places the entry there, before blood mixes in the right atrium.',
    },
    counterfactuals: {
      D: 'If the branch emptied directly into the right atrium, the atrial saturation would fall with occlusion while the upstream coronary sinus saturation would stay near its initial value.',
    },
  },
  q6142: {
    questionHash: '3cc0eaf1cf3880ba1476a2f7b194da235c6cb5c2c8a2000b2fb70557ee9fda78',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'extensive calcification involving the bodies and tips of both leaflets, with very little excursion' },
      why: 'The opening snap requires mobile leaflets to move and then tense abruptly. Their restricted movement explains why the sound disappears despite a similar diastolic gradient.',
    },
    counterfactuals: {
      C: 'A return to a normal valve area would require wider opening on imaging. At comparable flow, the diastolic pressure gradient would also be expected to fall.',
    },
  },
  q7217: {
    questionHash: 'd78d30ca00929c2f7c917fb2cba1954cdc21b4061303b68061dd10a54290e479',
    finding: {
      target: { kind: 'phrase', partIndex: 0, quote: 'Aortic leaflets open fully, and the valve area is unchanged from before pregnancy.' },
      why: 'Higher forward flow through the same open orifice accounts for the higher velocity and the new ejection murmur.',
    },
    counterfactuals: {
      B: 'Dynamic outflow obstruction would require systolic narrowing in the ventricular outflow tract with flow acceleration at that site.',
      C: 'Fixed aortic stenosis would be supported by a reduced valve area with restricted leaflet opening.',
    },
  },
  q1099: {
    questionHash: 'c44a02fd7558de5c2f32da63485e6631f4f28528859d75872bcd0fff7e3b8a99',
    finding: {
      target: { kind: 'matrix', rowLabel: 'A', columnIndex: 0 },
      why: 'Adding 4 mL raises pressure by 40 mm Hg in Y and 20 mm Hg in X. For the same added volume, twice the pressure rise gives Y half the compliance.',
    },
    findingsByChoice: {
      B: {
        target: { kind: 'matrix', rowLabel: 'A', columnIndex: 1 },
        why: 'On the linear traces, a 2-mL pulse raises pressure by 20 mm Hg in Y and 10 mm Hg in X. The less compliant segment has the larger pressure rise.',
      },
    },
    counterfactuals: {
      D: 'Adding 4 mL would need to raise pressure by only 10 mm Hg in Y while raising it by 20 mm Hg in X. That would give Y twice the compliance and a smaller rise during the pulse.',
    },
  },
  q1620: {
    questionHash: '26aedefe131ad09a308deed2d53c2b12edc6098aecf51a8cda68b2cdba28908b',
    assetHash: 'a17acca60a86ca07cee1b03f94144a7e6d86018d5aa8e99b96751129a3a54f31',
    finding: {
      target: { kind: 'figure', figureIndex: 0, region: { x: 57, y: 27, width: 7, height: 10 } },
      why: 'After the systolic peak, the dashed ventricular trace falls below the solid aortic trace. The notch marks aortic valve closure at the end of ejection.',
    },
    counterfactuals: {
      B: 'The marker would need to be in early systole, where rising ventricular pressure first exceeds aortic pressure and ejection begins.',
      E: 'Mitral opening would occur later in relaxation, when ventricular pressure falls below left atrial pressure. A left atrial trace would establish that crossing.',
    },
  },
  q1901: {
    questionHash: 'd5d95a10385ced0a22e6fb198575acf4e7325130e3ef47442d57e2ea2b185d5d',
    finding: {
      target: { kind: 'matrix', rowLabel: 'A', columnIndex: 0 },
      why: 'Interstitial water increases while the albumin pool does not. Dilution lowers the tissue albumin concentration and its oncotic pressure.',
    },
    findingsByChoice: {
      B: {
        target: { kind: 'matrix', rowLabel: 'A', columnIndex: 1 },
        why: 'With other forces fixed, lower interstitial oncotic pressure weakens the pull of water into the tissue. It limits additional outward filtration.',
      },
    },
    counterfactuals: {
      D: 'Interstitial albumin would have to accumulate faster than water, raising its concentration and favoring outward filtration.',
      E: 'Albumin mass and water volume would have to increase in the same proportion to keep the tissue albumin concentration and its oncotic effect unchanged.',
    },
  },
  q1940: {
    questionHash: '60727567eb57502b853b6d0438faaa9233ae92829fb5da704c76ae13a2d48768',
    assetHash: '12e4e9c43579fcc82f29dcdccbc7ff2aec3faba18c63a223d81d47d698046fdc',
    finding: {
      target: { kind: 'figure', figureIndex: 0, region: { x: 84, y: 56, width: 6, height: 17 } },
      why: 'Immediately before the next ejection, the solid assisted trace is at 60 mm Hg and the dashed unassisted trace is at 75 mm Hg. Assistance lowers pressure by 15 mm Hg.',
    },
    counterfactuals: {
      B: 'With the unassisted pressure still at 75 mm Hg, the assisted trace would need to end at 45 mm Hg for a decrease of 30 mm Hg.',
      C: 'With the unassisted pressure still at 75 mm Hg, the assisted trace would need to end at 90 mm Hg for an increase of 15 mm Hg.',
    },
  },
};
