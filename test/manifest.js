// Which selectors the geometry gate holds to the reference, and how tightly.
// `props` are compared against reference/itd-measure.json.
// `tol` is the pixel tolerance for numeric rect fields.
//   0 => exact; used for fixed geometry
//   1 => sub-pixel rounding on measured text boxes
export const CHROME_SELECTORS = [
  { selector: '#leftnav',                 props: ['w', 'y'],                     tol: 0 },
  { selector: '#leftnav li',              props: ['w', 'h', 'y'],                tol: 0 },
  { selector: '#leftnav li.selected',     props: ['w', 'h', 'y', 'background-color', 'color'], tol: 0 },
  { selector: '#leftnav li .navseq',      props: ['w', 'h'],                     tol: 1 },
  { selector: '#leftnav li.key',          props: ['h'],                          tol: 0 },
  { selector: 'header#InfoPanelFrameID',  props: ['h', 'w', 'background-color'],      tol: { w: 1, h: 0 } },
  { selector: '#TestInfoDiv',             props: ['h', 'border', 'box-shadow'],  tol: 1 },
  { selector: '.ItemQuestionNumber',      props: ['h', 'text-align', 'color'],   tol: 1 },
  { selector: '.BlockQuestionNumber',     props: ['h', 'text-align', 'color'],   tol: 1 },
  { selector: '#Previous',                props: ['x', 'y', 'w', 'h', 'padding', 'opacity'], tol: { x: 1, y: 0, w: 1, h: 0 } },
  { selector: '#Next',                    props: ['x', 'y', 'w', 'h', 'padding'], tol: { x: 1, y: 0, w: 1, h: 0 } },
  { selector: '.cpButtonIcon',            props: ['x', 'y', 'h', 'padding'],     tol: 1 },
  { selector: '.cpButtonText',            props: ['x', 'y', 'h', 'font-family', 'font-size', 'color'], tol: 1 },
  { selector: '#LabValues',               props: ['x', 'y', 'h'],                tol: { x: 1, y: 1, h: 0 } },
  { selector: '#Note',                    props: ['x', 'y', 'h'],                tol: { x: 1, y: 1, h: 0 } },
  { selector: '#Calculator',              props: ['x', 'y', 'h'],                tol: { x: 1, y: 1, h: 0 } },
  { selector: '#Tools',                   props: ['x', 'y', 'h'],                tol: { x: 1, y: 1, h: 0 } },
  // x and y were gated for NOTHING in the header or footer until 2026-11-10,
  // and the Previous / counter / Next group sat 5px right and 2px high, End
  // Block 5px right and 2px low, and the tool buttons 1px left, with this gate
  // green. Position is now held wherever the capture records it.
  { selector: '.navContainer',            props: ['x', 'y', 'w'],                tol: 1 },
  { selector: '#cpRight',                 props: ['x', 'y'],                     tol: 1 },
  { selector: 'footer#ControlPanelFrameID', props: ['h', 'w', 'y', 'background-color'], tol: { w: 1, h: 0, y: 0 } },
  { selector: '#Clock',                   props: ['h', 'y', 'border', 'box-shadow'], tol: 1 },
  { selector: '#block',                   props: ['h', 'font-size', 'color'],    tol: 1 },
  { selector: '#Day',                     props: ['h', 'font-size', 'color'],    tol: 1 },
];

// Deliberately not gated. Printed by the test run so the exclusion is visible.
export const EXCLUDED = [
  { selector: 'html',                      why: 'reference html bg is the driver chrome, not ours' },
  { selector: 'body',                      why: 'sized by viewport, asserts nothing' },
  { selector: '#mainUI',                   why: 'sized by viewport' },
  { selector: '#mainContainer',            why: 'sized by viewport' },
  { selector: '#MainContainerID',          why: 'sized by viewport' },
  { selector: '#ElementDisplayFrameID',    why: 'sized by viewport' },
  { selector: 'iframe#ElementDisplayFrame', why: 'we render the item inline, not in an iframe' },
  { selector: '.navButtons',               why: 'wrapper with no fixed geometry' },
  { selector: '.cpButton',                 why: 'first-match is ambiguous; #Previous/#Next gated instead' },
  { selector: '#cpLeft',                   why: 'zero-sized in the reference capture' },
  { selector: '#No',                       why: 'zero-sized in the reference capture' },
  { selector: '#TestInfo',                 why: 'inner wrapper, parent #TestInfoDiv is gated' },
  { selector: '#TopControlPanelFrameID',   why: 'width is the sum of gated children' },
  { selector: '#TimerDiv',                 why: 'wrapper, #Clock is gated' },
  { selector: '#timerText',                why: 'width follows the formatted time string' },
];
