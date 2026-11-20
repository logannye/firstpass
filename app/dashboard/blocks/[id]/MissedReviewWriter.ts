// Each rendered missed question gets a sequence within this reader. A slow
// earlier request cannot move the saved place backwards, even across pagehide.
import type { MissedReviewState } from '@/lib/exam/missed-review';

export type InitialMissedVisit = { question: number; writer: string | null };

type Place = { question: number; finished: boolean };
type Intent = Place & { sequence: number; version: number };
type Outcome = 'saved' | 'conflict';

export class MissedReviewWriter {
  private state: MissedReviewState | null;
  private writer?: string;
  private sequence = 0;
  private desired: Intent | null = null;
  private pending: Promise<Outcome> | null = null;
  wrote = false;

  constructor(private blockId: string, initial: MissedReviewState | null, visit?: InitialMissedVisit) {
    this.state = initial;
    if (visit?.writer) {
      this.writer = visit.writer;
      this.sequence = 1;
      this.wrote = true;
    }
  }

  move(question: number, finished = false): Promise<Outcome> {
    if (this.desired?.question === question && this.desired.finished === finished) return this.flush();
    if (this.wrote && !this.desired && this.state?.question === question && this.state.finished === finished) return Promise.resolve('saved');
    this.wrote = true;
    this.writer ??= crypto.randomUUID();
    this.desired = { question, finished, version: this.state?.version ?? 0, sequence: ++this.sequence };
    this.pending = null;
    return this.flush();
  }

  flush(): Promise<Outcome> {
    if (this.pending) return this.pending;
    if (!this.desired) return Promise.resolve('saved');
    const intent = this.desired;
    const request = this.send(intent).finally(() => {
      if (this.pending === request) this.pending = null;
    });
    this.pending = request;
    return request;
  }

  private async send(intent: Intent): Promise<Outcome> {
    const response = await fetch(`/api/block/${this.blockId}/missed-review`, {
      method: 'PUT', credentials: 'same-origin', keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...intent, writer: this.writer }),
    });
    if (!response.ok && response.status !== 409) throw new Error('Could not save review progress');
    const { state } = await response.json() as { state: MissedReviewState | null };
    if (state && (!this.state || state.version >= this.state.version)) this.state = state;
    else if (!state && this.desired === intent) this.state = null;
    if (this.desired !== intent) return 'saved';
    // A competing tab owns the newer position. Only a subsequent, deliberate
    // navigation may take it over; never retry this stale intent automatically.
    this.desired = null;
    return response.ok ? 'saved' : 'conflict';
  }
}
