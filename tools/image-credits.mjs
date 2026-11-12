// Turns docs/image-sources.json (the full record of where every photograph,
// radiograph, scan and micrograph in img/ came from) into the credits that the
// public /credits page shows, lib/site/image-credits.json.
//
// The two files differ on purpose. The record is keyed by file, and a file is
// named for its item, so the record says which item shows which picture; a
// picture's title is very often the answer to its item. The public credits
// therefore carry no file name and no item number, and list the works in an
// order that has nothing to do with the order of the items.
//
// What each kind of source is owed:
//   CDC and other United States Government works are in the public domain.
//     CDC asks that it and the photographer be credited and that the Public
//     Health Image Library be named as the free source. We name the people and
//     the agencies; we do not list titles, which nothing requires.
//   CC0 works need no credit. We name their authors anyway.
//   CC BY works must be credited one by one: title, author, source, licence,
//     and whether the work was changed. These are the only titles published.
//
// test/unit/figures.test.mjs holds the committed JSON to this projection.
//
// Run:  node tools/image-credits.mjs           (prints the public credits)
//       node tools/image-credits.mjs --write   (writes lib/site/image-credits.json)

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const SOURCES = path.join(root, "docs/image-sources.json");
export const CREDITS = path.join(root, "lib/site/image-credits.json");

// The only terms an image may come in under. A licence with a NonCommercial,
// NoDerivatives or ShareAlike term is not on this list and cannot be added to
// it without changing what the site is allowed to do with its own questions.
export const LICENCES = {
  "Public domain (work of the United States Government)": { url: null, groups: ["cdc", "us-government"] },
  "CC0 1.0": { url: "https://creativecommons.org/publicdomain/zero/1.0/", groups: ["cc0"] },
  "CC BY 2.0": { url: "https://creativecommons.org/licenses/by/2.0/", groups: ["cc-by"] },
  "CC BY 4.0": { url: "https://creativecommons.org/licenses/by/4.0/", groups: ["cc-by"] },
};

const byName = (a, b) => a.localeCompare(b, "en", { sensitivity: "base" });
const names = (list) => [...new Set(list)].sort(byName);

export function loadSources(file = SOURCES) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function credits(sources) {
  const of = (group) => sources.images.filter((i) => i.group === group);
  return {
    total: sources.images.length,
    cdc: {
      count: of("cdc").length,
      library: "https://phil.cdc.gov/",
      contributors: names(of("cdc").map((i) => i.author.replace(/^CDC\//, ""))),
    },
    usGovernment: { count: of("us-government").length, agencies: names(of("us-government").map((i) => i.author)) },
    cc0: { count: of("cc0").length, licenceUrl: LICENCES["CC0 1.0"].url, authors: names(of("cc0").map((i) => i.author)) },
    ccBy: of("cc-by")
      .map((i) => ({
        title: i.creditTitle,
        author: i.author,
        sourceUrl: i.originUrl,
        licence: i.licence,
        licenceUrl: i.licenceUrl,
        changes: i.changes,
      }))
      .sort((a, b) => byName(a.author, b.author) || byName(a.title, b.title)),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = JSON.stringify(credits(loadSources()), null, 2) + "\n";
  if (process.argv.includes("--write")) {
    writeFileSync(CREDITS, out);
    console.log(`wrote ${path.relative(root, CREDITS)}`);
  } else {
    process.stdout.write(out);
  }
}
