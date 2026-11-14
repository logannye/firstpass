// Execute a real route/component with explicit boundary stand-ins. This avoids
// a Next server and any production credentials while keeping its control flow.
import { readFileSync } from 'node:fs';
import { transformSync } from 'next/dist/build/swc/index.js';

export function loadTypeScript(url, dependencies) {
  const source = readFileSync(url, 'utf8');
  const { code } = transformSync(source, {
    filename: url.pathname,
    jsc: {
      target: 'es2022', parser: { syntax: 'typescript', tsx: url.pathname.endsWith('.tsx') },
      transform: { react: { runtime: 'automatic' } },
    },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} };
  const require = (name) => {
    if (!Object.hasOwn(dependencies, name)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  };
  new Function('require', 'module', 'exports', code)(require, module, module.exports);
  return module.exports;
}
