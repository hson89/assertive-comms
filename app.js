import {
  STAGE_101_PRACTICE_SEQUENCE,
  STAGE_201_PRACTICE_SEQUENCE,
  getToneLexicon,
} from './src/core-curriculum.js';
import { PERSONAS, getPersonaById } from './src/personas/index.js';
import {
  STORAGE_KEY,
  resolveInitialPersonaId,
  setActivePersonaId,
  getPersonaState,
  resetPersonaState,
  saveStore,
  reloadStoreFromStorage,
} from './src/store.js';
import {
  el,
  escapeRegex,
  copyToClipboard,
  setupHeaderAndNav,
  setupTabKeyboardNav,
  setSelectedTab,
  mountPersonaSwitchers,
  renderSiteFooter,
  syncPersonaLinks,
} from './src/ui-helpers.js';

let activePersona = getPersonaById(resolveInitialPersonaId());
let syncPersonaSwitchers = () => {};
let activeRoadmapStageIdx = 0;

// Shared interactive state preserved or cleanly reset across persona switches
let posX = 80;
let posY = 80;
let active101FwId = null;
let active201FwId = null;

// Sprint 101 state
let sprintSecondsLeft = 60;
let sprintTimerId = null;
let sprintPromptIdx = 0;

// Tone scanner state
let activeToneLexicon = getToneLexicon(activePersona);
let toneMasterRegex = null;

// Roleplay state
let activeRoleplayScenario = activePersona.stage201.roleplayScenarios[0];
let roleplayTurnIndex = 0;
let roleplayScore = 0;

// Track last loaded DESC sample so switching personas clears stale example text without wiping custom user edits
let lastLoadedDescSample = null;

// Static render hooks initialized once in init()
let renderBalanceAt = () => {};
let updateDescAudit = () => {};
let scanToneText = () => {};
let applyToneSample = () => {};
let renderRoleplayTurn = () => {};
let updateConditionalPreview = () => {};
let applyGuardrailPreset = () => {};
let renderSprintPrompt = () => {};
let stopSprintTimer = () => {};

/* Respect Balance Scale (Hero Interactive Stage) */
function bindBalanceScaleOnce() {
  const plane = document.getElementById('balance-plane');
  const handle = document.getElementById('balance-handle');
  const presets = document.getElementById('stance-presets');
  const metaEl = document.getElementById('readout-meta');
  const titleEl = document.getElementById('readout-title');
  const summaryEl = document.getElementById('readout-summary');
  const promptEl = document.getElementById('readout-prompt');
  const replyEl = document.getElementById('readout-reply');
  const signalsEl = document.getElementById('readout-signals');

  let dragging = false;

  function resolveQuadrant(x, y) {
    if (x >= 50 && y >= 50) return 'assertive';
    if (x < 50 && y >= 50) return 'passive';
    if (x >= 50 && y < 50) return 'aggressive';
    return 'passive-aggressive';
  }

  renderBalanceAt = (x, y) => {
    posX = Math.max(8, Math.min(92, x));
    posY = Math.max(8, Math.min(92, y));
    const qKey = resolveQuadrant(posX, posY);
    const data = activePersona.balanceQuadrants[qKey];

    handle.style.left = `${posX}%`;
    handle.style.top = `${100 - posY}%`;
    handle.className = `balance-handle ${data.toneClass}`;
    handle.setAttribute(
      'aria-valuetext',
      `${data.label}, ${data.archetype}: Self-Respect ${data.selfRespect}, Respect for Others ${data.otherRespect}`
    );

    const presetTabs = Array.from(presets.querySelectorAll('[role="tab"]'));
    presetTabs.forEach((tab) => {
      tab.setAttribute('aria-selected', tab.dataset.stance === qKey ? 'true' : 'false');
    });

    metaEl.className = `readout-meta ${data.toneClass}`;
    metaEl.textContent = `${data.label} (${data.archetype}) · Self-Respect: ${data.selfRespect} · Other-Respect: ${data.otherRespect}`;
    titleEl.textContent = `${data.label} posture`;
    summaryEl.textContent = data.summary;
    promptEl.textContent = `Request: ${data.prompt}`;
    replyEl.textContent = data.reply;
    signalsEl.textContent = `Signals: ${data.signals}`;
  };

  function updateFromPointer(clientX, clientY) {
    const rect = plane.getBoundingClientRect();
    const xPct = ((clientX - rect.left) / rect.width) * 100;
    const yPct = 100 - ((clientY - rect.top) / rect.height) * 100;
    renderBalanceAt(xPct, yPct);
  }

  plane.addEventListener('pointerdown', (e) => {
    dragging = true;
    plane.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  });

  plane.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    updateFromPointer(e.clientX, e.clientY);
  });

  plane.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    plane.releasePointerCapture(e.pointerId);
  });

  handle.addEventListener('keydown', (e) => {
    const step = 12;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      renderBalanceAt(posX + step, posY);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      renderBalanceAt(posX - step, posY);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      renderBalanceAt(posX, posY + step);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      renderBalanceAt(posX, posY - step);
    }
  });

  setupTabKeyboardNav(presets, (tab) => {
    const q = activePersona.balanceQuadrants[tab.dataset.stance];
    if (q) renderBalanceAt(q.x, q.y);
  });
}

/* Stage 101 Static Lab Listeners */
function bindStage101StaticOnce() {
  const labTabs = document.getElementById('stage101-lab-tabs');
  const panes = {
    sprint: document.getElementById('lab-101-sprint'),
    auditor: document.getElementById('lab-101-auditor'),
    missions: document.getElementById('lab-101-missions'),
  };

  setupTabKeyboardNav(labTabs, (tab) => {
    Object.entries(panes).forEach(([key, pane]) => {
      pane.hidden = key !== tab.dataset.lab;
    });
  });

  // Sprint Tool
  const timerDisplay = document.getElementById('sprint-timer-display');
  const startBtn = document.getElementById('sprint-start-btn');
  const nextBtn = document.getElementById('sprint-next-btn');
  const resetBtn = document.getElementById('sprint-reset-btn');
  const promptContainer = document.getElementById('sprint-prompt-container');

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  stopSprintTimer = (resetClock = false) => {
    if (sprintTimerId !== null) {
      clearInterval(sprintTimerId);
      sprintTimerId = null;
    }
    if (resetClock) {
      sprintSecondsLeft = 60;
      timerDisplay.textContent = formatTimer(sprintSecondsLeft);
      startBtn.textContent = 'Start 60s sprint';
    } else {
      startBtn.textContent = sprintSecondsLeft === 60 ? 'Start 60s sprint' : 'Resume sprint';
    }
  };

  renderSprintPrompt = () => {
    const prompts = activePersona.stage101.sprintPrompts;
    const item = prompts[sprintPromptIdx % prompts.length];
    promptContainer.innerHTML = '';

    promptContainer.appendChild(
      el('div', 'sprint-ping-meta', `Prompt ${sprintPromptIdx + 1} of ${prompts.length} · ${item.sender} · ${item.context}`)
    );
    promptContainer.appendChild(el('p', 'sprint-ping-message', item.message));

    const choicesWrap = el('div', 'choice-list');
    const feedbackBox = el('div', 'choice-feedback');
    feedbackBox.hidden = true;

    item.choices.forEach((choice) => {
      const btn = el('button', 'choice-btn', choice.text);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        choicesWrap.querySelectorAll('.choice-btn').forEach((b) => {
          b.classList.remove('is-correct', 'is-incorrect');
        });
        btn.classList.add(choice.isBest ? 'is-correct' : 'is-incorrect');
        feedbackBox.hidden = false;
        feedbackBox.textContent = `${choice.style} stance: ${choice.feedback}`;
      });
      choicesWrap.appendChild(btn);
    });

    promptContainer.append(choicesWrap, feedbackBox);
  };

  startBtn.addEventListener('click', () => {
    if (sprintTimerId !== null) {
      stopSprintTimer(false);
      return;
    }
    if (sprintSecondsLeft <= 0) sprintSecondsLeft = 60;
    startBtn.textContent = 'Pause sprint';
    sprintTimerId = setInterval(() => {
      sprintSecondsLeft -= 1;
      timerDisplay.textContent = formatTimer(Math.max(0, sprintSecondsLeft));
      if (sprintSecondsLeft <= 0) {
        stopSprintTimer(false);
        startBtn.textContent = 'Time up (restart)';
      }
    }, 1000);
  });

  resetBtn.addEventListener('click', () => {
    stopSprintTimer(true);
    renderSprintPrompt();
  });

  nextBtn.addEventListener('click', () => {
    const prompts = activePersona.stage101.sprintPrompts;
    sprintPromptIdx = (sprintPromptIdx + 1) % prompts.length;
    renderSprintPrompt();
  });

  // DESC Auditor
  const inputD = document.getElementById('desc-d');
  const inputE = document.getElementById('desc-e');
  const inputS = document.getElementById('desc-s');
  const inputC = document.getElementById('desc-c');
  const previewText = document.getElementById('desc-preview-text');
  const statusEl = document.getElementById('desc-audit-status');
  const warningsEl = document.getElementById('desc-audit-warnings');
  const copyBtn = document.getElementById('desc-copy-btn');
  const sampleBtn = document.getElementById('desc-sample-btn');

  updateDescAudit = () => {
    const parts = [inputD.value.trim(), inputE.value.trim(), inputS.value.trim(), inputC.value.trim()].filter(Boolean);
    const assembled = parts.join(' ');
    previewText.textContent = assembled || 'Fill in the four DESC fields to preview a clean, blame-free boundary message.';

    if (!assembled) {
      statusEl.textContent = 'Ready to check';
      statusEl.style.color = '';
      warningsEl.textContent = '';
      return;
    }

    const lower = assembled.toLowerCase();
    const lexicon = getToneLexicon(activePersona);
    const foundBlame = lexicon.blamePhrases.filter((p) => lower.includes(p));
    const foundHedges = lexicon.hedges.filter((h) => new RegExp(`\\b${escapeRegex(h)}\\b`, 'i').test(lower));

    if (foundBlame.length === 0 && foundHedges.length === 0) {
      statusEl.textContent = 'Clean DESC tone';
      statusEl.style.color = 'var(--sem-assertive)';
      warningsEl.textContent = 'Zero blame phrases or confidence-eroding hedges detected.';
    } else {
      statusEl.textContent = 'Needs tightening';
      statusEl.style.color = 'var(--sem-passive)';
      const notes = [];
      if (foundBlame.length) notes.push(`Remove blame words: ${foundBlame.join(', ')}`);
      if (foundHedges.length) notes.push(`Cut hedges: ${foundHedges.join(', ')}`);
      warningsEl.textContent = notes.join(' | ');
    }
  };

  [inputD, inputE, inputS, inputC].forEach((input) => input.addEventListener('input', updateDescAudit));

  sampleBtn.addEventListener('click', () => {
    const sample = activePersona.stage101.descExample;
    inputD.value = sample.d;
    inputE.value = sample.e;
    inputS.value = sample.s;
    inputC.value = sample.c;
    lastLoadedDescSample = { ...sample };
    updateDescAudit();
  });

  copyBtn.addEventListener('click', () => {
    if (previewText.textContent.trim()) {
      copyToClipboard(previewText.textContent, copyBtn, 'Copy DESC message');
    }
  });
}

/* Stage 201 Static Lab Listeners */
function bindStage201StaticOnce() {
  const labTabs = document.getElementById('stage201-lab-tabs');
  const panes = {
    scanner: document.getElementById('lab-201-scanner'),
    roleplay: document.getElementById('lab-201-roleplay'),
    conditional: document.getElementById('lab-201-conditional'),
  };

  setupTabKeyboardNav(labTabs, (tab) => {
    Object.entries(panes).forEach(([key, pane]) => {
      pane.hidden = key !== tab.dataset.lab;
    });
  });

  // Tone Scanner
  const selectEl = document.getElementById('tone-sample-select');
  const textarea = document.getElementById('tone-scanner-input');
  const hintEl = document.getElementById('tone-rewrite-hint');
  const scoreEl = document.getElementById('tone-score-value');
  const highlightBox = document.getElementById('tone-highlight-box');
  const findingsEl = document.getElementById('tone-findings');

  scanToneText = () => {
    const text = textarea.value;
    highlightBox.innerHTML = '';

    if (!text.trim()) {
      scoreEl.textContent = '100 / 100';
      findingsEl.textContent = 'Enter or select a draft above to inspect hedges and blame phrases.';
      return;
    }

    let lastIndex = 0;
    let hedgeCount = 0;
    let blameCount = 0;
    const hedgeHits = new Set();
    const blameHits = new Set();

    toneMasterRegex.lastIndex = 0;
    let match;
    while ((match = toneMasterRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        highlightBox.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const matchedStr = match[0];
      const lower = matchedStr.toLowerCase();
      const isBlame = activeToneLexicon.blamePhrases.some((b) => b === lower);

      const mark = document.createElement('mark');
      mark.className = isBlame ? 'tone-blame' : 'tone-hedge';
      mark.textContent = matchedStr;
      highlightBox.appendChild(mark);

      if (isBlame) {
        blameCount += 1;
        blameHits.add(lower);
      } else {
        hedgeCount += 1;
        hedgeHits.add(lower);
      }

      lastIndex = match.index + matchedStr.length;
    }

    if (lastIndex < text.length) {
      highlightBox.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    const score = Math.max(0, 100 - hedgeCount * 9 - blameCount * 15);
    scoreEl.textContent = `${score} / 100`;

    if (hedgeCount === 0 && blameCount === 0) {
      findingsEl.textContent = 'Clean executive tone: zero confidence hedges or blame phrases detected.';
    } else {
      const parts = [];
      if (hedgeCount > 0) parts.push(`${hedgeCount} hedge(s): ${Array.from(hedgeHits).join(', ')}`);
      if (blameCount > 0) parts.push(`${blameCount} blame phrase(s): ${Array.from(blameHits).join(', ')}`);
      findingsEl.textContent = parts.join(' | ');
    }
  };

  applyToneSample = (id) => {
    const samples = activePersona.stage201.toneSamples;
    const sample = samples.find((s) => s.id === id) || samples[0];
    textarea.value = sample.text;
    hintEl.textContent = `Rewrite cue: ${sample.rewriteHint}`;
    scanToneText();
  };

  selectEl.addEventListener('change', () => applyToneSample(selectEl.value));
  textarea.addEventListener('input', () => {
    hintEl.textContent = 'Tip: Replace filler words ("just", "maybe") with clear dates and swap "you always/never" for neutral timestamps.';
    scanToneText();
  });

  // Roleplay
  const turnIndicator = document.getElementById('roleplay-turn-indicator');
  const resetBtn = document.getElementById('roleplay-reset-btn');
  const stageEl = document.getElementById('roleplay-stage');

  renderRoleplayTurn = () => {
    stageEl.innerHTML = '';

    if (roleplayTurnIndex >= activeRoleplayScenario.turns.length) {
      turnIndicator.textContent = 'Completed (3 of 3)';
      const summary = el('div');
      summary.appendChild(el('h3', '', `Roleplay complete with ${activeRoleplayScenario.counterpart}`));
      const rating = roleplayScore >= 5
        ? 'High composure and partnership'
        : roleplayScore >= 2
          ? 'Mixed alignment, tighten pushback options'
          : 'Boundary slipped or triggered defensiveness';
      summary.appendChild(el('p', 'framework-summary', `Composure score: ${roleplayScore} / 6 (${rating}). Restart or switch scenarios above to practice another angle.`));
      stageEl.appendChild(summary);
      return;
    }

    const turn = activeRoleplayScenario.turns[roleplayTurnIndex];
    turnIndicator.textContent = `Turn ${roleplayTurnIndex + 1} of ${activeRoleplayScenario.turns.length}`;

    stageEl.appendChild(el('div', 'sprint-ping-meta', `${activeRoleplayScenario.counterpart}`));
    stageEl.appendChild(el('p', 'roleplay-counterpart-msg', turn.prompt));

    const choicesWrap = el('div', 'choice-list');
    const feedbackBox = el('div', 'choice-feedback');
    feedbackBox.hidden = true;

    const advanceBtn = el('button', 'btn-primary', roleplayTurnIndex < 2 ? 'Continue to next turn' : 'Finish roleplay');
    advanceBtn.type = 'button';
    advanceBtn.hidden = true;
    advanceBtn.style.marginTop = '1rem';

    let picked = false;

    turn.options.forEach((opt) => {
      const btn = el('button', 'choice-btn');
      btn.type = 'button';
      const labelSpan = el('strong', '', `${opt.label}: `);
      btn.append(labelSpan, document.createTextNode(opt.reply));

      btn.addEventListener('click', () => {
        if (picked) return;
        picked = true;
        roleplayScore += opt.scoreDelta;
        btn.classList.add(opt.scoreDelta >= 2 ? 'is-correct' : 'is-incorrect');
        feedbackBox.hidden = false;
        feedbackBox.textContent = opt.outcome;
        advanceBtn.hidden = false;
      });
      choicesWrap.appendChild(btn);
    });

    advanceBtn.addEventListener('click', () => {
      roleplayTurnIndex += 1;
      renderRoleplayTurn();
    });

    stageEl.append(choicesWrap, feedbackBox, advanceBtn);
  };

  resetBtn.addEventListener('click', () => {
    roleplayTurnIndex = 0;
    roleplayScore = 0;
    renderRoleplayTurn();
  });

  // Conditional Boundary Builder
  const ackInput = document.getElementById('cond-ack');
  const optAInput = document.getElementById('cond-opt-a');
  const optBInput = document.getElementById('cond-opt-b');
  const preview = document.getElementById('cond-preview-text');
  const copyBtn = document.getElementById('cond-copy-btn');

  updateConditionalPreview = () => {
    const ack = ackInput.value.trim();
    const a = optAInput.value.trim();
    const b = optBInput.value.trim();
    preview.textContent = `${ack} We can make this work in two ways: Option A, ${a}; or Option B, ${b}. Which trade-off works better for your team?`;
  };

  [ackInput, optAInput, optBInput].forEach((inp) => inp.addEventListener('input', updateConditionalPreview));
  copyBtn.addEventListener('click', () => {
    copyToClipboard(preview.textContent, copyBtn, 'Copy conditional boundary');
  });
}

/* Stage 301 Static Lab Listeners */
function bindStage301StaticOnce() {
  const labTabs = document.getElementById('stage301-lab-tabs');
  const panes = {
    escalation: document.getElementById('lab-301-escalation'),
    mediation: document.getElementById('lab-301-mediation'),
    guardrails: document.getElementById('lab-301-guardrails'),
  };

  setupTabKeyboardNav(labTabs, (tab) => {
    Object.entries(panes).forEach(([key, pane]) => {
      pane.hidden = key !== tab.dataset.lab;
    });
  });

  const presetSelect = document.getElementById('guardrail-preset');
  const triggerInput = document.getElementById('guardrail-trigger');
  const ruleInput = document.getElementById('guardrail-rule');
  const ownerInput = document.getElementById('guardrail-owner');
  const copyBtn = document.getElementById('guardrail-copy-btn');

  applyGuardrailPreset = (id) => {
    const templates = activePersona.stage301.guardrailTemplates;
    const t = templates.find((item) => item.id === id) || templates[0];
    triggerInput.value = t.trigger;
    ruleInput.value = t.rule;
    ownerInput.value = t.owner;
  };

  presetSelect.addEventListener('change', () => applyGuardrailPreset(presetSelect.value));

  copyBtn.addEventListener('click', () => {
    const selectedName = presetSelect.options[presetSelect.selectedIndex]?.text || 'Operating Agreement';
    const text = `Operating Agreement: ${selectedName}\nTrigger: ${triggerInput.value.trim()}\nRule & Trade-Off: ${ruleInput.value.trim()}\nOwners: ${ownerInput.value.trim()}`;
    copyToClipboard(text, copyBtn, 'Copy operating agreement');
  });

  const noteArea = document.getElementById('monthly-calibration-note');
  noteArea.addEventListener('input', () => {
    const state = getPersonaState(activePersona.id);
    state.monthlyNote301 = noteArea.value;
    saveStore();
    updateAllProgressUI();
  });
}

/* Global Export & Reset Static Listeners */
function bindExportAndResetOnce() {
  const exportBtn = document.getElementById('export-summary-btn');
  const resetBtn = document.getElementById('reset-progress-btn');
  const feedbackEl = document.getElementById('export-feedback');

  exportBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    const lines = [`Assertive Communication Practice Summary (${activePersona.name})`, ''];

    lines.push('Stage 1 (101 Foundations) Micro-Missions:');
    activePersona.stage101.microMissions.forEach((m, i) => {
      const key = `m101-${i + 1}`;
      const mark = state.missions101[key] ? '[x]' : '[ ]';
      const note = state.notes101[key] ? ` | Note: ${state.notes101[key]}` : '';
      lines.push(`${mark} ${m.day}: ${m.title}${note}`);
    });

    lines.push('', 'Stage 2 (201 Applied) Field Lab:');
    activePersona.stage201.fieldLabMissions.forEach((m) => {
      const mark = state.fieldLab201[m.id] ? '[x]' : '[ ]';
      const note = state.notes201[m.id] ? ` | Note: ${state.notes201[m.id]}` : '';
      lines.push(`${mark} ${m.framework}: ${m.task}${note}`);
    });

    lines.push('', 'Stage 3 (301 Mastery):');
    activePersona.stage301.practiceSequence.forEach((item) => {
      const mark = state.checks301[item.id] ? '[x]' : '[ ]';
      lines.push(`${mark} ${item.title}`);
    });
    if (state.monthlyNote301) {
      lines.push(`Monthly Calibration Note: ${state.monthlyNote301}`);
    }

    const summaryText = lines.join('\n');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summaryText).then(() => {
        feedbackEl.textContent = `${activePersona.name} practice summary copied to clipboard.`;
      });
    } else {
      feedbackEl.textContent = 'Summary generated in browser state.';
    }
  });

  resetBtn.addEventListener('click', () => {
    resetPersonaState(activePersona.id);
    renderPersonaChecklistsAndNotes(activePersona);
    updateAllProgressUI();
    feedbackEl.textContent = `Saved progress cleared for ${activePersona.name}.`;
  });
}

/* Dynamic Persona Rendering */
const ROADMAP_MEDALLION_CENTERS = [160, 480, 800];
const ROADMAP_STAGE_META = [
  { href: 'stage-101.html', sectionLabel: 'Jump to Stage 1 section', deepLabel: 'Open full Stage 1 curriculum', ringStroke: '#0D7A5F', stageClass: '' },
  { href: 'stage-201.html', sectionLabel: 'Jump to Stage 2 section', deepLabel: 'Open full Stage 2 curriculum', ringStroke: '#0E6BA8', stageClass: 'is-stage-2' },
  { href: 'stage-301.html', sectionLabel: 'Jump to Stage 3 section', deepLabel: 'Open full Stage 3 curriculum', ringStroke: '#B45309', stageClass: 'is-stage-3' },
];

function prepSvgPath(pathEl) {
  if (!pathEl || typeof pathEl.getTotalLength !== 'function') return 0;
  const len = pathEl.getTotalLength();
  pathEl.style.strokeDasharray = `${len} ${len}`;
  return len;
}

function setSvgPathDrawn(id, drawn) {
  const pathEl = document.getElementById(id);
  if (!pathEl) return;
  const len = prepSvgPath(pathEl);
  pathEl.getBoundingClientRect();
  pathEl.style.strokeDashoffset = drawn ? '0' : `${len}`;
  pathEl.style.opacity = drawn ? '1' : '0.12';
}

function selectRoadmapStage(idx, animateFilaments = true) {
  const safeIdx = Math.max(0, Math.min(2, idx));
  activeRoadmapStageIdx = safeIdx;

  const cx = ROADMAP_MEDALLION_CENTERS[safeIdx];
  const filLeft = document.getElementById('roadmap-fil-left');
  const filMid = document.getElementById('roadmap-fil-mid');
  const filRight = document.getElementById('roadmap-fil-right');

  if (filLeft && filMid && filRight) {
    filLeft.setAttribute('d', `M ${cx} 225 C ${cx} 265, ${cx - 68} 268, ${cx - 68} 308`);
    filMid.setAttribute('d', `M ${cx} 225 L ${cx} 308`);
    filRight.setAttribute('d', `M ${cx} 225 C ${cx} 265, ${cx + 68} 268, ${cx + 68} 308`);

    [filLeft, filMid, filRight].forEach((p, k) => {
      const len = prepSvgPath(p);
      if (animateFilaments) {
        p.style.transition = 'none';
        p.style.strokeDashoffset = `${len}`;
        p.getBoundingClientRect();
        p.style.transition = `stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${k * 90}ms`;
      }
      p.style.strokeDashoffset = '0';
    });
  }

  setSvgPathDrawn('roadmap-bridge-1', safeIdx >= 1);
  setSvgPathDrawn('roadmap-bridge-2', safeIdx >= 2);

  [0, 1, 2].forEach((i) => {
    const med = document.getElementById(`roadmap-med-${i}`);
    const ring = document.getElementById(`roadmap-ring-${i}`);
    const isActive = i === safeIdx;
    if (med) {
      med.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
    if (ring) {
      ring.setAttribute('stroke', isActive ? ROADMAP_STAGE_META[i].ringStroke : '#CBD5E1');
      ring.setAttribute('stroke-width', isActive ? '3' : '2');
    }
  });

  renderRoadmapDetails(activePersona, safeIdx);
}

function renderRoadmapDetails(persona, idx) {
  const row = persona.roadmap[idx];
  const meta = ROADMAP_STAGE_META[idx];
  if (!row || !meta) return;

  const badge = document.getElementById('roadmap-detail-badge');
  const personaEl = document.getElementById('roadmap-detail-persona');
  const titleEl = document.getElementById('roadmap-detail-title');
  const shiftEl = document.getElementById('roadmap-detail-shift');
  const sectionLink = document.getElementById('roadmap-section-link');
  const deepLink = document.getElementById('roadmap-deep-link');
  const fwHeading = document.querySelector('.roadmap-frameworks-heading');
  const fwList = document.getElementById('roadmap-framework-list');

  if (badge) {
    badge.textContent = `${row.stage} (${row.timeline})`;
    badge.className = `roadmap-drawer-badge ${meta.stageClass}`.trim();
  }
  if (personaEl) personaEl.textContent = persona.name;
  if (titleEl) titleEl.textContent = row.focus;
  if (shiftEl) shiftEl.textContent = row.shift;
  if (sectionLink) {
    sectionLink.href = `#${row.id}`;
    sectionLink.textContent = meta.sectionLabel;
  }
  if (deepLink) {
    deepLink.href = meta.href;
    deepLink.textContent = meta.deepLabel;
    deepLink.setAttribute('data-persona-link', '');
  }
  if (fwHeading) {
    fwHeading.className = `roadmap-frameworks-heading ${meta.stageClass}`.trim();
  }
  if (fwList) {
    fwList.innerHTML = '';
    row.frameworks.split(',').map((s) => s.trim()).filter(Boolean).forEach((fwName) => {
      const item = el('div', 'roadmap-framework-item');
      const dot = el('span', `roadmap-framework-dot ${meta.stageClass}`.trim());
      dot.setAttribute('aria-hidden', 'true');
      const label = el('span', '', fwName);
      item.append(dot, label);
      fwList.appendChild(item);
    });
  }

  syncPersonaLinks(persona.id);
}

function bindRoadmapBlueprintOnce() {
  [0, 1, 2].forEach((idx) => {
    const med = document.getElementById(`roadmap-med-${idx}`);
    if (!med) return;
    med.addEventListener('click', () => selectRoadmapStage(idx, true));
    med.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectRoadmapStage(idx, true);
      }
    });
  });
}

function renderRoadmap(persona) {
  const blueprint = document.querySelector('.roadmap-blueprint');
  if (!blueprint) return;
  selectRoadmapStage(activeRoadmapStageIdx, false);
}

function renderStage101(persona) {
  const tabsContainer = document.getElementById('stage101-tabs');
  const panelContainer = document.getElementById('stage101-panel');
  tabsContainer.innerHTML = '';

  function renderFramework(fw) {
    active101FwId = fw.id;
    panelContainer.innerHTML = '';
    const layout = el('div', 'framework-layout');

    const left = el('div');
    left.appendChild(el('h3', '', `${fw.name}: ${fw.tagline}`));
    left.appendChild(el('p', 'framework-summary', fw.summary));

    const list = el('ul', 'framework-steps');
    fw.steps.forEach((s) => {
      const li = document.createElement('li');
      li.appendChild(el('strong', '', s.label));
      li.appendChild(el('span', '', s.detail));
      list.appendChild(li);
    });
    left.appendChild(list);

    const right = el('div', 'reframe-compare');
    const beforeBlock = el('div');
    beforeBlock.appendChild(el('div', 'reframe-label', fw.beforeLabel));
    beforeBlock.appendChild(el('p', 'reframe-quote is-muted', fw.beforeText));

    const afterBlock = el('div');
    afterBlock.appendChild(el('div', 'reframe-label is-assertive', fw.afterLabel));
    afterBlock.appendChild(el('p', 'reframe-quote', fw.afterText));

    right.append(beforeBlock, afterBlock);
    layout.append(left, right);
    panelContainer.appendChild(layout);
  }

  const frameworks = persona.stage101.frameworks;
  const initialFw = frameworks.find((f) => f.id === active101FwId) || frameworks[0];

  frameworks.forEach((fw) => {
    const btn = el('button', '', fw.name);
    btn.type = 'button';
    btn.role = 'tab';
    btn.setAttribute('aria-selected', fw.id === initialFw.id ? 'true' : 'false');
    btn.dataset.fwId = fw.id;
    tabsContainer.appendChild(btn);
  });

  setupTabKeyboardNav(tabsContainer, (tab) => {
    const fw = frameworks.find((f) => f.id === tab.dataset.fwId);
    if (fw) renderFramework(fw);
  });

  renderFramework(initialFw);

  const seqList = document.getElementById('stage101-sequence');
  seqList.innerHTML = '';
  STAGE_101_PRACTICE_SEQUENCE.forEach((item) => {
    const li = document.createElement('li');
    li.appendChild(el('span', 'sequence-step-num tabular-nums', `Step ${item.step}`));
    li.appendChild(el('strong', '', item.title));
    li.appendChild(el('span', '', item.detail));
    seqList.appendChild(li);
  });

  // Reset sprint to prompt 0 for new persona
  stopSprintTimer(true);
  sprintPromptIdx = 0;
  renderSprintPrompt();

  // Update DESC placeholders and reset stale sample text
  const inputD = document.getElementById('desc-d');
  const inputE = document.getElementById('desc-e');
  const inputS = document.getElementById('desc-s');
  const inputC = document.getElementById('desc-c');

  inputD.placeholder = persona.stage101.descPlaceholders.d;
  inputE.placeholder = persona.stage101.descPlaceholders.e;
  inputS.placeholder = persona.stage101.descPlaceholders.s;
  inputC.placeholder = persona.stage101.descPlaceholders.c;

  if (
    lastLoadedDescSample &&
    inputD.value === lastLoadedDescSample.d &&
    inputE.value === lastLoadedDescSample.e &&
    inputS.value === lastLoadedDescSample.s &&
    inputC.value === lastLoadedDescSample.c
  ) {
    inputD.value = '';
    inputE.value = '';
    inputS.value = '';
    inputC.value = '';
    lastLoadedDescSample = null;
  }
  updateDescAudit();
}

function renderStage201(persona) {
  const tabsContainer = document.getElementById('stage201-tabs');
  const panelContainer = document.getElementById('stage201-panel');
  tabsContainer.innerHTML = '';

  function renderFramework(fw) {
    active201FwId = fw.id;
    panelContainer.innerHTML = '';
    const layout = el('div', 'framework-layout');

    const left = el('div');
    left.appendChild(el('h3', '', `${fw.name}: ${fw.tagline}`));
    left.appendChild(el('p', 'framework-summary', fw.summary));

    const list = el('ul', 'framework-steps');
    fw.cues.forEach((c) => {
      const li = document.createElement('li');
      li.appendChild(el('strong', '', c.type));
      li.appendChild(el('span', '', c.move));
      list.appendChild(li);
    });
    left.appendChild(list);

    const right = el('div', 'reframe-compare');
    right.appendChild(el('div', 'reframe-label is-assertive', 'Applied wording'));
    const scriptP = el('p', 'reframe-quote', fw.script);
    scriptP.style.whiteSpace = 'pre-line';
    right.appendChild(scriptP);

    layout.append(left, right);
    panelContainer.appendChild(layout);
  }

  const frameworks = persona.stage201.frameworks;
  const initialFw = frameworks.find((f) => f.id === active201FwId) || frameworks[0];

  frameworks.forEach((fw) => {
    const btn = el('button', '', fw.name);
    btn.type = 'button';
    btn.role = 'tab';
    btn.setAttribute('aria-selected', fw.id === initialFw.id ? 'true' : 'false');
    btn.dataset.fwId = fw.id;
    tabsContainer.appendChild(btn);
  });

  setupTabKeyboardNav(tabsContainer, (tab) => {
    const fw = frameworks.find((f) => f.id === tab.dataset.fwId);
    if (fw) renderFramework(fw);
  });

  renderFramework(initialFw);

  const seqList = document.getElementById('stage201-sequence');
  seqList.innerHTML = '';
  STAGE_201_PRACTICE_SEQUENCE.forEach((item) => {
    const li = document.createElement('li');
    li.appendChild(el('span', 'sequence-step-num tabular-nums', `Step ${item.step}`));
    li.appendChild(el('strong', '', item.title));
    li.appendChild(el('span', '', item.detail));
    seqList.appendChild(li);
  });

  // Rebuild Tone Scanner lexicon + samples
  activeToneLexicon = getToneLexicon(persona);
  const allPatterns = [
    ...activeToneLexicon.blamePhrases.map((phrase) => ({ phrase, kind: 'blame' })),
    ...activeToneLexicon.hedges.map((phrase) => ({ phrase, kind: 'hedge' })),
  ].sort((a, b) => b.phrase.length - a.phrase.length);

  toneMasterRegex = new RegExp(
    `\\b(${allPatterns.map((p) => escapeRegex(p.phrase)).join('|')})\\b`,
    'gi'
  );

  const selectEl = document.getElementById('tone-sample-select');
  selectEl.innerHTML = '';
  persona.stage201.toneSamples.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.label;
    selectEl.appendChild(opt);
  });
  applyToneSample(persona.stage201.toneSamples[0].id);

  // Rebuild Roleplay scenarios
  const scenarioTabs = document.getElementById('roleplay-scenario-tabs');
  scenarioTabs.innerHTML = '';
  activeRoleplayScenario = persona.stage201.roleplayScenarios[0];
  roleplayTurnIndex = 0;
  roleplayScore = 0;

  persona.stage201.roleplayScenarios.forEach((sc, idx) => {
    const btn = el('button', '', sc.title);
    btn.type = 'button';
    btn.role = 'tab';
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    btn.dataset.scId = sc.id;
    scenarioTabs.appendChild(btn);
  });

  setupTabKeyboardNav(scenarioTabs, (tab) => {
    activeRoleplayScenario = persona.stage201.roleplayScenarios.find((s) => s.id === tab.dataset.scId);
    roleplayTurnIndex = 0;
    roleplayScore = 0;
    renderRoleplayTurn();
  });

  renderRoleplayTurn();

  // Load Conditional Boundary defaults
  document.getElementById('cond-ack').value = persona.stage201.conditionalDefaults.ack;
  document.getElementById('cond-opt-a').value = persona.stage201.conditionalDefaults.optA;
  document.getElementById('cond-opt-b').value = persona.stage201.conditionalDefaults.optB;
  updateConditionalPreview();
}

function renderStage301(persona) {
  const pillarsEl = document.getElementById('stage301-pillars');
  pillarsEl.innerHTML = '';
  persona.stage301.frameworks.forEach((fw) => {
    const col = el('div', 'pillar-col');
    col.appendChild(el('h3', '', fw.name));
    col.appendChild(el('p', '', fw.summary));
    const ul = el('ul', 'pillar-points');
    fw.points.forEach((pt) => {
      ul.appendChild(el('li', '', pt));
    });
    col.appendChild(ul);
    pillarsEl.appendChild(col);
  });

  const seqList = document.getElementById('stage301-sequence');
  seqList.innerHTML = '';
  persona.stage301.practiceSequence.forEach((item) => {
    const li = document.createElement('li');
    li.appendChild(el('span', 'sequence-step-num tabular-nums', `Step ${item.step}`));
    li.appendChild(el('strong', '', item.title));
    li.appendChild(el('span', '', item.detail));
    seqList.appendChild(li);
  });

  // Escalation Translator
  const escTabsEl = document.getElementById('escalation-case-tabs');
  const escViewEl = document.getElementById('escalation-compare-view');
  escTabsEl.innerHTML = '';

  function renderCase(c) {
    escViewEl.innerHTML = '';

    const weakPanel = el('div', 'compare-panel');
    weakPanel.appendChild(el('span', 'compare-label', c.weakLabel));
    weakPanel.appendChild(el('p', 'compare-text', c.weakText));

    const strongPanel = el('div', 'compare-panel is-strong');
    strongPanel.appendChild(el('span', 'compare-label', c.strongLabel));
    strongPanel.appendChild(el('p', 'compare-text', c.strongText));

    escViewEl.append(weakPanel, strongPanel);
  }

  persona.stage301.escalationCases.forEach((c, idx) => {
    const btn = el('button', '', c.title);
    btn.type = 'button';
    btn.role = 'tab';
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    btn.dataset.caseId = c.id;
    escTabsEl.appendChild(btn);
  });

  setupTabKeyboardNav(escTabsEl, (tab) => {
    const c = persona.stage301.escalationCases.find((item) => item.id === tab.dataset.caseId);
    if (c) renderCase(c);
  });

  renderCase(persona.stage301.escalationCases[0]);

  // Mediation Canvas
  const medTabsEl = document.getElementById('mediation-case-tabs');
  const medViewEl = document.getElementById('mediation-canvas-view');
  medTabsEl.innerHTML = '';

  function renderMediation(c) {
    medViewEl.innerHTML = '';

    const parties = el('div', 'mediation-parties');
    [c.partyA, c.partyB].forEach((p) => {
      const box = el('div', 'mediation-party-box');
      box.appendChild(el('strong', '', p.role));
      box.appendChild(el('p', '', `Opening position: ${p.position}`));
      box.appendChild(el('p', '', `Underlying business interest: ${p.interest}`));
      parties.appendChild(box);
    });

    const synthesis = el('div', 'mediation-synthesis');
    synthesis.appendChild(el('p', '', `1. Tactical Label: "${c.labelPrompt}"`));
    synthesis.appendChild(el('p', '', `2. SBI-I Joint Inquiry: "${c.inquiryPrompt}"`));
    synthesis.appendChild(el('p', '', `3. Shared Operating Agreement: ${c.sharedAgreement}`));

    medViewEl.append(parties, synthesis);
  }

  persona.stage301.mediationCases.forEach((c, idx) => {
    const btn = el('button', '', c.title);
    btn.type = 'button';
    btn.role = 'tab';
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    btn.dataset.caseId = c.id;
    medTabsEl.appendChild(btn);
  });

  setupTabKeyboardNav(medTabsEl, (tab) => {
    const c = persona.stage301.mediationCases.find((item) => item.id === tab.dataset.caseId);
    if (c) renderMediation(c);
  });

  renderMediation(persona.stage301.mediationCases[0]);

  // Guardrail presets
  const presetSelect = document.getElementById('guardrail-preset');
  presetSelect.innerHTML = '';
  persona.stage301.guardrailTemplates.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    presetSelect.appendChild(opt);
  });
  applyGuardrailPreset(persona.stage301.guardrailTemplates[0].id);
}

function renderPersonaChecklistsAndNotes(persona) {
  const state = getPersonaState(persona.id);

  // Stage 101 7-Day Micro-Missions
  const microListEl = document.getElementById('micro-missions-list');
  microListEl.innerHTML = '';
  persona.stage101.microMissions.forEach((m, idx) => {
    const key = `m101-${idx + 1}`;
    const row = el('div', 'mission-row');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = key;
    cb.checked = Boolean(state.missions101[key]);
    cb.addEventListener('change', () => {
      state.missions101[key] = cb.checked;
      saveStore();
      updateAllProgressUI();
    });

    const content = el('div', 'mission-content');
    const label = document.createElement('label');
    label.htmlFor = key;
    label.className = 'mission-title';
    label.textContent = `${m.day}: ${m.title}`;

    const note = document.createElement('input');
    note.type = 'text';
    note.className = 'mission-note-input';
    note.placeholder = 'Log interaction outcome...';
    note.value = state.notes101[key] || '';
    note.addEventListener('input', () => {
      state.notes101[key] = note.value;
      saveStore();
    });

    content.append(label, note);
    row.append(cb, content);
    microListEl.appendChild(row);
  });

  // Stage 201 7-Mission Field Lab
  const fieldList = document.getElementById('field-lab-list');
  fieldList.innerHTML = '';
  persona.stage201.fieldLabMissions.forEach((m) => {
    const row = el('div', 'mission-row');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = m.id;
    cb.checked = Boolean(state.fieldLab201[m.id]);
    cb.addEventListener('change', () => {
      state.fieldLab201[m.id] = cb.checked;
      saveStore();
      updateAllProgressUI();
    });

    const content = el('div', 'mission-content');
    const label = document.createElement('label');
    label.htmlFor = m.id;
    label.className = 'mission-title';
    label.textContent = `${m.framework}: ${m.task}`;

    const note = document.createElement('input');
    note.type = 'text';
    note.className = 'mission-note-input';
    note.placeholder = 'What shifted the dynamic?';
    note.value = state.notes201[m.id] || '';
    note.addEventListener('input', () => {
      state.notes201[m.id] = note.value;
      saveStore();
    });

    content.append(label, note);
    row.append(cb, content);
    fieldList.appendChild(row);
  });

  // Stage 301 Checklist + Monthly Note
  const checklistEl = document.getElementById('stage301-checklist');
  checklistEl.innerHTML = '';
  persona.stage301.practiceSequence.forEach((item) => {
    const row = el('div', 'mission-row');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = item.id;
    cb.checked = Boolean(state.checks301[item.id]);
    cb.addEventListener('change', () => {
      state.checks301[item.id] = cb.checked;
      saveStore();
      updateAllProgressUI();
    });

    const content = el('div', 'mission-content');
    const label = document.createElement('label');
    label.htmlFor = item.id;
    label.className = 'mission-title';
    label.textContent = `${item.title}: ${item.detail}`;

    content.appendChild(label);
    row.append(cb, content);
    checklistEl.appendChild(row);
  });

  document.getElementById('monthly-calibration-note').value = state.monthlyNote301 || '';
}

function updateAllProgressUI() {
  const state = getPersonaState(activePersona.id);
  const count101 = Object.values(state.missions101).filter(Boolean).length;
  const count201 = Object.values(state.fieldLab201).filter(Boolean).length;
  const count301 = Object.values(state.checks301).filter(Boolean).length;
  const total = count101 + count201 + count301;
  const max = 17;

  document.getElementById('roadmap-progress-value').textContent = `${total} / ${max} missions`;
  const bar = document.getElementById('roadmap-progress-bar');
  bar.setAttribute('aria-valuenow', String(total));
  document.getElementById('roadmap-progress-fill').style.width = `${Math.round((total / max) * 100)}%`;

  document.getElementById('stat-101').textContent = `${count101} / 7`;
  document.getElementById('stat-201').textContent = `${count201} / 7`;
  document.getElementById('stat-301').textContent = `${count301} / 3`;

  const deepDiveProgressEl = document.getElementById('stage101-deepdive-progress');
  if (deepDiveProgressEl) {
    const auditsDone = Object.values(state.audits101 || {}).filter(Boolean).length;
    const sprintsDone = Object.values(state.sprints101 || {}).filter(Boolean).length;
    const readyDone = Object.values(state.checks101Ready || {}).filter(Boolean).length;
    deepDiveProgressEl.textContent = `Stage 1 workbook (${activePersona.shortLabel}): ${auditsDone + sprintsDone + readyDone} / 17 deep-dive checks`;
  }

  const deepDive201El = document.getElementById('stage201-deepdive-progress');
  if (deepDive201El) {
    const predraftsDone = Object.values(state.predrafts201 || {}).filter(Boolean).length;
    const roleplaysDone = Object.values(state.roleplays201 || {}).filter(Boolean).length;
    const ready201Done = Object.values(state.checks201Ready || {}).filter(Boolean).length;
    deepDive201El.textContent = `Stage 2 workbook (${activePersona.shortLabel}): ${predraftsDone + roleplaysDone + ready201Done} / 12 deep-dive checks`;
  }

  const deepDive301El = document.getElementById('stage301-deepdive-progress');
  if (deepDive301El) {
    const briefsDone = Object.values(state.briefs301 || {}).filter(Boolean).length;
    const mediationsDone = Object.values(state.mediations301 || {}).filter(Boolean).length;
    const ready301Done = Object.values(state.checks301Ready || {}).filter(Boolean).length;
    deepDive301El.textContent = `Stage 3 workbook (${activePersona.shortLabel}): ${briefsDone + mediationsDone + ready301Done} / 12 deep-dive checks`;
  }
}

function renderForPersona(persona) {
  activePersona = persona;

  document.title = `Stance (${persona.shortLabel}): Eight-Week Assertive Communication Curriculum`;
  document.documentElement.dataset.persona = persona.id;

  // Hero & Workbench Copy
  if (persona.hero.heroImage) {
    document.getElementById('hero-backdrop-img').src = persona.hero.heroImage;
  }
  document.getElementById('persona-context-line').textContent = `${persona.audienceTag} · Key stakeholders: ${persona.stakeholders}`;
  document.getElementById('hero-title').textContent = persona.hero.title;
  document.getElementById('hero-subtitle').textContent = persona.hero.subtitle;
  document.getElementById('balance-scale-heading').textContent = persona.hero.workbenchHeading;
  document.getElementById('balance-scale-subtitle').textContent = persona.hero.workbenchPrompt;

  // Quadrant Labels
  document.getElementById('q-label-top-left').textContent = persona.quadrantLabels.topLeft;
  document.getElementById('q-label-top-right').textContent = persona.quadrantLabels.topRight;
  document.getElementById('q-label-bottom-left').textContent = persona.quadrantLabels.bottomLeft;
  document.getElementById('q-label-bottom-right').textContent = persona.quadrantLabels.bottomRight;

  // Stage Intros & Footer
  renderKineticStage101(persona);
  const stage101HeadingEl = document.getElementById('stage101-heading');
  const stage101DescEl = document.getElementById('stage101-description');
  if (stage101HeadingEl) stage101HeadingEl.textContent = persona.stageIntros.stage101.heading;
  if (stage101DescEl) stage101DescEl.textContent = persona.stageIntros.stage101.description;
  document.getElementById('stage201-heading').textContent = persona.stageIntros.stage201.heading;
  document.getElementById('stage201-description').textContent = persona.stageIntros.stage201.description;
  document.getElementById('stage301-heading').textContent = persona.stageIntros.stage301.heading;
  document.getElementById('stage301-description').textContent = persona.stageIntros.stage301.description;
  document.getElementById('footer-meta').textContent = `Assertive Communication Curriculum (${persona.name}): 101 Foundations, 201 Applied, 301 Mastery`;

  // Sync Switcher Pills
  syncPersonaSwitchers(persona.id);

  // Render Dynamic Sections
  renderBalanceAt(posX, posY);
  renderRoadmap(persona);
  syncPersonaLinks(persona.id);
  renderStage101(persona);
  renderStage201(persona);
  renderStage301(persona);
  renderPersonaChecklistsAndNotes(persona);
  updateAllProgressUI();
}

function switchPersona(nextId) {
  const resolvedId = setActivePersonaId(nextId);
  const nextPersona = getPersonaById(resolvedId);
  document.getElementById('export-feedback').textContent = '';
  renderForPersona(nextPersona);
}

function init() {
  setupHeaderAndNav();
  renderSiteFooter();
  bindBalanceScaleOnce();
  bindRoadmapBlueprintOnce();
  bindKineticCarouselOnce();
  bindStage101StaticOnce();
  bindStage201StaticOnce();
  bindStage301StaticOnce();
  bindExportAndResetOnce();

  syncPersonaSwitchers = mountPersonaSwitchers(
    [
      document.getElementById('header-persona-switcher'),
      document.getElementById('mobile-persona-switcher'),
    ],
    PERSONAS,
    activePersona.id,
    switchPersona
  );

  renderForPersona(activePersona);

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      reloadStoreFromStorage();
      renderPersonaChecklistsAndNotes(activePersona);
      updateAllProgressUI();
    }
  });
}

/* =====================================================================
   CONCEPT A: KINETIC PANES ARCHITECTURAL CAROUSEL (STAGE 101)
   ===================================================================== */
const kineticState = {
  index: 0,
  autoplay: true,
  hovered: false,
  timer: null,
  MS: 7000,
};

function getKineticSlides(persona) {
  const isEm = persona.id === 'em-tech';
  return [
    {
      num: '01',
      eyebrow: 'Stage 101 · Foundations',
      shortTitle: 'Calm Boundaries',
      headline: persona.stageIntros.stage101.heading,
      subcopy: persona.stageIntros.stage101.description,
      cta: 'Start Stage 101',
      href: 'stage-101.html',
      personaLink: true,
      whisper: isEm
        ? '"Protect focus without sounding defensive."'
        : '"Firm on standards, warm with people."',
      image: isEm ? 'assets/stage101-hero-em.png' : 'assets/stage101-hero-hrbp.jpg',
      fallback: 'assets/stage101-foundations.jpg',
      objectPosition: isEm ? '76% 40%' : '86% 45%',
    },
    {
      num: '02',
      eyebrow: 'Core Presence · Delivery',
      shortTitle: 'Calm Authority',
      headline: persona.hero.title,
      subcopy: isEm
        ? 'Communicate architectural risk, hiring bars, and delivery reality cleanly—without over-explaining or triggering escalations.'
        : 'Strip away apologetic hedges and defensive edge so every request, boundary, and upward pushback lands with quiet executive clarity.',
      cta: 'Practice Delivery',
      href: '#stage101-lab-panel',
      personaLink: false,
      whisper: isEm
        ? '"Signal steadiness when the room heats up."'
        : '"Clarity is kindness under pressure."',
      image: isEm ? 'assets/index-hero-em.jpg' : 'assets/index-hero-hrbp.jpg',
      fallback: 'assets/hero-poise.jpg',
      objectPosition: isEm ? '82% 28%' : '86% 28%',
    },
    {
      num: '03',
      eyebrow: 'Stage 201 · Applied',
      shortTitle: isEm ? 'Structured Options' : 'Structured Trade-Offs',
      headline: persona.stageIntros.stage201.heading,
      subcopy: isEm
        ? 'Convert competing roadmap demands and scope creep into transparent Option A / Option B engineering trade-offs.'
        : 'Turn last-minute leadership demands from dead-end refusals into crisp Option A / Option B choices that protect team capacity.',
      cta: 'Explore Stage 201',
      href: '#stage-201',
      personaLink: false,
      whisper: isEm
        ? '"Give stakeholders clear choices, not friction."'
        : '"Replace flat refusals with agency."',
      image: isEm ? 'assets/stage201-hero-em.jpg' : 'assets/stage201-hero-hrbp.jpg',
      fallback: 'assets/stage201-negotiation.jpg',
      objectPosition: isEm ? '68% 28%' : '64% 28%',
    },
    {
      num: '04',
      eyebrow: 'Stage 301 · Mastery',
      shortTitle: isEm ? 'Engineering Norms' : 'Durable Norms',
      headline: persona.stageIntros.stage301.heading,
      subcopy: isEm
        ? 'Step ahead of recurring fire drills by framing architectural opportunity cost at the leadership table and setting durable norms.'
        : 'Move upstream of recurring exceptions by framing organizational risk and designing operating agreements leaders trust.',
      cta: 'Enter Stage 301',
      href: '#stage-301',
      personaLink: false,
      whisper: isEm
        ? '"Turn recurring friction into operating charters."'
        : '"Design the guardrail, not just the defense."',
      image: isEm ? 'assets/stage301-hero-em.jpg' : 'assets/stage301-hero-hrbp.jpg',
      fallback: 'assets/alignment-architecture.jpg',
      objectPosition: isEm ? '15% 15%' : '0% 15%',
      align: 'bottom',
    },
  ];
}

function syncKineticTimers() {
  clearTimeout(kineticState.timer);

  const stage = document.getElementById('kinetic-stage-101');
  if (!stage) return;

  const bars = stage.querySelectorAll('.kinetic-bar');
  bars.forEach((b) => {
    b.classList.remove('bar-h-active', 'bar-paused');
    b.style.transform = 'scaleX(0)';
  });

  const activeBar = bars[kineticState.index];
  if (kineticState.autoplay) {
    if (activeBar) {
      activeBar.style.transform = '';
      void activeBar.offsetWidth;
      activeBar.classList.add('bar-h-active');
      if (kineticState.hovered) activeBar.classList.add('bar-paused');
    }
    if (!kineticState.hovered) {
      kineticState.timer = setTimeout(() => {
        goToKineticSlide(kineticState.index + 1);
      }, kineticState.MS);
    }
  } else if (activeBar) {
    activeBar.style.transform = 'scaleX(1)';
  }
}

function goToKineticSlide(idx) {
  const slides = getKineticSlides(activePersona);
  const next = (idx + slides.length) % slides.length;
  if (next === kineticState.index) return;
  kineticState.index = next;
  renderKineticStage101(activePersona);
}

function renderKineticStage101(persona) {
  const stage = document.getElementById('kinetic-stage-101');
  const counter = document.getElementById('kinetic-counter');
  if (!stage) return;

  const list = getKineticSlides(persona);
  if (counter) {
    counter.textContent = `0${kineticState.index + 1} — 0${list.length}`;
  }

  if (stage.children.length !== list.length) {
    stage.innerHTML = '';
    list.forEach((s, idx) => {
      const article = document.createElement('article');
      article.className = 'kinetic-pane';
      article.dataset.pane = String(idx);
      article.dataset.active = String(idx === kineticState.index);
      article.tabIndex = 0;
      article.setAttribute('role', 'group');
      article.setAttribute('aria-roledescription', 'slide');
      article.setAttribute('aria-label', `${s.num} of 0${list.length}: ${s.shortTitle}`);

      const img = document.createElement('img');
      img.className = 'kinetic-pane-img';
      img.id = `kinetic-img-${idx}`;
      img.src = s.image;
      img.alt = s.headline;
      img.loading = idx === 0 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = '1';
        img.src = s.fallback;
      });

      const scrim = document.createElement('div');
      scrim.className = 'kinetic-scrim';

      // Collapsed Spine View
      const collapsed = document.createElement('div');
      collapsed.className = 'kinetic-pane-collapsed';
      const spineNum = document.createElement('span');
      spineNum.className = 'kinetic-spine-num';
      spineNum.textContent = s.num;
      const spineTitle = document.createElement('span');
      spineTitle.className = 'kinetic-spine-title';
      spineTitle.textContent = s.shortTitle;
      const spineDot = document.createElement('span');
      spineDot.className = 'kinetic-spine-dot';
      collapsed.append(spineNum, spineTitle, spineDot);

      // Expanded Hero View
      const expanded = document.createElement('div');
      expanded.className = 'kinetic-pane-expanded';

      const topRow = document.createElement('div');
      topRow.className = 'kinetic-expanded-top';
      const eyebrow = document.createElement('span');
      eyebrow.className = 'kinetic-eyebrow';
      eyebrow.textContent = s.eyebrow;
      const slideIdx = document.createElement('span');
      slideIdx.className = 'kinetic-slide-index';
      slideIdx.textContent = `${s.num} / 0${list.length}`;
      topRow.append(eyebrow, slideIdx);

      const body = document.createElement('div');
      body.className = 'kinetic-expanded-body';
      const hlMask = document.createElement('div');
      hlMask.className = 'kinetic-headline-mask';
      const hl = document.createElement('h2');
      hl.className = 'kinetic-headline';
      if (idx === 0) hl.id = 'stage101-heading';
      hl.textContent = s.headline;
      hlMask.appendChild(hl);

      const sub = document.createElement('p');
      sub.className = 'kinetic-subcopy';
      if (idx === 0) sub.id = 'stage101-description';
      sub.textContent = s.subcopy;

      const actions = document.createElement('div');
      actions.className = 'kinetic-actions';
      const cta = document.createElement('a');
      cta.className = 'kinetic-cta';
      cta.href = s.href;
      if (s.personaLink) cta.setAttribute('data-persona-link', '');
      const ctaLabel = document.createElement('span');
      ctaLabel.className = 'kinetic-cta-label';
      ctaLabel.textContent = s.cta;
      cta.appendChild(ctaLabel);
      cta.insertAdjacentHTML(
        'beforeend',
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>'
      );
      cta.addEventListener('click', (e) => e.stopPropagation());

      const whisper = document.createElement('span');
      whisper.className = 'kinetic-whisper';
      whisper.textContent = s.whisper;
      actions.append(cta, whisper);

      body.append(hlMask, sub, actions);

      const barTrack = document.createElement('div');
      barTrack.className = 'kinetic-bar-track';
      const bar = document.createElement('div');
      bar.className = 'kinetic-bar';
      barTrack.appendChild(bar);

      expanded.append(topRow, body, barTrack);
      article.append(img, scrim, collapsed, expanded);

      article.addEventListener('click', () => goToKineticSlide(idx));
      article.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          goToKineticSlide(idx);
        }
      });

      stage.appendChild(article);
    });
  }

  Array.from(stage.children).forEach((pane, idx) => {
    const active = idx === kineticState.index;
    const s = list[idx];
    pane.dataset.active = String(active);
    pane.dataset.align = s.align || 'center';
    pane.style.flex = active ? '5.4 1 0%' : '0.82 1 0%';

    const img = pane.querySelector('.kinetic-pane-img');
    if (img) {
      img.dataset.fallbackApplied = '';
      if (!img.src.endsWith(s.image)) {
        img.src = s.image;
      }
      img.style.objectPosition = s.objectPosition || 'center';
      img.alt = s.headline;
    }

    pane.querySelector('.kinetic-spine-title').textContent = s.shortTitle;
    pane.querySelector('.kinetic-eyebrow').textContent = s.eyebrow;
    pane.querySelector('.kinetic-headline').textContent = s.headline;
    pane.querySelector('.kinetic-subcopy').textContent = s.subcopy;
    pane.querySelector('.kinetic-cta-label').textContent = s.cta;
    pane.querySelector('.kinetic-whisper').textContent = s.whisper;

    const cta = pane.querySelector('.kinetic-cta');
    if (cta) {
      cta.href = s.href;
      if (s.personaLink) {
        cta.setAttribute('data-persona-link', '');
      } else {
        cta.removeAttribute('data-persona-link');
      }
    }

    const scrim = pane.querySelector('.kinetic-scrim');
    if (active) {
      scrim.style.background = s.align === 'bottom'
        ? 'linear-gradient(15deg, rgba(12,16,19,0.88) 0%, rgba(12,16,19,0.58) 48%, rgba(12,16,19,0.12) 100%)'
        : 'linear-gradient(100deg, rgba(12,16,19,0.78) 0%, rgba(12,16,19,0.44) 55%, rgba(12,16,19,0.16) 100%)';
    } else {
      scrim.style.background = 'linear-gradient(180deg, rgba(12,16,19,0.45) 0%, rgba(12,16,19,0.58) 100%)';
    }

    const col = pane.querySelector('.kinetic-pane-collapsed');
    const exp = pane.querySelector('.kinetic-pane-expanded');
    col.style.opacity = active ? '0' : '1';
    col.style.pointerEvents = active ? 'none' : 'auto';
    exp.style.opacity = active ? '1' : '0';
    exp.style.pointerEvents = active ? 'auto' : 'none';

    if (active) {
      const hl = pane.querySelector('.kinetic-headline');
      hl.classList.remove('mask-rise');
      void hl.offsetWidth;
      hl.classList.add('mask-rise');
    }
  });

  syncKineticTimers();
}

function bindKineticCarouselOnce() {
  const carousel = document.getElementById('kinetic-carousel-101');
  const stage = document.getElementById('kinetic-stage-101');
  const prevBtn = document.getElementById('kinetic-prev-btn');
  const nextBtn = document.getElementById('kinetic-next-btn');
  const playToggle = document.getElementById('kinetic-play-toggle');
  const icPause = document.getElementById('kinetic-ic-pause');
  const icPlay = document.getElementById('kinetic-ic-play');

  if (!carousel || !stage) return;

  if (prevBtn) prevBtn.addEventListener('click', () => goToKineticSlide(kineticState.index - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goToKineticSlide(kineticState.index + 1));

  if (playToggle) {
    playToggle.addEventListener('click', () => {
      kineticState.autoplay = !kineticState.autoplay;
      playToggle.setAttribute('aria-pressed', String(!kineticState.autoplay));
      playToggle.setAttribute('aria-label', kineticState.autoplay ? 'Pause auto-advance' : 'Resume auto-advance');
      if (icPause) icPause.hidden = !kineticState.autoplay;
      if (icPlay) icPlay.hidden = kineticState.autoplay;
      syncKineticTimers();
    });
  }

  let startX = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    startX = e.clientX;
  });
  stage.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 48) {
      if (dx < 0) goToKineticSlide(kineticState.index + 1);
      else goToKineticSlide(kineticState.index - 1);
    }
    startX = null;
  });
  stage.addEventListener('pointercancel', () => {
    startX = null;
  });

  stage.addEventListener('mouseenter', () => {
    kineticState.hovered = true;
    clearTimeout(kineticState.timer);
    stage.querySelectorAll('.bar-h-active').forEach((b) => b.classList.add('bar-paused'));
  });
  stage.addEventListener('mouseleave', () => {
    kineticState.hovered = false;
    syncKineticTimers();
  });

  carousel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToKineticSlide(kineticState.index + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToKineticSlide(kineticState.index - 1);
    }
  });
}

init();
