export const BASE_HEDGES = [
  'sorry to bother',
  'just checking in',
  'if that\'s okay',
  'if that makes sense',
  'i think maybe',
  'kind of',
  'sort of',
  'a little',
  'hopefully',
  'actually',
  'basically',
  'maybe',
  'sorry',
  'just',
];

export const BASE_BLAME_PHRASES = [
  'you always',
  'you never',
  'you should have',
  'why didn\'t you',
  'your fault',
  'you failed to',
  'obviously you',
  'as usual',
  'you broke',
];

export const STAGE_301_WORKLOAD_PHRASES = [
  'underwater',
  'swamped',
  'overwhelmed',
  'stressed out',
  'too busy',
  '50-hour',
  'working nonstop',
  'not fair',
  'not my job',
  'violates our process',
  'my team is tired',
  'stop paging us',
  'by myself',
];

export const STAGE_301_PRACTICE_SEQUENCE = [
  {
    step: 1,
    title: 'Reframe 5 executive trade-off briefs',
    detail: 'Replace workload complaints and positional walls with risk-quantified options at 100/100 Executive Poise.',
  },
  {
    step: 2,
    title: 'Master 3 multi-party mediations',
    detail: 'Surface shared interests across conflicting VPs and lock sequenced operating agreements over three turns.',
  },
  {
    step: 3,
    title: 'Publish an SLA & log 5 capstone reps',
    detail: 'Codify a recurring exception into a Rule-of-Three SLA and complete Weeks 6–8 calibration reps.',
  },
];

export const STAGE_101_PRACTICE_SEQUENCE = [
  {
    step: 1,
    title: 'Audit 5 recent messages',
    detail: 'Rewrite passive apologies ("Sorry to bother you, just checking in...") or blunt rejections into clean DESC statements.',
  },
  {
    step: 2,
    title: 'Run 60-second "Spot & Reframe" sprints',
    detail: 'Practice converting high-friction workplace pings into assertive responses under time pressure.',
  },
  {
    step: 3,
    title: 'Complete a 7-day micro-mission',
    detail: 'Deliver one deliberate boundary or "I"-statement per day in low-to-moderate stakes interactions and log the outcome.',
  },
];

export const STAGE_201_PRACTICE_SEQUENCE = [
  {
    step: 1,
    title: 'Pre-draft high-stakes pushback',
    detail: 'Before any meeting involving scope creep, off-cycle demands, or missed commitments, prepare two Conditional Boundary options in advance.',
  },
  {
    step: 2,
    title: 'Conduct multi-turn roleplays',
    detail: 'Rehearse staying composed across three conversational turns when a counterpart pushes back against your initial boundary.',
  },
  {
    step: 3,
    title: 'Execute a 7-Mission Field Lab',
    detail: 'Apply each 201 framework in live stakeholder conversations and record short reflection notes on what shifted the dynamic.',
  },
];

export function getToneLexicon(persona) {
  const hedges = Array.from(new Set([...BASE_HEDGES, ...(persona?.extraHedges || [])]));
  const blamePhrases = Array.from(new Set([...BASE_BLAME_PHRASES, ...(persona?.extraBlamePhrases || [])]));
  return { hedges, blamePhrases };
}
