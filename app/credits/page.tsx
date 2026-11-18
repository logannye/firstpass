import type { Metadata } from 'next';
import { ContactEmail, LegalPage, type LegalSection } from '@/components/site/Legal';
import credits from '@/lib/site/image-credits.json';

export const metadata: Metadata = {
  title: 'Image credits',
  alternates: { canonical: '/credits' },
  description: 'Where the photographs, radiographs, scans and micrographs shown in firstpass questions come from.',
};

// Everything on this page comes from lib/site/image-credits.json, which
// tools/image-credits.mjs writes from the full record in docs/image-sources.json
// and test/unit/figures.test.mjs holds to it. The page says who made the
// images and on what terms they are used. It never says which question shows
// which image: an image's title is very often the answer to its question. It
// gives no counts either; how many images there are changes with the bank.

const sections: LegalSection[] = [
  {
    id: 'cdc',
    title: 'Centers for Disease Control and Prevention',
    body: (
      <>
        <p>
          Some of these images come from the Public Health Image Library of the Centers for Disease
          Control and Prevention (CDC). They are in the public domain, and anyone can get them free of
          charge at <a href={credits.cdc.library}>phil.cdc.gov</a>.
        </p>
        <p>Credit goes to CDC and to the people who provided the images:</p>
        <ul>
          {credits.cdc.contributors.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </>
    ),
  },
  {
    id: 'us-government',
    title: 'Other United States Government sources',
    body: (
      <>
        <p>
          Other bodies of the United States Government made some of the images. They are in the public
          domain.
        </p>
        <ul>
          {credits.usGovernment.agencies.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </>
    ),
  },
  {
    id: 'public-domain-dedication',
    title: 'Given to the public domain',
    body: (
      <>
        <p>
          The authors of some images gave up their rights in them under the{' '}
          <a href={credits.cc0.licenceUrl}>CC0 1.0 public domain dedication</a> and published them on
          Wikimedia Commons. CC0 asks for no credit. We give it anyway, with thanks:
        </p>
        <ul>
          {credits.cc0.authors.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </>
    ),
  },
  {
    id: 'authors-public-domain',
    title: 'Public-domain releases by individual authors',
    body: (
      <>
        <p>These contributors released their images into the public domain.</p>
        <ul>
          {credits.publicDomainAuthors.authors.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </>
    ),
  },
  {
    id: 'attribution',
    title: 'Used under a Creative Commons Attribution licence',
    body: (
      <>
        <p>
          We use the images below under a Creative Commons Attribution licence. Each one is listed with
          its author, its licence and what we changed.
        </p>
        <ul>
          {credits.ccBy.map((work) => (
            <li key={work.sourceUrl}>
              <a href={work.sourceUrl}>{work.title}</a>, by {work.author}. Licence:{' '}
              <a href={work.licenceUrl}>{work.licence}</a>. {work.changes}
            </li>
          ))}
        </ul>
      </>
    ),
  },
  {
    id: 'drawings',
    title: 'Diagrams and graphs',
    body: (
      <p>
        The diagrams, graphs and other drawings in firstpass questions were made for firstpass.
      </p>
    ),
  },
  {
    id: 'no-endorsement',
    title: 'No endorsement',
    body: (
      <p>
        Nobody named on this page is connected with firstpass or endorses it. The authors offer their
        images as they are and give no warranty for them.
      </p>
    ),
  },
  {
    id: 'corrections',
    title: 'Corrections',
    body: (
      <p>
        If we have credited an image wrongly, or you think one should not be here, write to{' '}
        <ContactEmail /> and we will put it right.
      </p>
    ),
  },
];

export default function Credits() {
  return (
    <LegalPage
      title="Image credits"
      dated={false}
      intro={
        <p>
          Some firstpass questions show a photograph, a radiograph, a scan or a picture taken through a
          microscope. Every one comes from a source that allows reuse, and this page credits those
          sources. It does not say which question shows which image,
          because the title of an image often gives away the answer.
        </p>
      }
      sections={sections}
    />
  );
}
