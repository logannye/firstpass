export type ExamPhase = 'tutorial' | 'block' | 'break' | 'completed' | 'abandoned';
export type ExamAction = 'finish-tutorial' | 'end-block' | 'end-break' | 'abandon';

export interface ExamSessionState {
  id?: string;
  version?: number;
  mode: 'exam';
  phase: ExamPhase;
  blockCount: number;
  blockSize: number;
  blockDurationMs: number;
  dayDurationMs: number;
  tutorialDurationMs: number;
  currentBlockIndex: number;
  completedBlockCount: number;
  breakRemainingMs: number;
  startedAt: string;
  dayDeadlineAt: string;
  phaseStartedAt: string;
  phaseDeadlineAt: string;
  endedAt: string | null;
}

export interface ExamSessionSnapshot {
  sessionId: string | null;
  mode: 'exam';
  phase: ExamPhase;
  version: number;
  block: {
    index: number;
    total: number;
    size: number;
    durationSeconds: number;
    secondsRemaining: number;
    completed: number;
  };
  timing: {
    serverNow: string;
    startedAt: string;
    dayDeadlineAt: string;
    phaseStartedAt: string;
    phaseDeadlineAt: string;
    daySecondsRemaining: number;
    phaseSecondsRemaining: number;
    tutorialSecondsRemaining: number;
    breakSecondsRemaining: number;
  };
}

export const POLICY: Readonly<{
  blockCount: number;
  blockSize: number;
  blockDurationMs: number;
  dayDurationMs: number;
  baseBreakDurationMs: number;
  tutorialDurationMs: number;
}>;
export const ACTIVE_PHASES: readonly ExamPhase[];
export const ACTIONS: readonly ExamAction[];
export function initial(now?: number | string): ExamSessionState;
export function normalize(
  state: ExamSessionState,
  now?: number | string
): { state: ExamSessionState; changed: boolean };
export function transition(
  state: ExamSessionState,
  action: ExamAction,
  now?: number | string
): { state: ExamSessionState; changed: boolean };
export function snapshot(state: ExamSessionState, now?: number | string): ExamSessionSnapshot;
