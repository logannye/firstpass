// Installs a fake S1.api into a Playwright page BEFORE any script runs.
//
// Every browser-based tier loads index.html, which calls S1.app.start() — and
// start() now asks the SERVER what block is in progress. At file:// there is no
// server, so without this stub the page throws during boot and every tier times
// out waiting for its first selector. Measured 2026-08-25: 66 tests across four
// tiers, not the 20 the plan predicted.
//
// ⚠️ What this gives up: the items are SYNTHETIC, so these tiers no longer
// verify the block's CONTENT DISTRIBUTION at all. That claim lives in
// test/unit/blockplan.test.mjs, which gates the same sampler the server runs.
// Do not add distribution assertions against stub items — they would be
// asserting the stub.
export function installApiStub(page) {
  return page.addInitScript(() => {
    const mkItems = (n) => Array.from({ length: n }, (_, i) => ({
      id: 'stub-' + String(i + 1).padStart(3, '0'),
      stem: 'A 54-year-old woman with cirrhosis has ascites and peripheral edema. '
          + 'Serum sodium concentration is 128 mEq/L, urine sodium concentration is 8 '
          + 'mEq/L, and plasma renin activity is markedly increased. Which of the '
          + 'following best explains the avid renal sodium retention in this patient?',
      options: [
        { label: 'A', text: 'Decreased effective arterial blood volume sensed by the juxtaglomerular apparatus' },
        { label: 'B', text: 'Direct hepatic stimulation of the collecting duct' },
        { label: 'C', text: 'Increased atrial natriuretic peptide secretion' },
        { label: 'D', text: 'Primary excess of adrenal aldosterone secretion' },
        { label: 'E', text: 'Reduced glomerular filtration from intrinsic tubular injury' },
      ],
    }));

    // Persisted so a page RELOAD resumes the same block, which is what
    // test/launcher-flow.test.mjs's resume test exercises. addInitScript re-runs
    // on every navigation, so a plain module-level variable resets to null and
    // the launcher reappears — the resume test would fail against a stub bug
    // rather than a real one.
    const KEY = '__s1_stub_active';
    const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
    const store = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* ignore */ } };
    let active = load();
    window.S1 = window.S1 || {};
    window.__stubCalls = [];

    // js/api.js runs AFTER this init script and does `root.S1.api = api`,
    // which silently replaced the stub — the page then really tried to fetch
    // file:///api/block. A setter that ignores writes keeps the stub in place;
    // a plain read-only property would THROW instead, because js/api.js is in
    // strict mode.
    const stub = {
      activeBlock: async () => { active = load(); return active ?? { blockId: null }; },
      createBlock: async (size) => {
        window.__stubCalls.push({ call: 'createBlock', size });
        active = { blockId: 'stub-block-' + window.__stubCalls.length, seconds: size * 90, items: mkItems(size) };
        store(active);
        return active;
      },
      syncResponse: () => {},
      flush: async () => {},
      // Mirrors the real /end, which marks the block 'ended' so it is no
      // longer the ACTIVE one. Leaving it active here made a reload after End
      // Block resume a finished block — a stub bug that presented as an app bug.
      endBlock: async () => {
        active = null; store(null);
        return { results: [], score: { right: 0, total: 0 } };
      },
      abandonBlock: async () => { active = null; store(null); return { ok: true }; },
    };
    Object.defineProperty(window.S1, 'api', {
      get: () => stub,
      set: () => {},
      configurable: true,
    });
  });
}
