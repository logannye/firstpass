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
//   Public-domain U.S. government works are credited to the source named on
//     the individual image record.
//     CDC asks that it and the photographer be credited and that the Public
//     Health Image Library be named as the free source. We name the people and
//     the agencies; we do not list titles, which nothing requires.
//   CC0 works need no credit. We name their authors anyway.
//   Previously published CC BY works must be credited individually by title,
//     author, source, licence, and changes made. Only their titles appear.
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

// Credit terms represented in the bank. Only public-domain or CC0 records can
// be added. CC BY terms describe the existing photographs identified below.
export const LICENCES = {
  "Public domain (work of the United States Government)": { url: null, groups: ["cdc", "us-government"], publicDomain: true },
  "Public domain (released by the copyright holder)": { url: null, groups: ["pd-author"], publicDomain: true },
  "CC0 1.0": { url: "https://creativecommons.org/publicdomain/zero/1.0/", groups: ["cc0"], publicDomain: true },
  "CC BY 2.0": { url: "https://creativecommons.org/licenses/by/2.0/", groups: ["cc-by"] },
  "CC BY 4.0": { url: "https://creativecommons.org/licenses/by/4.0/", groups: ["cc-by"] },
};

// These 12 CC BY exhibits were already published at ef532331. Their bytes
// retain the original licence at the original path. A replacement image
// uses the public-domain intake policy, including for these item numbers.
const publishedCcBy = new Map([
  ["c99de5c560f00b64de9a05d2811dc7251d51c0030eb8a2554e92cee672b13d36", { file: "img/q404-photomicrograph.jpg", licence: "CC BY 4.0" }],
  ["dbfba71d0b349589212417e1535870551b93da8de5a0b2d794181595b957c0ca", { file: "img/q409-photomicrograph.jpg", licence: "CC BY 2.0" }],
  ["110473e13c1768c2cc142dcfb184dc11632c4a41cfd6b7f349be4099591f848b", { file: "img/q412-ct-scan.jpg", licence: "CC BY 2.0" }],
  ["baef233b286f5a4af1011c67d138eef933f86f6a8bce4f71873ac82ececea0d9", { file: "img/q414-photomicrograph.jpg", licence: "CC BY 4.0" }],
  ["bbec40de9e36fcf67dd323614bfed4cee17c4ec30bca215dd43dc94718a886dd", { file: "img/q415-specimen.jpg", licence: "CC BY 2.0" }],
  ["42a509a1b5221a557257cb43ce2b39e1c81f4ea07986f4f988c6811fd4b8e818", { file: "img/q416-photomicrograph.jpg", licence: "CC BY 2.0" }],
  ["ae201ae357c72a5deb92a38cc3ed6fc7b921d5ec7b2c6d2f3b4191fd51dc29cf", { file: "img/q419-photomicrograph.jpg", licence: "CC BY 2.0" }],
  ["cd5925cdf324459e229f0d6f52c3e91e8433eecda5bfde96ea7c72f6a00e0109", { file: "img/q423-specimen.jpg", licence: "CC BY 2.0" }],
  ["269437d3d42b9cdc8d1b07c878d6e0637ed1e1e8299a96ed36a7a08e3a884233", { file: "img/q426-mri-scan.jpg", licence: "CC BY 2.0" }],
  ["801f85a650dd3fa7e8e1e908c775d0bd16a6d259b930e24f73eaed251cb50808", { file: "img/q432-photograph.jpg", licence: "CC BY 2.0" }],
  ["6b28eb15b1bd568a2fa4a26151209857f86ce972cc2f829d50be6f60bbb63fad", { file: "img/q438-specimen.jpg", licence: "CC BY 2.0" }],
  ["2627a62e361501636515632112c96360854cc83fc854133bc6812174d4cb41dc", { file: "img/q657-photomicrograph.jpg", licence: "CC BY 2.0" }],
]);

function checkImageLicence(image) {
  const terms = LICENCES[image.licence];
  if (!terms?.groups?.includes(image.group) || terms.url !== image.licenceUrl) {
    throw new Error(`${image.file}: unrecognized or inconsistent image licence`);
  }
  if (image.group === "pd-author") {
    const release = image.publicDomainRelease;
    const sourceRecords = [image.originUrl, image.commonsPage].filter(Boolean);
    if (!release?.basis?.trim() || !sourceRecords.includes(release.recordUrl)
        || !/^https:\/\//.test(release.recordUrl)) {
      throw new Error(`${image.file}: document the copyright holder’s worldwide release on the individual source record`);
    }
  }
  const published = publishedCcBy.get(image.sha256);
  if (published) {
    if (image.file !== published.file || image.licence !== published.licence) {
      throw new Error(`${image.file}: a published CC BY exhibit must keep its original path and licence`);
    }
  } else if (!terms.publicDomain) {
    throw new Error(`${image.file}: new and replacement photographs require documented public-domain or CC0 terms`);
  }
}

const byName = (a, b) => a.localeCompare(b, "en", { sensitivity: "base" });
const names = (list) => [...new Set(list)].sort(byName);

export function loadSources(file = SOURCES) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function credits(sources) {
  for (const image of sources.images) checkImageLicence(image);
  const of = (group) => sources.images.filter((i) => i.group === group);
  return {
    total: sources.images.length,
    cdc: {
      count: of("cdc").length,
      library: "https://phil.cdc.gov/",
      contributors: names(of("cdc").map((i) => i.author.replace(/^CDC\//, ""))),
    },
    usGovernment: { count: of("us-government").length, agencies: names(of("us-government").map((i) => i.author)) },
    publicDomainAuthors: { count: of("pd-author").length, authors: names(of("pd-author").map((i) => i.author)) },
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
