// The site's two buttons, as class names. They live apart from the header and
// footer (./SiteChrome.tsx) because files that run in the browser use them
// too, and SiteChrome reads the session, which is server code: importing it
// from a 'use client' file would pull the cookie reader into the browser's
// bundle and stop the build. test/unit/viewer.test.mjs walks the imports.
export const buttonPrimary =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md bg-chrome px-5 py-3 text-base font-semibold text-white ' +
  'transition-colors hover:bg-chrome-deep disabled:cursor-not-allowed disabled:opacity-60';
export const buttonQuiet =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md px-4 py-3 text-base font-semibold text-chrome ' +
  'underline-offset-4 hover:underline';
