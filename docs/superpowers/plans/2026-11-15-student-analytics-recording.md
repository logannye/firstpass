# Student analytics, delivery 1: recording, privacy wording, kept block review

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record how a signed-in student takes each block (time on each question, answer changes, marks, tool use, how the block ended), say so on the privacy page, and keep every finished study block open for question-by-question review.

**Architecture:** The exam screen gains one module, `js/activity.js`, that keeps a running record per question inside the block's working copy and sends it through `js/api.js` to a new address, `PATCH /api/block/[id]/activity`, which stores it in two new tables through one new database function. Nothing on the answer path is edited: recording has its own queue, its own route and its own function, and takes no lock on a block. A finished study block is read back by a pure rules module and a thin loader, the same split as `progress-core.ts` and `progress.ts`.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, Supabase (Postgres), plain browser JS under `js/` (namespace `S1`), `node:test`, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-15-student-analytics-design.md`. This plan covers section 6 step 1 only. Step 2 ("How you take the test", the exam-day report additions, the plans page, the positioning proof point) gets its own plan once this one has landed and its interfaces are real.

## Global Constraints

- Nothing on the exam screen looks or behaves differently. The tiers `test:geometry`, `test:item`, `test:driver`, `test:labs`, `test:panels`, `test:pixel`, `test:flow`, `test:sample` pass with **no baseline changed**: nothing under `reference/`, and no expected value in those tiers' own test files (`test/sample-flow.test.mjs` gains one assertion and loses none).
- These files are not edited: `app/api/block/[id]/response/route.ts`, `app/api/block/[id]/end/route.ts`, `app/api/block/[id]/abandon/route.ts`, `js/state.js`, `js/sample-api.js`, `sample.html`, and every existing file under `supabase/migrations/`.
- `js/api.js` stays the only file under `js/` that calls `fetch`. It must not contain the words notes, annotations, strikeouts or highlight, and its `body.<field> =` assignments stay exactly `chosen`, `expectedVersion`, `marked` (`test/unit/legal.test.mjs` holds both).
- The text of a note, the words highlighted and the letters struck out never leave the browser. Only counts are sent.
- No answer request waits for a recording request. A failed recording request is never shown and never thrown.
- The public sample (`sample.html`) records nothing.
- No new runtime dependency (`test/unit/legal.test.mjs` pins the list). No third-party script.
- Private pages only state what happened: no advice, no prediction, nothing about other students. Copy is calm, plain, second person, no exclamation marks.
- Before writing a route or a page, read the matching guide under `node_modules/next/dist/docs/` (`AGENTS.md`). `params` and `searchParams` are promises here.
- Git: work on branch `feat/activity-recording`, cut from `docs/student-analytics-design`. Stage files by name, never `git add -A`. Never push to `main`. Commit messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Logan's own yes is needed, each separately, for: the privacy wording, applying the migration to the live database, and merging. Never run `supabase config push`. `npm run test:web` sends real email; run only the single web file named in a task.
- Exact values from the spec: slow is **over 90 seconds**; lists are capped at **40** entries; the grace after a block ends is **120 seconds**; study blocks coalesce sends for **2000 ms**.

## Review Focus

1. **A block already open when the deploy lands.** Its working copy has answers and no record. Recording starts mid-block without throwing, and the review shows no change line for answers made before (Task 4 test 12, Task 6 test 4).
2. **The same block open in two tabs or on a second device.** The second record starts from zero. The server keeps the longer time and never mixes the two, and the review treats a history that does not end on the accepted answer as incomplete (Task 1 test 4, Task 6 test 4).
3. **A sleeping laptop or a throttled tab on an exam day.** The exam clock jumps when the tab wakes. Time while the page was hidden is given to no question (Task 4 tests 4 and 6).
4. **No connection for part of a block.** Sends fail silently, pile into one body, and go with the next send or when the browser comes back online. Answers and the end of the block are untouched (Task 3 tests 4 and 5, Task 5 tests 3 and 4).
5. **Browser storage that cannot be written** (private browsing, quota). Recording carries on in memory and still sends (Task 4 test 13).

---

### Task 1: Tables and the write function

**Files:**
- Create: `supabase/migrations/20261116000000_block_activity.sql`
- Create: `test/database/block-activity.test.mjs`
- Modify: `.github/workflows/database.yml` (one step)

**Interfaces:**
- Produces: tables `block_item_activity`, `block_activity`; function `public.save_block_activity(p_block_id uuid, p_user_id uuid, p_items jsonb, p_block jsonb) returns boolean`.
- `p_items` is a JSON array of `{ itemId, rev, visits, answers, marks, struck, highlights, note, labs, calc }`; `p_block` is `null` or `{ endedBy, secondsUsed }`. These are the shapes Task 2 produces.

- [ ] **Step 1: Write the failing database tests** in `test/database/block-activity.test.mjs`, set up as `test/database/exam-deadline.test.mjs` is (same `sql()` helper, same `before`, same local-only guard; the only database name allowed is `/firstpass_activity_test`). Fixture: two users, `owner` and `other`; ten items `q1`…`q10`; one active study block of `owner` (`size 10`, `seconds 900`, `item_ids {q1..q10}`). `save(items, block = 'null', user = owner)` calls the function. Each test runs in `begin; … rollback;`.

  1. `'the owner's record is stored'`: save `[{itemId:'q1',rev:1,visits:[[0,30]],answers:[[12,'B']],marks:[],struck:0,highlights:0,note:false,labs:0,calc:0}]` returns `t`; the row has `seconds_open = 30`, `rev = 1`, `answers = [[12,"B"]]`.
  2. `'another student's block is refused'`: the same call with `other` returns `f`; `select count(*) from block_item_activity` is `0`.
  3. `'a question that is not in the block is skipped'`: `itemId:'zz'` returns `t`, count `0`.
  4. `'time open never shrinks'`: save 30 s at `rev 3`, then 20 s at `rev 9`: the row still has `30` and `rev 3`. Then 30 s at `rev 4`: `rev` is `4`. Then 30 s at `rev 2`: `rev` stays `4`.
  5. `'values are bounded'`: visits `[[0,901]]` on the 900-second block stores nothing; a `visits` list of 41 entries stores nothing; `struck: 27` stores nothing; a valid `q2` in the same call is stored (count `1`).
  6. `'the grace after the end is 120 seconds'`: with `status='ended', ended_at = clock_timestamp() - interval '119 seconds'` the call returns `t`; at `121 seconds` it returns `f`; with `status='abandoned'` it returns `f`.
  7. `'how the block ended is stored and never goes backwards'`: block `{endedBy:'student',secondsUsed:512}` stores `('student', 512)`; a later `{endedBy:'clock',secondsUsed:400}` leaves it; `{endedBy:'clock',secondsUsed:901}` and `{endedBy:'other',secondsUsed:5}` store nothing on a fresh block.
  8. `'it does not wait for a locked block'`: one `psql` (through `spawn`) runs `begin; select 1 from blocks where id = '<block>' for update; select pg_sleep(3); commit;`; 500 ms later a second call to `save` (committed fixture, cleaned up after) returns `t` in under 2000 ms.
  9. `'no browser role can read or write it'`: after `grant usage on schema public to authenticated; grant select on block_item_activity, block_activity to authenticated;`, `set local role authenticated; select count(*)` gives `0` on both tables while the service role sees `1`; `has_function_privilege('authenticated', 'public.save_block_activity(uuid,uuid,jsonb,jsonb)', 'execute')` and the same for `anon` are both `f`.
  10. `'deleting the block deletes its activity'`: after `delete from blocks`, both tables count `0`.

  Added while building (the first run of test 8 found that a foreign key to `blocks` makes a recording and an answer wait for each other; see Step 3):

  11. `'an answer is saved while a recording is still in flight'`: a second session calls `save` and keeps its transaction open for 3 s; `save_active_block_response_atomic` for the same block returns `t` in under 2000 ms.
  12. `'a recording in flight when its block is deleted leaves nothing behind'`: a second session calls `save` and keeps its transaction open for 1.5 s; `delete from blocks` meanwhile; once that session has committed, both tables count `0`.
  13. `'a recording that arrives while its block is being deleted writes nothing'`: a second session deletes the block and keeps its transaction open for 1.5 s; `save` meanwhile returns `f`, and afterwards both tables count `0`.
  14. `'deleting the account deletes its activity'`: after `delete from auth.users`, `blocks` and both tables count `0`.

- [ ] **Step 2: Run them and see them fail**

```bash
PG=/opt/homebrew/opt/postgresql@16/bin; D="$TMPDIR/fp-activity-pg"
$PG/initdb -D "$D" -U postgres -A trust >/dev/null
LC_ALL=C $PG/pg_ctl -D "$D" -o "-p 54341 -c listen_addresses=127.0.0.1 -c unix_socket_directories=" -l "$D/server.log" -w start
$PG/createdb -h 127.0.0.1 -p 54341 -U postgres firstpass_activity_test
FIRSTPASS_TEST_PSQL=$PG/psql FIRSTPASS_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:54341/firstpass_activity_test node --test test/database/block-activity.test.mjs
```

Expected: FAIL, `function public.save_block_activity(...) does not exist`. The `before` hook needs an empty database: between runs, `$PG/dropdb -h 127.0.0.1 -p 54341 -U postgres firstpass_activity_test` and create it again. (Check the port is free first: another session's throwaway server may hold it. Without `LC_ALL=C` this Postgres refuses to start from this shell, and the default socket path under `$TMPDIR` is too long.) When the task is done, stop the server with `$PG/pg_ctl -D "$D" stop` (by its own directory, never by process name).

- [ ] **Step 3: Write the migration.**

  - `block_item_activity`: `block_id uuid not null` (**no foreign key to `blocks`**, see the last bullet), `item_id text not null references items(id)`, `rev int not null` (0…1000000), `seconds_open int not null` (≥ 0), `visits jsonb not null`, `answers jsonb not null`, `marks jsonb not null` (each a JSON array of at most 40), `struck int not null` (0…26), `highlights int not null` (0…200), `has_note boolean not null`, `lab_opens int not null`, `calc_opens int not null` (each 0…999), `updated_at timestamptz not null default now()`, primary key `(block_id, item_id)`. Every range is a `check`.
  - `block_activity`: `block_id uuid primary key` (no foreign key to `blocks` either), `ended_by text not null check (ended_by in ('clock','student'))`, `seconds_used int not null check (seconds_used >= 0)`, `updated_at timestamptz not null default now()`.
  - Use `create table if not exists <name> (` with one column a line, the form `test/unit/legal.test.mjs` reads. Row level security is enabled on both with **no policy** (as on `items`): no browser reads them.
  - `save_block_activity`: `language plpgsql`, `security invoker`, `set search_path = public, pg_catalog`; `revoke all … from public, anon, authenticated; grant execute … to service_role`, as in `20260902020000_atomic_block_writes.sql`. It reads the block with a plain `select` **and takes no row lock on `blocks` or `exam_sessions`** (a comment says why: an answer save must never wait for a recording). It returns `false` when the block is not that user's, is `abandoned`, or is `ended` with `clock_timestamp() > ended_at + interval '120 seconds'`. For each element of `p_items` whose `itemId` is in `item_ids` and whose visits sum to at most `blocks.seconds`, it upserts with `seconds_open` = that sum, replacing the row only `where (excluded.seconds_open, excluded.rev) >= (block_item_activity.seconds_open, block_item_activity.rev)`. An element that cannot be stored (a `check` violation, or a value of the wrong type) is skipped, not raised: the other questions in the call are still stored. A non-null `p_block` with `secondsUsed` between 0 and `blocks.seconds` upserts `block_activity`, replacing only when the new `seconds_used` is at least the stored one. Then it returns `true`.

  - **Neither table has a foreign key to `blocks`.** A key makes every insert hold a lock on the block's row until the recording's transaction ends, and `save_active_block_response_atomic` takes that row `for update`: with the key in place an answer waited 2.9 s behind a recording held open for 3 (tests 8 and 11). Instead, trigger `blocks_delete_activity` (`after delete on blocks for each row`, function `public.delete_block_activity()`, `security definer`, as the other trigger functions on `blocks` are) deletes the block's rows from both tables. So that a recording in flight at that moment leaves nothing behind, `save_block_activity` first takes `pg_advisory_xact_lock_shared(hashtextextended(p_block_id::text, 1094931542))`, before it reads the block, and the trigger takes `pg_advisory_xact_lock` on the same key before it deletes (tests 12 and 13).

- [ ] **Step 4: Run the tests again.** Expected: 14 pass.

- [ ] **Step 5: Add the CI step** to `.github/workflows/database.yml`, after the existing one: create `firstpass_activity_test` with `createdb` (as `.github/workflows/billing-database.yml` does) and run `node --test test/database/block-activity.test.mjs` against it.

- [ ] **Step 6: Commit** the three files: `Record activity: tables and the write function`.

---

### Task 2: The rules for what is accepted, and the route

**Files:**
- Create: `lib/exam/activity-core.ts`
- Create: `app/api/block/[id]/activity/route.ts`
- Test: `test/unit/activity-core.test.mjs`, `test/unit/activity-route.test.mjs`

**Interfaces:**
- Consumes: `save_block_activity` (Task 1).
- Produces, from `lib/exam/activity-core.ts` (no database, no clock; imported with its `.ts` ending by tests, like `progress-core.ts`):

```ts
export const ACTIVITY_START = '2026-11-17T00:00:00.000Z'; // Task 9 sets the real instant
export const LIST_CAP = 40;
export const COUNT_CAP = 999;
export const SLOW_SECONDS = 90;
export type Visit = [at: number, seconds: number];
export type AnswerChange = [at: number, letter: string | null];
export type MarkChange = [at: number, on: boolean];
export type ItemActivity = { itemId: string; rev: number; visits: Visit[]; answers: AnswerChange[];
  marks: MarkChange[]; struck: number; highlights: number; note: boolean; labs: number; calc: number };
export type BlockEnd = { endedBy: 'clock' | 'student'; secondsUsed: number };
export function secondsOpen(visits: Visit[]): number;
export function cleanActivity(body: unknown,
  block: { itemIds: string[]; seconds: number; labels: Record<string, string[]> },
): { items: ItemActivity[]; block: BlockEnd | null };
```

- `PATCH /api/block/[id]/activity` answers `{ ok: true, stored: number }`.

**The rule of `cleanActivity`: a question's record is kept whole or dropped whole.** Kept only if `itemId` is in `itemIds`; `rev` is an integer 0…1000000; `visits`, `answers`, `marks` are arrays of at most 40 two-element arrays; every `at` is an integer 0…`seconds`; every visit's length is an integer 0…`seconds` and the lengths sum to at most `seconds`; every answer is `null` or one of `labels[itemId]`; every mark is a boolean; `struck` is an integer 0…26, `highlights` 0…200, `labs` and `calc` 0…999; `note` is a boolean. Only the first `itemIds.length` entries are read. Two records for one question: the later is kept. A kept record carries exactly the ten keys of `ItemActivity`. `block` is kept only if `endedBy` is `'clock'` or `'student'` and `secondsUsed` is an integer 0…`seconds`; otherwise `null`.

- [ ] **Step 1: Write the failing unit tests** in `test/unit/activity-core.test.mjs`. `B = { itemIds: ['q1','q2'], seconds: 900, labels: { q1: ['A','B','C','D','E'], q2: ['A','B','C','D'] } }` and `ok = { itemId:'q1', rev:2, visits:[[0,30],[300,24]], answers:[[12,'B'],[310,'D']], marks:[[50,true]], struck:2, highlights:1, note:false, labs:1, calc:0 }`.

  1. `cleanActivity({ items: [ok] }, B)` deep-equals `{ items: [ok], block: null }`; `secondsOpen(ok.visits) === 54`.
  2. Each of these single changes to `ok` gives `items: []`: `itemId:'q9'`; `rev:-1`; `rev:1.5`; `visits:[[0,901]]`; `visits:[[0,500],[600,401]]`; `visits:[[901,1]]`; 41 visits of `[0,1]`; `answers:[[12,'F']]`; `answers:[[12,'b']]`; `marks:[[50,1]]`; `struck:27`; `highlights:201`; `labs:1000`; `note:'yes'`; `visits:'x'`.
  3. `answers:[[12,null]]` is kept (a cleared answer). For `q2`, `answers:[[1,'E']]` is dropped (not one of its four options).
  4. An extra key is not passed on: `{ ...ok, text:'SECRET' }` gives a record whose `Object.keys(...).sort()` is `['answers','calc','highlights','itemId','labs','marks','note','rev','struck','visits']`.
  5. Two records for `q1` (`rev 2` then `rev 5`): one record, `rev 5`. Three entries for a two-question block: the third is not read.
  6. `block: { endedBy:'student', secondsUsed:512 }` is kept; `secondsUsed:901`, `endedBy:'other'` and `secondsUsed:1.5` each give `block: null`.
  7. `cleanActivity(null, B)`, `cleanActivity('x', B)` and `cleanActivity({ items: 7 }, B)` each deep-equal `{ items: [], block: null }`.

- [ ] **Step 2: Run** `node --test test/unit/activity-core.test.mjs`. Expected: FAIL, cannot find `lib/exam/activity-core.ts`.

- [ ] **Step 3: Implement `lib/exam/activity-core.ts`** to the interface and rule above.

- [ ] **Step 4: Run again.** Expected: 7 pass.

- [ ] **Step 5: Write the failing route tests** in `test/unit/activity-route.test.mjs`, loading the route with `loadTypeScript` and stand-ins as `test/unit/explanation-boundaries.test.mjs` does (`next/server` → `{ NextResponse: Response }`, a fake `createClient`, a fake `serviceClient` whose `rpc` records its arguments and returns `{ data: rpcAnswer, error: null }`).

  1. An id that is not a UUID: `404`, body `{ error: 'no such block' }`, no database call.
  2. No user: `401`, body `{ error: 'unauthenticated' }`, no database call.
  3. The block query is scoped by owner: the fake records `.eq('id', id)` and `.eq('user_id', 'owner')`; when it finds nothing: `404`.
  4. An `abandoned` block: `409`, body `{ error: 'block is not open' }`, `rpc` not called.
  5. A body that is not JSON: `400`, body `{ error: 'bad activity' }`. A body longer than 262144 characters: `413`.
  6. A valid body: `rpc` is called once with `'save_block_activity'` and `{ p_block_id: id, p_user_id: 'owner', p_items: [ok], p_block: null }`; the answer is `200`, `{ ok: true, stored: 1 }`.
  7. A body with nothing left after cleaning: `200`, `{ ok: true, stored: 0 }`, `rpc` not called.
  8. `rpc` answers `false`: `409`. `rpc` answers an error: `500`.
  9. An ended block still reaches `rpc` (the 120 seconds are the function's to judge).

- [ ] **Step 6: Run** `node --test test/unit/activity-route.test.mjs`. Expected: FAIL, no route file.

- [ ] **Step 7: Implement the route** on the pattern of `app/api/block/[id]/response/route.ts` (the UUID check, `createClient()` for the user, `serviceClient()` for the rows). It selects `id, item_ids, seconds, status` from `blocks` by id and user; reads `id, options` from `items` for the block's questions named in the body to build `labels`; cleans; calls the function.

- [ ] **Step 8: Run both test files and the type check**

```bash
node --test test/unit/activity-core.test.mjs test/unit/activity-route.test.mjs && npx next typegen && npx tsc --noEmit
```

Expected: 16 pass, no type error.

- [ ] **Step 9: Commit** the four files: `Record activity: what the server accepts, and its route`.

---

### Task 3: A separate queue in the request layer

**Files:**
- Modify: `js/api.js`
- Modify: `test/api-stub.mjs`
- Test: `test/unit/api-seam.test.mjs`

**Interfaces:**
- Produces: `S1.api.syncActivity(blockId, body, immediate)` and `S1.api.flushActivity()`. Neither throws; `flushActivity()` returns a promise that always resolves. `body` is `{ items: [...], block? }` and is passed through as it is given.
- The stub gains `syncActivity: (blockId, body) => { window.__stubActivity.push({ blockId, body }); }` and `flushActivity: async () => {}`, with `window.__stubActivity = []`. It does **not** push to `window.__stubCalls`: existing flow tests compare that list exactly.

**Behaviour.** One pending body for each block. A later body is merged into it: its items replace earlier items with the same `itemId`, its `block` replaces the earlier one. One request at a time; the next one carries whatever has gathered. `immediate` sends now; otherwise one timer of `DEBOUNCE_MS` (2000). A failed request puts its body back under anything newer and waits for the next `syncActivity`, the next `flushActivity()`, or the browser's `online` event. The request is `PATCH /api/block/<id>/activity` with `keepalive: true` (`request` takes an optional fourth argument for it). A request that has not settled after 20000 ms is given up as failed, so one stuck request cannot hold the queue. **`flush()` is not edited and never waits for a recording request.** Write the function so that `js/api.js` names no field of a question's record but `itemId`.

- [ ] **Step 1: Write the failing tests** (the recorder in this file also records `opts.keepalive`).

  1. `'an immediate activity send is one PATCH to the activity path'`: `syncActivity('b1', { items: [{ itemId:'q1', rev:1 }] }, true)`: one call, `url '/api/block/b1/activity'`, `method 'PATCH'`, `keepalive true`, body as given.
  2. `'study sends are gathered for two seconds and merged by question'`: `syncActivity('b1', { items:[A1] })`, then `syncActivity('b1', { items:[A2, B1] })` where `A1` and `A2` share `itemId 'q1'`: after `flushActivity()`, one call whose items deep-equal `[A2, B1]`.
  3. `'one recording request at a time'`: with a fetch held open, a second immediate send makes no second call; when the first settles, the second goes with the merged body.
  4. `'a failed recording send does not throw and goes with the next one'`: fetch rejects once: `syncActivity` returns without throwing; the next `flushActivity()` sends the same items.
  5. `'what gathers while offline goes as one body'`: three failed sends for `q1`, `q2`, `q3`, then a working fetch and `flushActivity()`: one call carrying all three.
  6. `'the answer flush never waits for a recording'`: the activity fetch never settles; `syncResponse('b1','q1',{chosen:'B'},true)` then `await flush()` completes, and the calls include the response PATCH.
  7. `'ending a block does not wait for a recording'`: the same never-settling activity fetch; `await endBlock('b1', [])` resolves.
  8. `'a recording request that never answers is given up after 20 seconds'`: the harness hands `js/api.js` a `setTimeout` it can fire by hand; the activity fetch never settles; firing the 20000 ms timer, then `flushActivity()` with a working fetch, sends the same items again.

- [ ] **Step 2: Run** `node --test test/unit/api-seam.test.mjs`. Expected: the eight new tests FAIL (`syncActivity is not a function`), the existing ones pass.

- [ ] **Step 3: Implement** in `js/api.js`, export both functions, and have the existing `online` listener also call `flushActivity()`. Add the two methods to `test/api-stub.mjs`.

- [ ] **Step 4: Run** `node --test test/unit/api-seam.test.mjs test/unit/legal.test.mjs`. Expected: all pass (the legal test still finds no field names in `js/api.js`).

- [ ] **Step 5: Commit** the three files: `Record activity: its own queue in the request layer`.

---

### Task 4: The recorder

**Files:**
- Create: `js/activity.js`
- Test: `test/unit/activity.test.mjs`

**Interfaces:**
- Consumes: `S1.state.get()`, `S1.state.current()`, `S1.state.count()`, `S1.state.save()`, `S1.blockplan.blockSeconds(n)`, `S1.modals.activeKind()`, `S1.api.syncActivity` (Task 3).
- Produces `S1.activity`, also `module.exports`, in the IIFE style of `js/timer.js`:

| Function | Called | Does |
| --- | --- | --- |
| `begin()` | when the exam screen comes up on a block | makes the record, or keeps the one a reload left and sends each of its questions once; opens a visit on the current question |
| `tick()` | once a second, after the clocks have moved | gives the clock's movement to the open visit when it counts |
| `moved()` | after the current question changed | opens a visit on the new question and sends the one just left |
| `answered(id, letter)` | after an answer was chosen | adds `[elapsed, letter]` |
| `marked(id, on)` | after the mark changed | adds `[elapsed, on]` |
| `opened(tool)` | `tool` is `'labs'` or `'calc'` | adds one to that count for the current question |
| `ended()` | when the server has ended the block, before the working copy is cleared | sets how the block ended and sends everything unsent, at once |
| `hidden()` | when the page is hidden | sets `skip`, and sends everything unsent, at once |
| `start()` | once, at boot | listens for clicks on `#LabValues` and `#Calculator` |

**The record** lives at `S1.state.get().activity`, so the existing save and load carry it and the existing clear removes it (`js/state.js` is not edited; `load()` keeps unknown keys):

```js
{ blockId, total, last, open, skip, end,
  items: { [id]: { rev, v: [[at, seconds]], a: [[at, letter]], m: [[at, on]], labs, calc } } }
```

**Rules.**
- `total` is `examSession.block.durationSeconds` in exam mode and `S1.blockplan.blockSeconds(S1.state.count())` in study mode. `elapsed` is `total - blockSecondsRemaining`, kept within 0…`total`.
- `tick()` reads `delta = last - blockSecondsRemaining` and sets `last`. Time **counts** when `document.visibilityState` is not `'hidden'` and `S1.modals.activeKind()` is neither `'lock'` nor `'unauthorizedbreak'`. When it does not count, the delta is dropped and `skip` is set. `hidden()` sets `skip` as well, because a hidden tab may not tick at all. The first tick that counts after that drops its delta too and clears `skip` (the delta may hold the time away). Otherwise a positive delta is added to the open visit.
- A new visit, an answer, a mark and a tool opening each add one to `rev`. Time alone does not.
- Past 40 entries: no new visit is added and later time goes to the last one; a new answer or mark replaces the last entry. Tool counts stop at 999.
- What is sent for a question: `{ itemId, rev, visits: v, answers: a, marks: m, struck, highlights, note, labs, calc }`, where `struck` is the length of `state.strikeouts[id]`, `highlights` the length of `state.annotations[id]`, and `note` whether `state.notes[id]` is set. Nothing else is read from those three.
- `ended()` sets `end` to `{ endedBy: blockSecondsRemaining <= 0 ? 'clock' : 'student', secondsUsed: elapsed }` and sends `{ items, block: end }` with `immediate` true.
- Sends are `immediate` in exam mode and in `ended()` and `hidden()`; otherwise gathered.
- With no block (`blockId` empty or `blockStarted` false) every function does nothing. **No function throws**, whatever the state holds and whatever `S1.api` does. A missing `S1.api.syncActivity` is the same as a failed send.
- A tool click counts only if, after the click, that button has the class `open`.

- [ ] **Step 1: Write the failing tests** in `test/unit/activity.test.mjs`. The harness requires `js/state.js`, `js/blockplan.js` and `js/activity.js` fresh for each test (clearing `require.cache`, as `test/unit/exam-screen-page.test.mjs` does), with `globalThis.document = { visibilityState: 'visible', addEventListener() {}, getElementById: () => null }`, `S1.modals = { activeKind: () => kind }` and `S1.api = { syncActivity: (blockId, body, immediate) => sent.push({ blockId, body, immediate }) }`. `study(n)` begins an `n`-question study block of ids `q1`…`qn` with `blockSeconds(n)` on the clock and block id `'b1'`; `run(s)` takes one second off `blockSecondsRemaining` and calls `tick()`, `s` times; `go(i)` calls `S1.state.goto(i)` then `moved()`.

  1. After `study(10); begin()`: `total === 900`, `items.q1.v` deep-equals `[[0,0]]`, `items.q1.rev === 1`.
  2. After `run(30)`: `items.q1.v` deep-equals `[[0,30]]`.
  3. After `go(1)`: `items.q2.v` deep-equals `[[30,0]]`, `sent.length === 1`, and `sent[0]` deep-equals `{ blockId:'b1', immediate:false, body:{ items:[{ itemId:'q1', rev:1, visits:[[0,30]], answers:[], marks:[], struck:0, highlights:0, note:false, labs:0, calc:0 }] } }`.
  4. Hidden: `run(30)`, set `visibilityState='hidden'` and call `hidden()`, `run(10)`, set `'visible'`, `run(1)`, `run(5)`: `items.q1.v` deep-equals `[[0,35]]`.
  5. Locked, from a fresh block: `kind='lock'; run(7); kind='unauthorizedbreak'; run(7); kind=null; run(1); run(3); kind='help'; run(4)`: `items.q1.v` deep-equals `[[0,7]]` (the three and the four; another dialog does not stop the count).
  6. Exam mode (`state.mode='exam'`, `state.examSession = { block: { durationSeconds: 1800 } }`, 1800 remaining): `total === 1800`; taking 40 seconds off in one step and calling `tick()` once gives `[[0,40]]`; every send has `immediate === true`. Then a tab that slept: set `'hidden'` and call `hidden()`, take 300 seconds off with no tick, set `'visible'`, `tick()`, `run(5)`: `[[0,45]]`.
  7. `run(12); answered('q1','B'); run(8); answered('q1','D'); run(1); marked('q1',true); run(4); marked('q1',false)`: `a` deep-equals `[[12,'B'],[20,'D']]`, `m` deep-equals `[[21,true],[25,false]]`, `rev === 5`.
  8. Caps: going between `q1` and `q2` so that `q1` is opened 41 times, with `run(1)` on each visit, leaves `items.q1.v.length === 40` and the visits' seconds summing to `41`; 41 answers on `q1` leave `a.length === 40` with the last entry's letter the 41st.
  9. Contents stay: with `state.notes.q1 = 'SECRET-NOTE'`, three ranges in `state.annotations.q1` and `state.strikeouts.q1 = ['A','C']`, the record sent for `q1` has `struck 2, highlights 3, note true`; `JSON.stringify(sent)` contains none of `SECRET-NOTE`, `"start"`, `"end"`; the record's keys, sorted, are exactly `['answers','calc','highlights','itemId','labs','marks','note','rev','struck','visits']`.
  10. `opened('labs')` twice and `opened('calc')` once: `labs 2, calc 1`; `opened('other')` changes nothing.
  11. `ended()` with 388 of 900 remaining: the last send has `immediate true` and `body.block` deep-equal to `{ endedBy:'student', secondsUsed:512 }`, and carries every question not yet sent; with 0 remaining: `{ endedBy:'clock', secondsUsed:900 }`.
  12. A block open before this code: a study block with `state.answers = { q1:'C' }` and no `state.activity`; `begin()` does not throw, `items.q1.a` is `[]`, and `total === 900` although 600 seconds remain (so `v` starts at `[[300,0]]`). With a kept record whose `blockId` is `'b1'`, `begin()` keeps its visits and sends every recorded question once; with a kept record of another block id, the record is new.
  13. Nothing throws: with `state.activity = 7`; with `S1.api.syncActivity` throwing; with `S1.api = {}`; with `globalThis.localStorage` undefined; and with no block at all (`blockId` null: `sent` stays empty). Each of `start, begin, tick, moved, answered, marked, opened, ended, hidden` is called in each case.

- [ ] **Step 2: Run** `node --test test/unit/activity.test.mjs`. Expected: FAIL, cannot find `js/activity.js`.

- [ ] **Step 3: Implement `js/activity.js`.**

- [ ] **Step 4: Run again.** Expected: 13 pass.

- [ ] **Step 5: Commit** the two files: `Record activity: the recorder`.

---

### Task 5: Wire it in, and prove answering is untouched

**Files:**
- Modify: `index.html` (one script tag, after `js/modals.js`, before `js/app.js`)
- Modify: `js/app.js`, `js/timer.js`, `js/modals.js` (the calls below, each behind `if (S1.activity)`)
- Create: `test/activity-flow.test.mjs`
- Modify: `package.json` (`"test:activity": "node --test test/activity-flow.test.mjs"`, added to `test` and `test:all` after `test:flow`), `.github/workflows/tests.yml` (a step `npm run -s test:activity` after the `test:flow` step)
- Test: `test/unit/exam-screen-page.test.mjs` (two assertions), `test/sample-flow.test.mjs` (one assertion)

**Interfaces:**
- Consumes: `S1.activity` (Task 4), the stub's `window.__stubActivity` (Task 3).

**The calls.**

| Where | Call |
| --- | --- |
| `js/app.js` `boot()`, after its listeners are added | `S1.activity.start()` |
| `js/app.js` `enterExam()`, after `refresh()` | `S1.activity.begin()` |
| `js/app.js` `go()`, after `refresh()` | `S1.activity.moved()` |
| `js/app.js` `s1:answer` handler, **last line, after `S1.api.syncResponse`** | `S1.activity.answered(e.detail.id, e.detail.letter)` |
| `js/app.js` `s1:mark` handler, last line | `S1.activity.marked(e.detail.id, !!st.marked[e.detail.id])` |
| `js/app.js` `visibilitychange` handler, when hidden, after `S1.api.flush()` | `S1.activity.hidden()` |
| `js/timer.js` interval, after `inactivity.tick()` | `root.S1.activity.tick()` |
| `js/modals.js` `endBlock(score, result)`, after `root.S1.timer.stop()` | `root.S1.activity.ended()` |

- [ ] **Step 1: Write the failing tests.**

  In `test/unit/exam-screen-page.test.mjs`: `index.html` holds `<script src="js/activity.js"></script>` exactly once, after `js/modals.js` and before `js/app.js`; `sample.html` does not contain `activity.js`.

  In `test/sample-flow.test.mjs`: after a sample block is begun, `await page.evaluate(() => typeof window.S1.activity)` is `'undefined'`.

  In `test/activity-flow.test.mjs` (a browser context for each test, `index.html` from `file://`, as `test/launcher-flow.test.mjs` does):

  1. `'what a question's record holds when it is left'` (with `installApiStub`, and `page.clock.install()` before Begin is clicked, as `test/launcher-flow.test.mjs` does): begin a 10-question block; `page.clock.runFor(12_000)`; choose B; `runFor(8_000)`; choose D; click Mark; click Lab Values to open it and again to close it; `runFor(10_000)`; click Next. The last entry of `window.__stubActivity` has `blockId` equal to the stub's block id and `body.items[0]` deep-equal to `{ itemId:'stub-001', rev:5, visits:[[0,30]], answers:[[12,'B'],[20,'D']], marks:[[20,true]], struck:0, highlights:0, note:false, labs:1, calc:0 }`.
  2. `'ending the block sends how it ended'` (stub, clock): after `runFor(45_000)` and End Block, Yes: the last entry's `body.block` deep-equals `{ endedBy:'student', secondsUsed:45 }`.
  3. `'answers save and the block ends when every recording request fails'` (**no stub**: an init script replaces `window.fetch` with a small server kept in the page: `GET /api/exam-session` → `{ session: null }`; `GET /api/block` → `{ blockId: null }`; `POST /api/block` → a block of ten questions shaped as the stub's; `PATCH …/response` → recorded, `{ ok: true }`; `POST …/end` → recorded, `{ results: [], score: { right: 0, total: 10 } }`; `PATCH …/activity` → counted, then rejects with a `TypeError`). Begin, answer B on question 1, Next, answer C on question 2, End Block, Yes. Then: the recorded response bodies deep-equal `[{ itemId:'stub-001', chosen:'B' }, { itemId:'stub-002', chosen:'C' }]`; `/end` was called once; `#blockEnded` is visible and holds `This block has ended.`; the activity address was asked at least once; no `pageerror` fired; no dialog is open.
  4. `'answers save and the block ends when a recording request never answers'`: the same, with the activity address returning a promise that never settles. It waits at most 5000 ms for `#blockEnded`.

- [ ] **Step 2: Run** `node --test test/activity-flow.test.mjs test/unit/exam-screen-page.test.mjs test/sample-flow.test.mjs`. Expected: flow tests 1 and 2 FAIL (`__stubActivity` is empty), 3 and 4 FAIL (the activity address was never asked), the page test FAILS, the sample test passes.

- [ ] **Step 3: Make the edits** in the table, and add the script tag and the npm script.

- [ ] **Step 4: Run the same command.** Expected: all pass.

- [ ] **Step 5: Show that test 4 can fail.** In `js/api.js`, change `flush()` to also wait for `flushActivity()` (`Promise.all(jobs.concat([flushActivity()]))`) and run `node --test test/activity-flow.test.mjs`. Expected: test 4 FAILS waiting for `#blockEnded`. Put the line back and check `git diff js/api.js` shows no trace of it, by reading the diff, then run the file again: 4 pass. Record both results in the commit message.

- [ ] **Step 6: Run every exam-screen tier**

```bash
npm test && npm run test:pixel
```

Expected: all pass, and `git diff --stat docs/student-analytics-design -- reference test/manifest.js test/geometry.test.mjs test/item-geometry.test.mjs test/item-driver.test.mjs test/labs-driver.test.mjs test/panel-geometry.test.mjs test/pixel.test.mjs test/launcher-flow.test.mjs` is empty: no reference file and no expected value of an existing tier changed. If a tier fails, the screen moved: find the cause, do not change what the tier expects.

- [ ] **Step 7: Commit** the files named above: `Record activity: wired in, with answering shown to be untouched`.

---

### Task 6: The rules of a block's review

**Files:**
- Create: `lib/exam/block-review-core.ts`
- Test: `test/unit/block-review-core.test.mjs`

**Interfaces:**
- Consumes: `SLOW_SECONDS`, `ACTIVITY_START`, `AnswerChange` (Task 2); `percentOf` from `report-core.ts`.
- Produces:

```ts
export type ReviewFilter = 'all' | 'wrong' | 'marked' | 'slow' | 'changed';
export const FILTERS: ReviewFilter[]; // in that order
export type BlockQuestion = {
  number: number;
  chosen: string | null; chosenText: string | null;
  answer: string; answerText: string;
  correct: boolean; marked: boolean;
  seconds: number | null;   // null: nothing was recorded for this question
  letters: string[];        // the answers in order; [] when not recorded or incomplete
  changed: boolean; slow: boolean;
  stem: string; options: { label: string; text: string }[];
  figures: { src: string; alt: string }[];
  explanation: string | null;
};
export type BlockReview = { endedAt: string; size: number; correct: number; given: number;
  timed: boolean; recordedFrom: string; questions: BlockQuestion[] };
export type ReviewItem = { id: string; answer: string; stem: string;
  options: { label: string; text: string }[]; media: unknown; explanation: string | null };
export function buildBlockReview(input: {
  block: { item_ids: string[]; size: number; ended_at: string };
  items: ReviewItem[];
  responses: { item_id: string; chosen: string | null; marked: boolean }[];
  activity: { item_id: string; seconds_open: number; answers: AnswerChange[] }[];
}): BlockReview;
export function filterQuestions(questions: BlockQuestion[], filter: ReviewFilter): BlockQuestion[];
export function asFilter(value: unknown): ReviewFilter; // anything unknown is 'all'
export function clock(seconds: number): string;
```

**Rules.**
- `correct` is `chosen !== null && chosen === answer` (the dashboard's rule 2). A question with no response row is not answered and not marked.
- `seconds` is the activity row's `seconds_open`, or `null` with no row. `slow` is `seconds !== null && seconds > 90`.
- The history is **complete** when the last recorded letter equals `chosen` (no entries counts as `null`). When complete, `letters` is the recorded letters with a letter that repeats the one before it left out and cleared entries left out; otherwise `[]`. `changed` is `letters.length > 1`.
- `timed` is whether any question has `seconds !== null`. `recordedFrom` is `ACTIVITY_START`.
- `figures`: `media` may be one object, an array, or `{ items: [...] }`; a figure is kept only if its `src` matches `/^img\/[A-Za-z0-9._-]+$/`, and is given as `/exam/` + `src`.
- A question of the block that is missing from `items`, or whose key is not one of its options, throws `block review: key is incomplete`.
- `filterQuestions`: `wrong` is `!correct` (blanks included); `marked`; `slow`; `changed`; `all` is every question. Order is kept.
- `clock(84) === '1:24'`, `clock(5) === '0:05'`, `clock(600) === '10:00'`, `clock(0) === '0:00'`.

- [ ] **Step 1: Write the failing tests**, each with every expected value written out, in the style of `test/unit/progress-core.test.mjs`. A three-question block `q1, q2, q3` with keys `A, B, C`:

  1. Responses `q1:A`, `q2:D` marked, none for `q3`; no activity. `correct` is `[true, false, false]`, `marked` `[false, true, false]`, `chosen` `['A','D',null]`, `seconds` all `null`, `timed false`, review `correct 1, given 3`, `number` `[1,2,3]`.
  2. Activity `q1: 90 s`, `q2: 91 s`: `slow` is `[false, true, false]`, `timed true`.
  3. `q2` chosen `D`, answers `[[12,'B'],[20,'B'],[40,'D']]`: `letters ['B','D']`, `changed true`. Answers `[[12,'D'],[20,'D']]`: `letters ['D']`, `changed false`. Answers `[[5,'B'],[9,null],[12,'D']]`: `letters ['B','D']`.
  4. Incomplete: chosen `D`, answers `[[12,'B']]`: `letters []`, `changed false`. Chosen `D`, answers `[]` with `seconds_open 40` (a block open before recording, or a second device): `letters []`, `seconds 40`. Chosen `null`, answers `[[12,'B'],[20,null]]`: complete, `letters ['B']`, `changed false`.
  5. Figures: `{ src:'img/q281-rhythm-strip.svg', alt:'A strip' }` gives `[{ src:'/exam/img/q281-rhythm-strip.svg', alt:'A strip' }]`; an array of two gives two; `{ src:'https://x.test/a.png' }`, `{ src:'img/../secret' }` and `null` give `[]`.
  6. `filterQuestions` on test 1's questions: `wrong` gives numbers `[2,3]`, `marked` `[2]`, `all` `[1,2,3]`; on test 2's: `slow` `[2]`; `asFilter('wrong') === 'wrong'`, `asFilter('x') === 'all'`, `asFilter(undefined) === 'all'`.
  7. `clock` as above. A missing item throws; a key that is not an option throws.

- [ ] **Step 2: Run** `node --test test/unit/block-review-core.test.mjs`. Expected: FAIL, no module.

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run again.** Expected: 7 pass.

- [ ] **Step 5: Commit** the two files: `Block review: its rules`.

---

### Task 7: The review page, the list of blocks, and the links

**Files:**
- Create: `lib/exam/block-review.ts`
- Create: `app/dashboard/blocks/[id]/page.tsx`
- Create: `app/dashboard/blocks/page.tsx`
- Modify: `lib/exam/progress-core.ts` (lift rule 4 into an exported function), `lib/exam/progress.ts` (one loader), `app/dashboard/Progress.tsx` (`RecentBlocks`)
- Test: `test/unit/block-review-page.test.mjs`, `test/unit/progress-core.test.mjs` (one test), `test/web/block-review.test.mjs`

**Interfaces:**
- Consumes: Task 6's module; `approvedExplanation` from `lib/exam/explanations.ts`; `REPORTS_START`, `readAll`, `inPieces`, `pageOf` as `lib/exam/review.ts` uses them.
- Produces:
  - `loadBlockReview(db, userId: string, blockId: string): Promise<BlockReview | null>`: `null` unless the id is a UUID and the block is that user's, `mode 'study'`, `status 'ended'`, and started on or after `REPORTS_START`. It reads `items` with the columns `review.ts` reads (the explanation check needs them), `responses` (`item_id, chosen, marked`) and `block_item_activity` (`item_id, seconds_open, answers`), all for that one block.
  - `studyBlockLines(input: { blocks: ProgressBlock[]; answers: AnswerRow[]; items: ItemRow[] }): RecentBlock[]` exported from `progress-core.ts`: every finished study block, newest first (today's rule 4, unchanged). `buildProgress` takes its first `RECENT_LIMIT`.
  - `loadStudyBlocks(db, userId): Promise<RecentBlock[]>` in `progress.ts`: all of them.

**The block's page** (`/dashboard/blocks/[id]`, in the layout and classes of `app/dashboard/exam-days/[id]/review/page.tsx`; `dynamic = 'force-dynamic'`, `robots: { index: false, follow: false }`, title `Study block`):
- Sign-in first: no user redirects to `/login` before any read. A `null` review is `notFound()`.
- A link back to `/dashboard`; the block's date (`LocalTime`); `N of M correct` with the percent when `percentOf` gives one.
- Filter links, plain `<Link>`s to `?show=<filter>` with the count of each: `All`, `Incorrect`, `Marked`, `Over 90 seconds`, `Changed answer`. The last two are left out when `timed` is false. The current one has `aria-current="page"`. A filter with no question says `No questions here.`
- When `timed` is false: `Time on each question is recorded from <date of recordedFrom>.`
- For each question: `Question N`; `Your answer: B. <text>` or `Not answered`; `Correct answer: D. <text>`; one of `Correct`, `Incorrect`, `Not answered`; `Marked` when it was; `Time open: 1:24` when recorded; `Changed answer: B, then D` when `changed`; a `<details>` with the summary `Show the question` holding the stem (split into paragraphs on blank lines), each figure as a plain `<img src alt>`, and the options as a list; then the explanation, or `An explanation is not available for this question.`
- The question is shown from its plain-text form (`stem`, each option's `text`) and its figures. A table drawn on the exam screen appears as its text. Drawing tables here is not in this delivery.

**The list** (`/dashboard/blocks`): every finished study block, newest first, each a link to its page with its date, size and `N of M correct`; an empty list says `No finished study blocks yet.` **`RecentBlocks`**: each row's date becomes a link to that block's page, and under the list one link, `All study blocks`, to `/dashboard/blocks`.

- [ ] **Step 1: Write the failing unit tests.** In `test/unit/progress-core.test.mjs`: with ten finished study blocks, `buildProgress(...).recent` has 8 and equals the first 8 of `studyBlockLines`, which has 10. In `test/unit/block-review-page.test.mjs`, with stand-ins as in `test/unit/explanation-boundaries.test.mjs`. The loader stand-in returns a review built by the real `buildBlockReview`: three questions with keys `A, B, C`; responses `q1:A`, `q2:D` marked, none for `q3`; activity `q1` 90 s, `q2` 91 s with answers `[[12,'B'],[40,'D']]`; `q1`'s option A reads `<script>x</script>`; `q3` has the figure `img/q281-rhythm-strip.svg`. The untimed review is the same with no activity.

  1. With no user the page rejects with `/login` and the database stand-in was never asked.
  2. A `null` review rejects with `not found`.
  3. The rendered page contains `Time open: 1:31`, `Changed answer: B, then D`, `Over 90 seconds`, `&lt;script&gt;x&lt;/script&gt;`, and does not match `/<script/`.
  4. With `searchParams` `{ show: 'wrong' }` the page holds `Question 2` and `Question 3` and not `Question 1`; with `{ show: 'nonsense' }` it holds all three.
  5. With an untimed review the page holds `Time on each question is recorded from` and neither `Over 90 seconds` nor `Changed answer`.
  6. An `<img>` on the page has a `src` beginning `/exam/img/`.

- [ ] **Step 2: Run** `node --test test/unit/block-review-page.test.mjs test/unit/progress-core.test.mjs`. Expected: the new tests FAIL.

- [ ] **Step 3: Implement** the loader, the two pages, the refactor and the links.

- [ ] **Step 4: Run** the same command, then `npx next typegen && npx tsc --noEmit && npm run test:unit`. Expected: all pass.

- [ ] **Step 5: Write the web test** `test/web/block-review.test.mjs`, on the pattern of `test/web/dashboard.test.mjs` (its own two accounts, `firstpass-blockreview-test@mailinator.com` and `firstpass-blockreview-other-test@mailinator.com`; rows written with the service key and removed after; no email sent):

  1. The owner's finished block: `200`; the page holds `Changed answer: B, then D` and `Time open: 1:24` for the rows written.
  2. The other account asking for the same page: `404`.
  3. The owner's block that is still active: `404`, and the body holds none of that block's option texts.
  4. An exam block of the owner: `404`.
  5. `PATCH /api/block/<id>/activity` as the other account: `404`; as the owner on an active block with one valid record: `200`, `{ ok: true, stored: 1 }`, and the row is in `block_item_activity`.
  6. The owner's dashboard holds a link to `/dashboard/blocks/<id>`.
  7. `'in a browser, from the exam screen to the page'`: signed in as the owner on the built site, begin a ten-question block, choose an answer on question 1, wait three seconds, choose another, end the block, open its page from the dashboard: question 1 holds `Changed answer:` and matches `/Time open: 0:0[1-9]/`. This is the only test that runs the whole chain: screen, request, database, page.

  This file needs the migration in the database the web tier uses. It is run in Task 9, after Logan's yes to apply it, with: `npm run build && node --env-file-if-exists=.env.local --test-global-setup=./test/web/global-setup.mjs --test test/web/block-review.test.mjs`. Until then it skips without credentials, as the tier's other files do.

- [ ] **Step 6: Commit** the files named above: `Block review: every finished study block can be opened again`.

---

### Task 8: The privacy page and the documents that would otherwise be untrue

**Files:**
- Modify: `app/privacy/page.tsx`, `test/unit/legal.test.mjs`
- Modify: `README.md` (near line 786), `docs/GO-LIVE.md` (near lines 1054 and 1210)

**Proposed wording, for Logan to approve before it ships.** Under "Your practice record", three lines added to the list:

- `when each question was open and for how long, each change of your answer and of its mark, and when in the block each happened;`
- `how many times you used each tool on a question: answers struck out, highlights, whether you wrote a note, and how often you opened the lab values and the calculator;`
- `how each block ended, by its clock or by you, and how much of its clock was used.`

"What stays in your browser" becomes: `Your notes, your highlights, the answers you struck out and your display settings, along with a working copy of the block you are in, are kept in your browser's storage on your own device. What a note says, which words you highlighted and which answers you struck out are not sent to us. We record only how often you used each tool. Clearing your browser's site data removes them.`

- [ ] **Step 1: Change the test first.** In `test/unit/legal.test.mjs`, rename `'"notes, highlights and struck-out answers are not sent to us" matches the sync code'` to `'"what a note says, which words and which answers are not sent to us" matches the sync code'` and make it hold:
  - the page says `/What a note says, which words you highlighted and which answers you struck out are not sent to us\. We record only how often you used each tool\./`, and the three new lines of the list;
  - `js/api.js` still matches none of `/notes|annotations|strikeouts|highlight/i`, and its `body.<field> =` list is still `['chosen','expectedVersion','marked']`;
  - in `js/activity.js`, every use of `notes`, `annotations` or `strikeouts` is one of exactly three expressions: a `.length` of `strikeouts[id]`, a `.length` of `annotations[id]`, a `!!` of `notes[id]` (count the matches of `/\b(notes|annotations|strikeouts)\b/` and of the three allowed forms: the two numbers are equal, comments included, so the file's comments say "what the student wrote or marked up" and not those three words);
  - the columns of `block_item_activity` in the migrations are exactly `['block_id','item_id','rev','seconds_open','visits','answers','marks','struck','highlights','has_note','lab_opens','calc_opens','updated_at']`, and none is of type `text` but `item_id`;
  - neither new table has a foreign key to `blocks` (Task 1 Step 3 says why), and the migration that creates them also creates trigger `blocks_delete_activity` `after delete on blocks`, whose function deletes from both tables (so "deleted with it" stays true; `test/database/block-activity.test.mjs` proves it on a real database); the tables that hold a user id are still `['blocks','exam_sessions']`.

- [ ] **Step 2: Run** `node --test test/unit/legal.test.mjs`. Expected: that test FAILS on the page's wording.

- [ ] **Step 3: Edit the privacy page** to the wording above, and the three passages in `README.md` and `docs/GO-LIVE.md` that say a study block's score and answer key "are shown once … and are not kept": a finished study block is kept and can be opened again from the dashboard, and time on each question is recorded from the date in `ACTIVITY_START`.

- [ ] **Step 4: Run** `npm run test:unit`. Expected: all pass.

- [ ] **Step 5: Commit** the four files: `Privacy: say what is now recorded, and what still stays in the browser`.

---

### Task 9: Ship (each step that reaches production waits for Logan)

**Files:**
- Modify: `lib/exam/activity-core.ts` (`ACTIVITY_START`), `lib/site/legal.ts` (`effective`)

- [ ] **Step 1: Everything local, once more:** `npm test && npm run test:pixel && npx next typegen && npx tsc --noEmit && npm run build`, and Task 1's database tests. Expected: all pass, no baseline changed.
- [ ] **Step 2: A fresh review of the whole branch** against the spec's "What would make this a failure" list and this plan's Review Focus, by a reviewer that has not seen the work.
- [ ] **Step 3: Ask Logan** for the privacy wording (Task 8). Apply any change he makes to the page and its test.
- [ ] **Step 4: Set the two dates.** `ACTIVITY_START` to an instant a little AFTER the release goes live (the first full hour at least an hour past the expected merge; at the merge it must still be ahead of the clock, or it is moved forward): nothing recorded is shown for a block begun before it, because a block open across the release has a record that begins part-way through (found by the whole-branch review; the earlier "that day's 00:00 UTC" was before the release). `LEGAL.effective` to the day of shipping written as the page writes dates. Run `npm run test:unit`. Commit.
- [ ] **Step 5: Push the branch and open a pull request.** Its description says, by name, which checks ran (GitHub Actions has not been running on this repository; say so if it still is not) and what was not checked: nothing here has been seen signed in on the live site.
- [ ] **Step 6: With Logan's yes, apply the migration** to the live database, before the merge: `npx supabase db push --dry-run`, read that it lists only `20261116000000_block_activity.sql`, then `npx supabase db push`. Applied first, it is inert: nothing calls it yet.
- [ ] **Step 7: Run the web file** from Task 7 step 5. Expected: 7 pass.
- [ ] **Step 8: With Logan's yes, merge.** The privacy page and the recording go out in the same deploy.
- [ ] **Step 9: Check production:** `/privacy` shows the new wording and date, and an unauthenticated `PATCH` to `/api/block/00000000-0000-0000-0000-000000000000/activity` is sent to sign in, not answered `500`. Nobody but Logan signs in on the live site: whether a block sat there after the deploy shows `Time open` on its page is his to look at, and until he has, the report says it has not been seen.

---

## Calls made in this plan that the design left to the builder

- Time is counted in whole seconds of the block's own clock. The second in which the page comes back from hidden or locked is not counted.
- A question's record is stored whole or not at all: one value out of bounds drops that question's record, not the request.
- The server keeps the record with the longer time open (then the higher change count). Two browsers on one block are not merged.
- The review shows the question as text and figures. Tables drawn on the exam screen appear as text on this page.
- The filter labels are `Incorrect`, `Marked`, `Over 90 seconds`, `Changed answer`: what happened, not a judgement.
- A list of all finished study blocks is added, because the dashboard's own list stops at eight.
- A study block from before 2026-11-13 (`REPORTS_START`) has no page, as it has no place on the dashboard: its answers cannot be compared with today's key.
- The plans page is not touched here. The design puts it in the second delivery.
