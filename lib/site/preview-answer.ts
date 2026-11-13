// One question's answer and its strikeouts, as the working sample of the exam
// screen keeps them (components/site/ExamPreview.tsx, on the landing page and
// on /step-1-exam-screen).
//
// THE RULE IS THE EXAM'S: THE CHOSEN ANSWER IS NEVER STRUCK OUT.
//   - Choosing a struck-out answer removes its strikeout. The USMLE's Step 1
//     tutorial says so in words.
//   - The other strikeouts stay, and the strikeout control does nothing on
//     the answer that is chosen. The tutorial says neither. Both were tried
//     in the USMLE's own tutorial software on 2026-11-12 (reached from
//     usmle.org's Step 1 materials page, USMLE_STEP1_MATERIALS in
//     lib/site/guides.ts): choosing one of two struck-out answers left the
//     other struck out; with an answer chosen, its strikeout button and a
//     right click on it both left it chosen and not struck out; and striking
//     out another answer left the choice alone.
//
// As first built, the sample did the opposite on both counts: a struck-out
// answer could not be chosen, and striking out the chosen answer un-chose it.
// Both pages introduce the sample as the exam screen, working, so do not
// "tidy" it back: an answer that can be chosen while it is crossed out, and a
// strikeout button that does nothing on the chosen answer, are the exam and
// not a slip.
//
// Plain functions, with no React in them, so that test/unit/ can hold the
// rule (preview-answer.test.mjs) where the built site is not run.
// test/web/exam-preview.test.mjs drives the sample itself.

export type PreviewAnswer = {
  readonly chosen: string | null;
  readonly struck: readonly string[];
};

export const UNANSWERED: PreviewAnswer = { chosen: null, struck: [] };

export function chooseAnswer(answer: PreviewAnswer, letter: string): PreviewAnswer {
  return { chosen: letter, struck: answer.struck.filter((l) => l !== letter) };
}

export function toggleStrikeout(answer: PreviewAnswer, letter: string): PreviewAnswer {
  if (answer.chosen === letter) return answer;
  return {
    chosen: answer.chosen,
    struck: answer.struck.includes(letter) ? answer.struck.filter((l) => l !== letter) : [...answer.struck, letter],
  };
}
