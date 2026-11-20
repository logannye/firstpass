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
//
// WHERE ITS STATE IS KEPT: in this Node process, one store for each page. A
// document works from a copy, which it asks for again after every load, and
// nothing is left in the page's storage. The stub stands in for a server, and
// what it knows (the exam session, the block in progress) is what a reload is
// answered from, so it has to outlast the page that is reloading.
//
// It used to be kept in the page's sessionStorage. Measured 2026-11-13 on
// Chromium 158.0.8127.18, with eight copies of the launcher-flow reload test
// running at once: in 14 of 12,800 runs the reloaded page found sessionStorage
// EMPTY, although the page it replaced still held the session entry when it
// was hidden, and localStorage had kept its keys. The stub then answered that
// there was no session, and a correct app showed the start screen. That is
// how "reloading during the tutorial resumes the authoritative session phase"
// failed once on main. Nothing under js/ uses sessionStorage, and in
// production the session is a row in the database: the loss was this stub's
// alone.
const stores = new WeakMap();

export async function installApiStub(page, options = {}) {
  // The store is made once for a page, however many times the stub is
  // installed on it: a later install replaces the earlier one's options and
  // keeps its state (examBlockOnAHeldClock in test/launcher-flow.test.mjs).
  // An exposed function stays on the page across navigations.
  if (!stores.has(page)) {
    const kept = new Map();
    stores.set(page, page.exposeFunction('__s1StubServer', (verb, key, value) => {
      if (verb === 'read') return Object.fromEntries(kept);
      if (verb !== 'write') throw new Error(`the stub's store has no "${verb}"`);
      if (value === null) kept.delete(key); else kept.set(key, value);
    }));
  }
  await stores.get(page);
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
    // test/launcher-flow.test.mjs's resume tests exercise. addInitScript
    // re-runs on every navigation, so a plain module-level variable resets to
    // null and the launcher reappears — the resume test would fail against a
    // stub bug rather than a real one.
    //
    // `kept` is this document's copy of what the test process holds: two JSON
    // strings, as they were in sessionStorage. It is fetched once, by the
    // first call the page makes. After that every method below runs in one
    // turn against the copy, as it did against sessionStorage, and sends each
    // change to the test process as it makes it.
    //
    // The send is not awaited. The call to the test process is made inside
    // the write, and Playwright passes a page's calls on in the order the
    // page made them, ahead of its answer to anything the test asks of the
    // page afterwards. So a test that has seen a change on the page is
    // running in a process that has already recorded it, and a reloaded page
    // is answered from a store that has it. Waiting for the reply would get
    // the change there no sooner. It would only make a call that has always
    // settled in its own turn take a trip through Node first.
    //
    // One limit, measured 2026-11-13: a call made while the page is going
    // away, from a pagehide, visibilitychange or unload handler, never
    // arrives (0 of 300 each). No write is made then. The one call
    // js/app.js makes as the page is hidden is flush(), which changes
    // nothing here.
    const KEY = '__s1_stub_active';
    const EXAM_KEY = '__s1_stub_exam';
    const unseenFor = (focus) => {
      const counts = { cardiovascular: 28, physiology: 17, pharmacology: 6, 'cardiovascular/physiology': 12 };
      return counts[[focus.system, focus.discipline].filter(Boolean).join('/')] ?? 0;
    };
    let kept = null;
    let asking = null;
    const read = (key) => JSON.parse(kept[key] ?? null);
    const write = (key, v) => {
      if (v) kept[key] = JSON.stringify(v); else delete kept[key];
      window.__s1StubServer('write', key, kept[key] ?? null);
    };
    const load = () => read(KEY);
    const store = (v) => write(KEY, v);
    const loadExam = () => read(EXAM_KEY);
    const storeExam = (v) => write(EXAM_KEY, v);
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
    let active = null;
    const ready = () => asking ??= window.__s1StubServer('read').then((entries) => {
      kept = entries;
      active = load();
    });
    window.S1 = window.S1 || {};
    window.__stubCalls = [];
    // What js/activity.js handed over to be sent, in order. A list of its
    // own: the flow tests compare __stubCalls exactly, and a recording is not
    // one of the calls they are about.
    window.__stubActivity = [];

    // js/api.js runs AFTER this init script and does `root.S1.api = api`,
    // which silently replaced the stub — the page then really tried to fetch
    // file:///api/block. A setter that ignores writes keeps the stub in place;
    // a plain read-only property would THROW instead, because js/api.js is in
    // strict mode.
    const stub = {
      resumeWork: async () => {
        if (!kept) await ready();
        window.__resumeReads = (window.__resumeReads || 0) + 1;
        const session = loadExam();
        return active || (session ? { blockId: null, mode: 'exam', session } : { blockId: null });
      },
      activeExamSession: async () => {
        if (!kept) await ready();
        return { session: loadExam() };
      },
      startExamSession: async () => {
        if (!kept) await ready();
        let session = loadExam();
        const resumed = !!session;
        if (!session) { session = freshSession(); storeExam(session); }
        window.__stubCalls.push({ call: 'startExamSession' });
        return { session, resumed };
      },
      transitionExamSession: async (_id, action) => {
        if (!kept) await ready();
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
      activeBlock: async () => {
        if (!kept) await ready();
        active = load();
        return active ?? { blockId: null };
      },
      studyAvailability: async (focus) => {
        window.__availabilityReads = (window.__availabilityReads || 0) + 1;
        return { unseen: unseenFor(focus) };
      },
      createBlock: async (size, focus, feedbackMode) => {
        if (!kept) await ready();
        window.__stubCalls.push(focus ? { call: 'createBlock', size, focus } : { call: 'createBlock', size });
        // The production POST prefers existing work. A tutorial or break
        // has no block to return, so the client must read the active session.
        const exam = loadExam();
        const examRunning = exam && ['tutorial', 'block', 'break'].includes(exam.phase);
        if (focus && (active || examRunning)) {
          throw Object.assign(Error('active work'), { status: 409, body: { code: 'active_block' } });
        }
        if (focus && unseenFor(focus) < size) {
          throw Object.assign(Error('insufficient unseen'), { status: 409, body: { code: 'insufficient_unseen', available: unseenFor(focus) } });
        }
        if (active) return active;
        if (examRunning) throw Object.assign(Error('finish the active exam first'), { status: 409 });
        active = { blockId: 'stub-block-' + window.__stubCalls.length, seconds: size * 90, items: mkItems(size) };
        if (feedbackMode === 'item') {
          active.feedbackMode = 'item';
          active.checkedAnswers = {};
          active.items[0].media = { src: 'img/q311-dose-response.svg', alt: 'Dose response curves' };
        }
        store(active);
        return active;
      },
      checkAnswer: async (blockId, itemId, chosen) => {
        if (active?.blockId !== blockId || active.feedbackMode !== 'item') throw new Error('Unavailable');
        const result = active.checkedAnswers[itemId] ?? {
          itemId, chosen, answer: 'A', correct: chosen === 'A', point: 'Review the mechanism.',
          chosenRationale: chosen === 'A' ? null : 'Compare the two mechanisms.',
          correctRationale: 'See the original question figure.', explanation: null,
        };
        active.checkedAnswers[itemId] = result;
        store(active);
        return result;
      },
      createExamBlock: async () => {
        if (!kept) await ready();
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
      syncActivity: (blockId, body) => { window.__stubActivity.push({ blockId, body }); },
      flushActivity: async () => {},
      // Mirrors the real /end, which marks the block 'ended' so it is no
      // longer the ACTIVE one. Leaving it active here made a reload after End
      // Block resume a finished block — a stub bug that presented as an app bug.
      endBlock: async () => {
        if (!kept) await ready();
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
        if (!kept) await ready();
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
