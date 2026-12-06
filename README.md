# Stance — Assertive Communication Curriculum

An interactive, eight-week assertive communication curriculum and practice workbook built with vanilla HTML, CSS, and ES modules. Designed around role-specific workplace scenarios with live persona switching, URL-synced tracks (`?persona=...`), and per-persona progress saved locally in `localStorage`.

## Personas

Stance ships with two role tracks and is structured so additional personas can be added without modifying UI or state logic:

- **HRBP in Tech** (`hrbp-tech`, default) — Navigating off-cycle comp and promotion exceptions, unlogged termination/PIP requests, calibration pushback, ambiguous re-org rollouts, Finance vs. VP Engineering backfill mediation, Product vs. Legal exit alignment, and People Ops SLAs.
- **EM in Tech** (`em-tech`) — Protecting sprint focus and release reliability, pushing back on late-week scope creep, holding security/test standards without becoming a Process Cop, framing VP trade-offs in ARR and compliance risk, and Growth vs. SRE mediation.

## Curriculum & Interactive Tools

### Main Curriculum (`index.html`)
- **Respect Balance Scale**: Interactive 2D grid (drag or arrow keys) mapping Self-Respect vs. Respect for Others across four quadrants.
- **Stage 1: 101 Foundations (Weeks 1–2)**: Framework explorer (Respect Balance Scale, DESC & "I"-Statements, Broken Record, Fogging, Warm Boundaries), 60-second Spot & Reframe Sprint, live DESC Message Auditor, and 7-Day Micro-Mission Log.
- **Stage 2: 201 Applied (Weeks 3–5)**: Framework explorer (Tension Navigator, A.A.R., SBI-I, Conditional Boundaries, Tactical Labeling, Executive Tone Scanner), live Executive Tone Scanner (hedge and blame detector), 3-Turn Pushback Roleplay, Conditional Boundary Builder, and 7-Mission Field Lab.
- **Stage 3: 301 Mastery (Weeks 6–8)**: Executive Trade-Off Framing comparison, Multi-Party Mediation Canvas, Systemic Guardrails SLA composer, and monthly calibration notes.
- **Progress Summary**: Per-persona completion meter, clipboard summary export, and per-persona progress reset.

### Stage 1 Deep-Dive Workbook (`stage-101.html`)
- **Reflex Calibrator Workbench**: Side-by-side comparison of Passive, Assertive (annotated), and Aggressive responses to high-friction triggers.
- **Posture Phrase Translation Table**: Filterable reference shifting common passive and aggressive reflex phrases into calm Strategic Partner phrasing.
- **Week 1 & Week 2 Explorers**: Interactive clause anatomy, field playbooks, and Turn-2 pushback drills.
- **Practice Studio**: 5-Message Audit Workbench, 8-prompt 60s Sprint Drill, 14-Day Foundations Log, and Readiness Checklist.

### Stage 2 Deep-Dive Workbook (`stage-201.html`)
- **Tension Navigator Workbench**: Classifies high-stakes cross-team scenarios (Competing Trade-Offs, Emotional Urgency, Repeated Behavior Gap, Multi-Turn Pressure) and compares Passive Concession, Assertive 201 Moves (annotated), and Defensive Walls.
- **Executive Language & De-escalation Shifts**: Filterable reference removing authority-leaking hedges and defensive blame phrases.
- **Weeks 3–4 & Week 5 Explorers**: Interactive move anatomy and playbooks for Tension Navigator, A.A.R., Tactical Labeling, Conditional Boundaries, and SBI-I, plus Week 5 3-Turn Pushback Architecture, Executive Written Poise, and Pre-Draft Protocol drills.
- **Practice Studio**: 5-Scenario Pre-Draft Workbench with live Executive Tone Scanner, 3-scenario 3-Turn Pushback Simulator with mastery tracking, 3-Week Field Lab (Weeks 3–4 synced + Week 5 multi-turn reps), and Stage 2 Readiness Checklist.

### Stage 3 Deep-Dive Workbook (`stage-301.html`)
- **Upward Alignment Workbench**: Compares passive deferral, Stage 301 strategic framing (annotated with Business Risk, Opportunity Cost / Interest Bridge, and Executive Decision Ask), and workload/policy walls across executive scenarios.
- **Executive Framing & Mediation Shifts**: Filterable reference converting workload defense traps and positional standoffs into quantified business risk and shared-interest framing.
- **Weeks 6–7 & Week 8 Explorers**: Interactive move anatomy and playbooks for Executive Trade-Off Framing, Multi-Party Mediation, Executive Decision Briefs, and Managing Up Without Friction, plus Week 8 Rule-of-Three SLAs, Neutral Triad Facilitation, and Monthly Assertiveness Calibration drills.
- **Mastery Studio**: 5-Case Executive Brief Workbench with live Poise & Workload-Defense checking, 3-Scenario 3-Party Mediation Simulator with mastery tracking, Rule-of-Three SLA Studio, synced Weeks 6–8 Mastery Log & Monthly Calibration Note, and Stage 3 Readiness Checklist.

## Project Structure

```text
.
├── index.html                  # Eight-week curriculum overview & interactive labs
├── stage-101.html              # Stage 1 (Weeks 1-2) deep-dive workbook
├── stage-201.html              # Stage 2 (Weeks 3-5) deep-dive workbook
├── stage-301.html              # Stage 3 (Weeks 6-8) deep-dive workbook
├── styles.css                  # Shared design system, layout, and responsive styles
├── app.js                      # Controller for index.html
├── stage101.js                 # Controller for stage-101.html
├── stage201.js                 # Controller for stage-201.html
├── stage301.js                 # Controller for stage-301.html
├── assets/                     # Editorial photography/illustrations
└── src/
    ├── core-curriculum.js      # Shared hedge/blame/workload lexicons and practice sequences
    ├── store.js                # localStorage persistence (v2) & ?persona= URL sync
    ├── ui-helpers.js           # DOM, tab keyboard nav, and persona switcher helpers
    └── personas/
        ├── index.js            # Persona registry (PERSONAS, DEFAULT_PERSONA_ID)
        ├── hrbp-tech.js        # HRBP in Tech persona pack
        ├── em-tech.js          # EM in Tech persona pack
        ├── stage201-hrbp-tech.js # HRBP Stage 2 deep-dive module
        ├── stage201-em-tech.js   # EM Stage 2 deep-dive module
        ├── stage301-hrbp-tech.js # HRBP Stage 3 deep-dive module
        └── stage301-em-tech.js   # EM Stage 3 deep-dive module
```

## Running Locally

Because the app uses native ES modules (`<script type="module">`), serve the directory over HTTP rather than opening the HTML files directly via `file://`:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` (or `http://localhost:8080/?persona=em-tech` to jump directly to the EM track).

## Adding a New Persona

1. Create a new module in `src/personas/<persona-id>.js` exporting a persona object matching the schema in `src/personas/hrbp-tech.js` or `src/personas/em-tech.js`.
2. Import and register it in `PERSONAS` inside `src/personas/index.js`.

All switchers, URL query parameters, tone lexicons, and per-persona `localStorage` buckets (`stance_assertive_comms_v2`) will pick it up automatically.

## Persistence & Migration

- Progress is stored locally under `stance_assertive_comms_v2` keyed by persona ID (`byPersona[personaId]`).
- Existing data from the legacy `stance_assertive_comms_v1` key is automatically migrated into `byPersona['em-tech']` on first load.
