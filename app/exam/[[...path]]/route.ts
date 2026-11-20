import { readExamShellFile } from '@/lib/exam-shell';
import { NextResponse } from 'next/server';
import { resolveAsset } from '@/lib/exam-assets';
import { launchQuery } from '@/lib/exam/launch-link';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path } = await params;

  // index.html loads its CSS and JS by RELATIVE path. Served at the bare
  // /exam, the browser resolves those against the site root (/css/..., /js/...)
  // where nothing is served, and the page comes up blank. Send the bare path to
  // /exam/index.html so the relative URLs land under /exam/.
  //
  // The Location is a bare path on purpose. `request.url` carries the host the
  // server believes it is bound to (localhost), not the one the client used
  // (127.0.0.1, or the public host behind a proxy); an absolute redirect built
  // from it crosses origins and the client drops the session cookie on the way.
  if (!path || path.length === 0) {
    //
    // What the dashboard's buttons ask of the start screen is carried over, and
    // nothing else of the address is: lib/exam/launch-link.ts.
    const query = launchQuery(new URL(request.url).searchParams);
    return new NextResponse(null, { status: 307, headers: { Location: `/exam/index.html${query}` } });
  }

  const asset = resolveAsset(path ?? []);
  if (!asset) return new NextResponse('Not found', { status: 404 });

  let body: Buffer;
  try {
    body = await readExamShellFile((path ?? []).join('/'), asset.absPath);
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }

  return new NextResponse(body as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': asset.contentType,
      // The exam app is per-user gated content. It must never be cached by a
      // shared cache, or one user's gate becomes another user's cache hit.
      'Cache-Control': 'private, no-store',
    },
  });
}
