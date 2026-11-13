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
//
// `options.examDaySeconds` is the day time an Exam Mode session starts with
// (default 28800). The five-minute Day warning needs a day short enough to run
// down inside one block.
export function installApiStub(page, options = {}) {
  return page.addInitScript((options) => {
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
    const EXAM_KEY = '__s1_stub_exam';
    const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
    const store = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* ignore */ } };
    const loadExam = () => { try { return JSON.parse(sessionStorage.getItem(EXAM_KEY)); } catch { return null; } };
    const storeExam = (v) => { try { v ? sessionStorage.setItem(EXAM_KEY, JSON.stringify(v)) : sessionStorage.removeItem(EXAM_KEY); } catch { /* ignore */ } };
    const freshSession = () => ({
      sessionId: '00000000-0000-4000-8000-000000000001', mode: 'exam', phase: 'tutorial', version: 0,
      block: { index: 0, total: 14, size: 20, durationSeconds: 1800, secondsRemaining: 0, completed: 0 },
      timing: {
        serverNow: new Date().toISOString(), daySecondsRemaining: options.examDaySeconds ?? 28800,
        phaseSecondsRemaining: 300, tutorialSecondsRemaining: 300,
        breakSecondsRemaining: 3300,
      },
    });
    const restamp = (session, phaseSeconds) => {
      session.timing.serverNow = new Date().toISOString();
      session.timing.phaseSecondsRemaining = phaseSeconds;
      session.timing.tutorialSecondsRemaining = session.phase === 'tutorial' ? phaseSeconds : 0;
      session.timing.breakSecondsRemaining = session.phase === 'break' ? phaseSeconds : session.timing.breakSecondsRemaining;
      session.block.secondsRemaining = session.phase === 'block' ? phaseSeconds : 0;
      return session;
    };
    let active = load();
    window.S1 = window.S1 || {};
    window.__stubCalls = [];

    // js/api.js runs AFTER this init script and does `root.S1.api = api`,
    // which silently replaced the stub — the page then really tried to fetch
    // file:///api/block. A setter that ignores writes keeps the stub in place;
    // a plain read-only property would THROW instead, because js/api.js is in
    // strict mode.
    const stub = {
      activeExamSession: async () => ({ session: loadExam() }),
      startExamSession: async () => {
        let session = loadExam();
        const resumed = !!session;
        if (!session) { session = freshSession(); storeExam(session); }
        window.__stubCalls.push({ call: 'startExamSession' });
        return { session, resumed };
      },
      transitionExamSession: async (_id, action) => {
        const session = loadExam();
        if (!session) throw new Error('no session');
        session.version++;
        if (action === 'finish-tutorial') {
          session.phase = 'block'; session.block.index = 1;
          restamp(session, 1800);
        } else if (action === 'end-break') {
          session.phase = 'block'; session.block.index++;
          restamp(session, 1800);
        } else if (action === 'abandon') {
          session.phase = 'abandoned'; restamp(session, 0);
        }
        storeExam(session);
        window.__stubCalls.push({ call: 'transitionExamSession', action });
        return { session };
      },
      activeBlock: async () => { active = load(); return active ?? { blockId: null }; },
      createBlock: async (size) => {
        window.__stubCalls.push({ call: 'createBlock', size });
        active = { blockId: 'stub-block-' + window.__stubCalls.length, seconds: size * 90, items: mkItems(size) };
        store(active);
        return active;
      },
      createExamBlock: async () => {
        const session = loadExam();
        if (!session || session.phase !== 'block') throw new Error('not in block');
        active = load();
        if (!active || active.mode !== 'exam' || active.session.block.index !== session.block.index) {
          active = {
            blockId: 'stub-exam-block-' + session.block.index,
            mode: 'exam', seconds: 1800, items: mkItems(20), session,
          };
          store(active);
        }
        window.__stubCalls.push({ call: 'createExamBlock', index: session.block.index });
        return active;
      },
      syncResponse: () => {},
      flush: async () => {},
      // Mirrors the real /end, which marks the block 'ended' so it is no
      // longer the ACTIVE one. Leaving it active here made a reload after End
      // Block resume a finished block — a stub bug that presented as an app bug.
      endBlock: async () => {
        const ending = load();
        active = null; store(null);
        if (ending && ending.mode === 'exam') {
          const session = loadExam();
          session.version++;
          session.block.completed = session.block.index;
          if (session.block.index >= session.block.total) {
            session.phase = 'completed'; restamp(session, 0);
          } else {
            session.phase = 'break'; restamp(session, session.timing.breakSecondsRemaining);
          }
          storeExam(session);
          return { mode: 'exam', ended: true, blockId: ending.blockId, session };
        }
        return { results: [], score: { right: 0, total: 0 } };
      },
      abandonBlock: async () => {
        if (active && active.mode === 'exam') storeExam(null);
        active = null; store(null); return { ok: true };
      },
    };
    Object.defineProperty(window.S1, 'api', {
      get: () => stub,
      set: () => {},
      configurable: true,
    });
  }, options);
}
