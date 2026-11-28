import { join, normalize, extname } from 'node:path';

const ROOT = process.cwd();

// Data files are deliberately an allowlist, not a directory-wide permission.
// `data/questions.js` is a source/seed fixture containing answer keys; the
// browser receives answer-free items from /api/block and must never be able to
// fetch that fixture (or a renamed copy of it) as an exam asset.
const PUBLIC_DATA_ASSETS = new Set([
  'data/labvalues.js',
  'data/step1-spec.js',
]);

const MEDIA_DIRS = new Set(['img', 'media']);
const MEDIA_EXTENSIONS = new Set([
  '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif',
  '.mp3', '.m4a', '.aac', '.wav', '.ogg', '.oga',
  '.mp4', '.m4v', '.webm', '.ogv', '.mov',
]);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
};

type Asset = { absPath: string; contentType: string };

export function resolveAsset(segments: string[]): Asset | null {
  const parts = segments.filter((s) => s.length > 0);

  const rel = parts.length === 0 || parts[0] === 'index.html'
    ? 'index.html'
    : parts.join('/');

  // Refuse traversal before touching the filesystem.
  const normalized = normalize(rel);
  if (normalized.startsWith('..') || normalized.includes('../')) return null;

  const extension = extname(normalized).toLowerCase();

  if (normalized !== 'index.html') {
    const top = normalized.split('/')[0].toLowerCase();
    const lower = normalized.toLowerCase();

    if (top === 'css') {
      if (extension !== '.css') return null;
    } else if (top === 'js') {
      if (extension !== '.js') return null;
    } else if (top === 'data') {
      if (!PUBLIC_DATA_ASSETS.has(lower)) return null;
    } else if (MEDIA_DIRS.has(top)) {
      if (!MEDIA_EXTENSIONS.has(extension)) return null;
    } else {
      return null;
    }
  }

  const contentType = MIME[extension];
  if (!contentType) return null;

  // turbopackIgnore opts OUT of whole-project tracing. Without it Turbopack
  // sees a dynamic path and traces EVERYTHING into the deployed function —
  // including reference/, the captured NBME material that NOTICE says is never
  // served. It would still be unreachable (the allowlist above refuses it) but
  // it would be uploaded on every deploy. next.config.ts already lists exactly
  // what this route needs via outputFileTracingIncludes.
  return { absPath: join(/* turbopackIgnore: true */ ROOT, normalized), contentType };
}
