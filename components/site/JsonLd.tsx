import { jsonLdText } from '@/lib/site/structured-data';

// One block of structured data. What is in it is built by
// lib/site/structured-data.ts; this only prints it.
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />;
}
