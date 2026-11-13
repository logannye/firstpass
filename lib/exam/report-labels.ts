// The names the exam-day report prints for systems, physician tasks and
// disciplines, and the order it lists them in: the order of the USMLE's
// published content outline, as recorded in reference/step1-specifications.json.
//
// data/step1-spec.js carries the same names for systems and tasks, for the
// exam screen and the database. It has no disciplines, so everything is read
// here from the one file that has all three, and
// test/unit/report-words.test.mjs holds the two files together.
import spec from '../../reference/step1-specifications.json' with { type: 'json' };
import type { Order } from './report-core';

// Each table also carries notes about itself, under keys that start with "_".
function named(table: object): [string, string][] {
  return Object.entries(table)
    .filter(([key]) => !key.startsWith('_'))
    .map(([key, value]) => [key, (value as { label: string }).label]);
}

const systems = named(spec.systems);
const competencies = named(spec.competencies);
const disciplines = named(spec.disciplines);

export const LABELS: {
  systems: Record<string, string>;
  competencies: Record<string, string>;
  disciplines: Record<string, string>;
} = {
  systems: Object.fromEntries(systems),
  competencies: Object.fromEntries(competencies),
  disciplines: Object.fromEntries(disciplines),
};

export const ORDER: Order = {
  systems: systems.map(([key]) => key),
  competencies: competencies.map(([key]) => key),
  disciplines: disciplines.map(([key]) => key),
};
