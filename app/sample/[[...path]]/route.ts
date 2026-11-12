import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { resolveSampleAsset } from '@/lib/exam-assets';

// The public sample block: the exam shell with five questions of its own,
// open to anyone. It is the one place the shell is served without a session.
//
// What that does and does not open up is decided in lib/exam-assets.ts
// (resolveSampleAsset): the shell's code and styles, the two answer-free data
// files and the sample's own questions. No bank question, no exhibit and no
// API route is reachable from here; the sample grades itself in the browser
// (js/sample-api.js) and never calls the server.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path } = await params;

  // Same reason as /exam: the page loads its CSS and JS by relative path, so
  // it has to be served from /sample/index.html and not from the bare /sample.
  if (!path || path.length === 0) {
    return new NextResponse(null, { status: 307, headers: { Location: '/sample/index.html' } });
  }

  const asset = resolveSampleAsset(path);
  if (!asset) return new NextResponse('Not found', { status: 404 });

  let body: Buffer;
  try {
    body = await readFile(asset.absPath);
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }

  return new NextResponse(body as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': asset.contentType,
      // Public, but always revalidated: the page and its twenty-odd scripts
      // have to come from the same deploy, and a cached copy of one of them
      // beside a fresh copy of another is a broken exam screen.
      'Cache-Control': 'no-cache',
    },
  });
}
