import { join, normalize, extname } from 'node:path';

const ROOT = process.cwd();
const ALLOWED_DIRS = ['css', 'js', 'data'];

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

export function resolveAsset(
  segments: string[]
): { absPath: string; contentType: string } | null {
  const parts = segments.filter((s) => s.length > 0);

  const rel = parts.length === 0 || parts[0] === 'index.html'
    ? 'index.html'
    : parts.join('/');

  // Refuse traversal before touching the filesystem.
  const normalized = normalize(rel);
  if (normalized.startsWith('..') || normalized.includes('../')) return null;

  if (normalized !== 'index.html') {
    const top = normalized.split('/')[0];
    if (!ALLOWED_DIRS.includes(top)) return null;
  }

  const contentType = MIME[extname(normalized)];
  if (!contentType) return null;

  return { absPath: join(ROOT, normalized), contentType };
}
