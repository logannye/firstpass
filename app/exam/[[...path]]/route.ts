import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { resolveAsset } from '@/lib/exam-assets';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path } = await params;
  const asset = resolveAsset(path ?? []);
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
      // The exam app is per-user gated content. It must never be cached by a
      // shared cache, or one user's gate becomes another user's cache hit.
      'Cache-Control': 'private, no-store',
    },
  });
}
