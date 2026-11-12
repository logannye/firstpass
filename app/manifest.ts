import type { MetadataRoute } from 'next';
import { POSITIONING } from '@/lib/site/positioning';

// What a phone or a browser shows when the site is pinned or installed. The
// two pictures are rendered from app/icon.svg by tools/icons.mjs.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'firstpass',
    short_name: 'firstpass',
    description: POSITIONING.tagline,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#004976',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
