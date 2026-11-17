// Every word a signed-in reader is shown on a public page in place of an
// invitation to sign in or to create an account. They live in one file so
// they can be read, and approved, in one place; the header, the footer, the
// landing page, the guides and the plans page all draw from here.
//
// The rules of docs/POSITIONING.md hold for them: plain, second person, no
// urgency, no numbers. test/unit/viewer.test.mjs holds the list.
export const SIGNED_IN = {
  // The header and the footer.
  nav: 'Dashboard',
  // A button in the body of a page.
  go: 'Go to your dashboard',
  signOut: 'Sign out',
  notYou: 'Not you?',
  // The card on the landing page, where the sign-up form is for a visitor.
  welcome: 'Welcome back',
  // The closing band of the landing page and of every guide.
  nextBlock: 'Your next block starts from your dashboard.',
  // The plans page.
  currentPlan: 'Your current plan',
  haveFull: 'You have full access.',
  seePlan: 'See your plan',
} as const;

// A session can lack an email (the token need not carry one), and the
// sentence has to read as a sentence either way.
export function signedInAs(email: string | null): string {
  return email ? `You are signed in as ${email}.` : 'You are signed in.';
}
