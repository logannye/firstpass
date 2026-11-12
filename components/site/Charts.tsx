import facts from '@/lib/site/bank-facts.json';

// Published share of the exam (the shaded band) against the bank's own share
// (the dot and the figure beside it), one row per organ system. Numbers come
// from lib/site/bank-facts.json, which test/unit/site-facts.test.mjs holds to
// the bank and the specification. The chart shows shares and never counts: how
// many questions the bank holds changes with every release and is not what a
// visitor needs to know, and the same test keeps counts off every page.
const SCALE = 18; // percent at the right edge of the track

export function BlueprintChart() {
  const pct = (n: number) => `${(n / SCALE) * 100}%`;
  return (
    <figure>
      <table className="w-full border-collapse text-[0.9375rem]">
        <caption className="sr-only">
          Share of the firstpass bank from each organ system, against the published share of Step 1
        </caption>
        <thead className="sr-only">
          <tr><th>System</th><th>Published share</th><th>Share of the bank</th></tr>
        </thead>
        <tbody>
          {facts.systems.map((s) => {
            const share = (s.count / facts.total) * 100;
            return (
              <tr key={s.key} className="border-b border-rule last:border-0">
                <th scope="row" className="w-[46%] py-2.5 pr-3 text-left font-normal leading-snug text-ink sm:w-[40%]">
                  {s.label}
                </th>
                <td className="py-2.5">
                  <span className="sr-only">{s.min} to {s.max} percent of the exam</span>
                  <span aria-hidden="true" className="relative block h-3 rounded-full bg-white ring-1 ring-rule">
                    <span
                      className="absolute inset-y-0 rounded-full bg-chrome/20"
                      style={{ left: pct(s.min), width: pct(s.max - s.min) }}
                    />
                    <span
                      className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-chrome"
                      style={{ left: pct(share) }}
                    />
                  </span>
                </td>
                <td className="w-12 py-2.5 pl-3 text-right tabular-nums text-muted">{Math.round(share)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <figcaption className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-3 w-8 rounded-full bg-chrome/20" />
          Published share of Step 1
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-chrome" />
          Share of the firstpass bank
        </span>
      </figcaption>
    </figure>
  );
}

// The exam day to scale: 5 + 14 x 30 + 55 = 480 minutes. `perBlock` is what a
// block holds. An exam day on firstpass deals 20 questions to every block,
// which is what the landing page describes; the exam's own rule is "up to 20",
// which is what the page about the test day has to say.
export function DayRuler({ perBlock = '20 questions' }: { perBlock?: string }) {
  const blocks = Array.from({ length: 14 }, (_, i) => i + 1);
  return (
    <figure>
      <div
        role="img"
        aria-label="An eight-hour exam day to scale: a five-minute tutorial, fourteen 30-minute blocks, and 55 minutes of break time"
        className="flex h-14 w-full overflow-hidden rounded-md ring-1 ring-chrome"
      >
        <span style={{ flex: 5 }} className="bg-chrome/45" />
        {blocks.map((n) => (
          <span
            key={n}
            style={{ flex: 30 }}
            className="grid place-items-center border-l border-white/70 bg-chrome text-xs font-semibold tabular-nums text-white"
          >
            <span className="hidden sm:inline">{n}</span>
          </span>
        ))}
        <span
          style={{ flex: 55, backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 6px, rgb(0 73 118 / 0.28) 6px 7px)' }}
          className="border-l border-chrome bg-white"
        />
      </div>
      <figcaption className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1 text-sm text-muted sm:grid-cols-3">
        <span><strong className="font-semibold text-ink">5 minutes</strong> optional tutorial</span>
        <span><strong className="font-semibold text-ink">14 blocks</strong> of {perBlock}, 30 minutes each</span>
        <span className="sm:text-right"><strong className="font-semibold text-ink">55 minutes</strong> of break time, spent between blocks</span>
      </figcaption>
    </figure>
  );
}
