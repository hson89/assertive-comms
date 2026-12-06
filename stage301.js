import { STAGE_301_WORKLOAD_PHRASES, getToneLexicon } from './src/core-curriculum.js';
import { PERSONAS, getPersonaById } from './src/personas/index.js';
import {
  STORAGE_KEY,
  resolveInitialPersonaId,
  setActivePersonaId,
  getPersonaState,
  saveStore,
  reloadStoreFromStorage,
} from './src/store.js';
import {
  el,
  escapeRegex,
  copyToClipboard,
  setupHeaderAndNav,
  setupTabKeyboardNav,
  mountPersonaSwitchers,
  renderSiteFooter,
  syncPersonaLinks,
} from './src/ui-helpers.js';

let activePersona = getPersonaById(resolveInitialPersonaId());
let syncPersonaSwitchers = () => {};

// Preserved view state across persona switches
let activeShiftFilter = 'all';
let activeWeeks67Id = null;
let activeWeek8Id = null;

// Executive Brief Workbench state
let activeBriefExercise = activePersona.stage301DeepDive.briefExercises[0];

// Multi-Party Mediation simulator state
let activeMediationScenario = activePersona.stage301DeepDive.mediationScenarios[0];
let medTurnIndex = 0;
let medScore = 0;

// Static render hooks initialized once in init()
let renderShiftRows = () => {};
let renderBriefExercise = () => {};
let updateBriefDraft = () => {};
let syncBriefCompleteButton = () => {};
let renderMediationTurn = () => {};
let renderSlaStudio = () => {};
let renderMasteryLog = () => {};

/* 1. Upward Alignment Workbench */
function renderAlignmentWorkbench(persona) {
  const tabsEl = document.getElementById('alignment-trigger-tabs');
  const panelEl = document.getElementById('alignment-panel');
  tabsEl.innerHTML = '';

  const triggers = persona.stage301DeepDive.alignmentTriggers;

  function renderTrigger(trigger) {
    panelEl.innerHTML = '';

    const incoming = el('div', 'reflex-incoming');
    incoming.appendChild(el('div', 'sprint-ping-meta', `${trigger.sender} · ${trigger.context}`));
    incoming.appendChild(el('p', 'reflex-ping-quote', trigger.incomingPing));
    incoming.appendChild(
      el(
        'p',
        'tension-diagnosis-line',
        `Alignment challenge: ${trigger.tensionType} · Recommended move: ${trigger.recommendedMove}`
      )
    );

    const grid = el('div', 'reflex-grid');
    const order = ['passive', 'assertive', 'aggressive'];

    order.forEach((key) => {
      const p = trigger.postures[key];
      const col = el('div', `reflex-col is-${key}`);

      const meta = el(
        'div',
        `readout-meta ${p.toneClass}`,
        `${p.label} (${p.archetype}) · Self: ${p.selfRespect} · Other: ${p.otherRespect}`
      );
      col.appendChild(meta);

      if (p.scriptSegments) {
        const scriptBlock = el('div', 'reflex-script-annotated');
        p.scriptSegments.forEach((seg) => {
          const line = el('p', 'reflex-seg-line');
          line.appendChild(el('strong', 'reflex-seg-tag', `${seg.tag}: `));
          line.appendChild(document.createTextNode(seg.text));
          scriptBlock.appendChild(line);
        });
        col.appendChild(scriptBlock);
      } else {
        col.appendChild(el('blockquote', `reflex-reply ${p.toneClass}`, p.reply));
      }

      const detailsList = el('dl', 'reflex-anatomy-list');
      const items = [
        ['Framing diagnosis', p.diagnosis],
        ['Verbal signal', p.verbalLeak],
        ['Systemic effect', p.downstreamEffect],
      ];
      items.forEach(([term, desc]) => {
        detailsList.appendChild(el('dt', '', term));
        detailsList.appendChild(el('dd', '', desc));
      });

      col.appendChild(detailsList);
      grid.appendChild(col);
    });

    panelEl.append(incoming, grid);
  }

  triggers.forEach((tr, idx) => {
    const btn = el('button', '', tr.label);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `align-tab-${tr.id}`;
    btn.dataset.triggerId = tr.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `align-tab-${triggers[0].id}`);

  setupTabKeyboardNav(
    tabsEl,
    (tab) => {
      const tr = triggers.find((item) => item.id === tab.dataset.triggerId);
      if (tr) renderTrigger(tr);
    },
    panelEl
  );

  renderTrigger(triggers[0]);
}

/* 2. Executive Framing & Mediation Shifts Table */
function bindShiftTableOnce() {
  const tabsEl = document.getElementById('shift301-filter-tabs');
  const panelEl = document.getElementById('shift301-table-panel');
  const tbody = document.getElementById('shift301-table-body');

  renderShiftRows = (poleFilter) => {
    activeShiftFilter = poleFilter;
    tbody.innerHTML = '';
    const shifts = activePersona.stage301DeepDive.phraseShifts;
    const rows = poleFilter === 'all'
      ? shifts
      : shifts.filter((item) => item.pole === poleFilter);

    rows.forEach((row) => {
      const tr = document.createElement('tr');

      const tdPole = el('td', '');
      const poleTitle = el('strong', `pole-text is-${row.pole}`, row.poleLabel);
      const signalNote = el('span', 'roadmap-timeline', row.signal);
      tdPole.append(poleTitle, signalNote);

      const tdReflex = el('td', 'phrase-reflex-cell', row.reflexPhrase);
      const tdShift = el('td', 'phrase-shift-cell', row.assertiveShift);

      tr.append(tdPole, tdReflex, tdShift);
      tbody.appendChild(tr);
    });
  };

  setupTabKeyboardNav(
    tabsEl,
    (tab) => {
      renderShiftRows(tab.dataset.pole || 'all');
    },
    panelEl
  );
}

/* 3. Weeks 6-7 Executive Alignment & Mediation Explorer */
function renderWeeks67Explorer(persona) {
  const tabsEl = document.getElementById('weeks67-fw-tabs');
  const panelEl = document.getElementById('weeks67-fw-panel');
  tabsEl.innerHTML = '';

  const modules = persona.stage301DeepDive.weeks67Modules;
  const initialMod = modules.find((m) => m.id === activeWeeks67Id) || modules[0];

  function renderModule(mod) {
    activeWeeks67Id = mod.id;
    panelEl.innerHTML = '';

    const layout = el('div', 'framework-layout');

    const left = el('div', 'week1-overview-col');
    left.appendChild(el('h3', '', `${mod.name} (${mod.weekRange}): ${mod.tagline}`));
    left.appendChild(el('p', 'framework-summary', `When to use: ${mod.whenToUse}`));
    left.appendChild(el('p', 'framework-trap', `Common trap: ${mod.commonTrap}`));

    const playbookList = el('div', 'playbook-stack');
    mod.playbooks.forEach((pb) => {
      const details = document.createElement('details');
      details.className = 'playbook-details';
      const summary = el('summary', '', pb.title);
      const body = el('div', 'details-body');
      body.appendChild(el('p', 'reframe-quote is-muted', pb.reflex));
      body.appendChild(el('p', 'playbook-partner', `Strategic Partner: ${pb.partner}`));
      details.append(summary, body);
      playbookList.appendChild(details);
    });
    left.appendChild(playbookList);

    const right = el('div', 'reframe-compare');
    right.appendChild(el('div', 'reframe-label is-assertive', 'Interactive move anatomy'));
    right.appendChild(el('p', 'scanner-hint', mod.anatomyIntro));

    const clauseTabs = el('div', 'segmented-control');
    clauseTabs.setAttribute('role', 'tablist');
    clauseTabs.setAttribute('aria-label', `${mod.name} components`);

    const clauseStage = el('div', 'anatomy-detail-box');
    clauseStage.setAttribute('role', 'tabpanel');

    function renderClause(idx) {
      const c = mod.anatomy[idx];
      clauseStage.innerHTML = '';
      clauseStage.appendChild(el('p', 'anatomy-sample', c.sample));
      clauseStage.appendChild(el('p', 'anatomy-role', `Communicative role: ${c.role}`));
      clauseStage.appendChild(el('p', 'anatomy-missing', `If skipped: ${c.ifMissing}`));
    }

    mod.anatomy.forEach((c, idx) => {
      const btn = el('button', '', c.part);
      btn.type = 'button';
      btn.role = 'tab';
      btn.id = `s301-clause-${mod.id}-${idx}`;
      btn.dataset.clauseIdx = String(idx);
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      clauseTabs.appendChild(btn);
    });

    clauseStage.setAttribute('aria-labelledby', `s301-clause-${mod.id}-0`);
    setupTabKeyboardNav(
      clauseTabs,
      (tab) => {
        renderClause(Number(tab.dataset.clauseIdx));
      },
      clauseStage
    );
    renderClause(0);

    right.append(clauseTabs, clauseStage);
    layout.append(left, right);
    panelEl.appendChild(layout);
  }

  modules.forEach((mod) => {
    const btn = el('button', '', `${mod.name} (${mod.weekRange})`);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `w67-tab-${mod.id}`;
    btn.dataset.modId = mod.id;
    btn.setAttribute('aria-selected', mod.id === initialMod.id ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `w67-tab-${initialMod.id}`);

  setupTabKeyboardNav(
    tabsEl,
    (tab) => {
      const mod = modules.find((item) => item.id === tab.dataset.modId);
      if (mod) renderModule(mod);
    },
    panelEl
  );

  renderModule(initialMod);
}

/* 4. Week 8 Systemic SLAs & Calibration Explorer (Dark Band) */
function renderWeek8Explorer(persona) {
  const tabsEl = document.getElementById('week8-fw-tabs');
  const panelEl = document.getElementById('week8-fw-panel');
  tabsEl.innerHTML = '';

  const modules = persona.stage301DeepDive.week8Modules;
  const initialMod = modules.find((m) => m.id === activeWeek8Id) || modules[0];

  function renderWeek8Module(mod) {
    activeWeek8Id = mod.id;
    panelEl.innerHTML = '';

    const head = el('div', 'week2-panel-head');
    head.appendChild(el('h3', '', `${mod.name} (${mod.weekRange}): ${mod.tagline}`));
    head.appendChild(el('p', 'week2-rule-line', mod.ruleTitle));
    head.appendChild(el('p', 'week2-summary', mod.summary));

    const exchangeGrid = el('div', 'escalation-compare');

    const turnBox = el('div', 'compare-panel');
    turnBox.appendChild(el('span', 'compare-label', 'Pattern trigger + executive pushback'));
    turnBox.appendChild(el('p', 'compare-text', `Signal: ${mod.turn1}\n\nPushback: ${mod.pushback}`));

    const compareBox = el('div', 'compare-panel is-strong');
    compareBox.appendChild(el('span', 'compare-label', 'Systemic 301 move vs. detour trap'));
    compareBox.appendChild(el('p', 'compare-text', `Systemic move: ${mod.calmHold}\n\nAvoid (trap): ${mod.detourMistake}`));

    exchangeGrid.append(turnBox, compareBox);

    const drillsWrap = el('div', 'playbook-stack week2-drills');
    mod.drills.forEach((d) => {
      const details = document.createElement('details');
      details.className = 'playbook-details details-dark';
      const summary = el('summary', '', d.title);
      const body = el('div', 'details-body');
      body.appendChild(el('p', 'week2-bait', `Executive resistance: ${d.bait}`));
      body.appendChild(el('p', 'week2-hold-reply', `Week 8 move: ${d.hold}`));
      details.append(summary, body);
      drillsWrap.appendChild(details);
    });

    panelEl.append(head, exchangeGrid, drillsWrap);
  }

  modules.forEach((mod) => {
    const btn = el('button', '', mod.name);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `w8-tab-${mod.id}`;
    btn.dataset.modId = mod.id;
    btn.setAttribute('aria-selected', mod.id === initialMod.id ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `w8-tab-${initialMod.id}`);

  setupTabKeyboardNav(
    tabsEl,
    (tab) => {
      const mod = modules.find((item) => item.id === tab.dataset.modId);
      if (mod) renderWeek8Module(mod);
    },
    panelEl
  );

  renderWeek8Module(initialMod);
}

/* 5. Stage 3 Mastery Practice Studio Static Bindings */
function bindPracticeStudioOnce() {
  const studioTabs = document.getElementById('studio301-lab-tabs');
  const panes = {
    briefs: document.getElementById('studio301-pane-briefs'),
    mediation: document.getElementById('studio301-pane-mediation'),
    guardrails: document.getElementById('studio301-pane-guardrails'),
  };

  setupTabKeyboardNav(studioTabs, (tab) => {
    Object.entries(panes).forEach(([key, pane]) => {
      pane.hidden = key !== tab.dataset.lab;
    });
  });

  // Tool 1: 5-Case Executive Brief Workbench
  const contextEl = document.getElementById('brief-context-label');
  const framingEl = document.getElementById('brief-framing-label');
  const trapEl = document.getElementById('brief-trap-label');
  const originalBox = document.getElementById('brief-original-box');
  const guidingEl = document.getElementById('brief-guiding-prompt');
  const sampleDetails = document.getElementById('brief-sample-details');
  const sampleTextEl = document.getElementById('brief-sample-text');

  const label1 = document.getElementById('brief-l1');
  const label2 = document.getElementById('brief-l2');
  const label3 = document.getElementById('brief-l3');
  const label4 = document.getElementById('brief-l4');

  const input1 = document.getElementById('brief-f1');
  const input2 = document.getElementById('brief-f2');
  const input3 = document.getElementById('brief-f3');
  const input4 = document.getElementById('brief-f4');

  const toneStatusEl = document.getElementById('brief-tone-status');
  const previewTextEl = document.getElementById('brief-preview-text');
  const warningsTextEl = document.getElementById('brief-warnings-text');
  const completeBtn = document.getElementById('brief-complete-btn');
  const copyBtn = document.getElementById('brief-copy-btn');
  const fillSampleBtn = document.getElementById('brief-fill-sample-btn');

  function renderOriginalWithHighlights(ex) {
    originalBox.innerHTML = '';
    const patterns = [...ex.leaksToSpot].sort((a, b) => b.length - a.length);
    const regex = new RegExp(`(${patterns.map(escapeRegex).join('|')})`, 'gi');
    const text = ex.originalDraft;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        originalBox.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const mark = document.createElement('mark');
      mark.className = ex.trapPole === 'positional' ? 'tone-blame' : 'tone-hedge';
      mark.textContent = match[0];
      originalBox.appendChild(mark);
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
      originalBox.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function countMatches(text, phraseList) {
    const matched = new Set();
    let count = 0;
    phraseList.forEach((phrase) => {
      const re = new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'gi');
      const hits = text.match(re);
      if (hits && hits.length > 0) {
        count += hits.length;
        matched.add(phrase);
      }
    });
    return { count, matched: Array.from(matched) };
  }

  updateBriefDraft = (persist = true) => {
    const state = getPersonaState(activePersona.id);
    const draft = {
      f1: input1.value,
      f2: input2.value,
      f3: input3.value,
      f4: input4.value,
    };
    if (persist) {
      state.briefDrafts301[activeBriefExercise.id] = draft;
      saveStore();
      updateProgressCounters();
    }

    const parts = [draft.f1.trim(), draft.f2.trim(), draft.f3.trim(), draft.f4.trim()].filter(Boolean);
    const assembled = parts.join(' ');
    previewTextEl.textContent = assembled || 'Fill in all four executive brief blocks above to verify a 100/100 Executive Poise draft.';

    if (!assembled) {
      toneStatusEl.textContent = 'Awaiting brief';
      toneStatusEl.style.color = 'var(--ink-muted)';
      warningsTextEl.textContent = '';
      return;
    }

    const lexicon = getToneLexicon(activePersona);
    const blameResult = countMatches(assembled, lexicon.blamePhrases);
    const workloadResult = countMatches(assembled, STAGE_301_WORKLOAD_PHRASES);
    const hedgeResult = countMatches(assembled, lexicon.hedges);
    const score = Math.max(0, 100 - blameResult.count * 18 - workloadResult.count * 14 - hedgeResult.count * 10);

    if (blameResult.count === 0 && workloadResult.count === 0 && hedgeResult.count === 0 && parts.length === 4) {
      toneStatusEl.textContent = `Executive Poise ${score} / 100 · Ready`;
      toneStatusEl.style.color = 'var(--sem-assertive)';
      warningsTextEl.textContent = 'All four brief blocks complete with zero workload complaints, hedges, or blame phrases.';
    } else if (blameResult.count === 0 && workloadResult.count === 0 && hedgeResult.count === 0) {
      toneStatusEl.textContent = `Executive Poise ${score} / 100 · ${parts.length} of 4 filled`;
      toneStatusEl.style.color = 'var(--accent)';
      warningsTextEl.textContent = 'Zero framing leaks detected so far. Complete all four blocks for a decision-ready brief.';
    } else {
      toneStatusEl.textContent = `Poise ${score} / 100 · Tighten`;
      toneStatusEl.style.color = 'var(--sem-passive)';
      const notes = [];
      if (blameResult.matched.length) notes.push(`Remove blame: ${blameResult.matched.join(', ')}`);
      if (workloadResult.matched.length) notes.push(`Replace workload defense: ${workloadResult.matched.join(', ')}`);
      if (hedgeResult.matched.length) notes.push(`Cut hedges: ${hedgeResult.matched.join(', ')}`);
      warningsTextEl.textContent = notes.join(' | ');
    }
  };

  syncBriefCompleteButton = () => {
    const state = getPersonaState(activePersona.id);
    const done = Boolean(state.briefs301[activeBriefExercise.id]);
    completeBtn.textContent = done ? 'Brief framed (click to unmark)' : 'Mark brief ready';
  };

  renderBriefExercise = (ex) => {
    const state = getPersonaState(activePersona.id);
    activeBriefExercise = ex;
    contextEl.textContent = ex.senderContext;
    framingEl.textContent = `Framing move: ${ex.framingType}`;
    trapEl.textContent = `Default trap: ${ex.postureTrap}`;
    renderOriginalWithHighlights(ex);
    guidingEl.textContent = `Brief goal: ${ex.guidingPrompt}`;
    sampleDetails.open = false;
    sampleTextEl.textContent = `${ex.sampleRewrite.f1} ${ex.sampleRewrite.f2} ${ex.sampleRewrite.f3} ${ex.sampleRewrite.f4}`;

    label1.textContent = ex.fieldLabels.f1;
    label2.textContent = ex.fieldLabels.f2;
    label3.textContent = ex.fieldLabels.f3;
    label4.textContent = ex.fieldLabels.f4;

    const saved = state.briefDrafts301[ex.id] || {};
    input1.value = saved.f1 || '';
    input2.value = saved.f2 || '';
    input3.value = saved.f3 || '';
    input4.value = saved.f4 || '';

    syncBriefCompleteButton();
    updateBriefDraft(false);
  };

  [input1, input2, input3, input4].forEach((inp) => {
    inp.addEventListener('input', () => updateBriefDraft(true));
  });

  fillSampleBtn.addEventListener('click', () => {
    input1.value = activeBriefExercise.sampleRewrite.f1;
    input2.value = activeBriefExercise.sampleRewrite.f2;
    input3.value = activeBriefExercise.sampleRewrite.f3;
    input4.value = activeBriefExercise.sampleRewrite.f4;
    updateBriefDraft(true);
  });

  completeBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    state.briefs301[activeBriefExercise.id] = !state.briefs301[activeBriefExercise.id];
    syncBriefCompleteButton();
    saveStore();
    updateProgressCounters();
  });

  copyBtn.addEventListener('click', () => {
    const text = previewTextEl.textContent.trim();
    if (text) copyToClipboard(text, copyBtn, 'Copy brief');
  });

  // Tool 2: 3-Party Mediation Simulator
  const turnIndicator = document.getElementById('med301-turn-indicator');
  const masteryReadout = document.getElementById('med301-mastery-readout');
  const medResetBtn = document.getElementById('med301-reset-btn');
  const partiesEl = document.getElementById('med301-parties');
  const medStageEl = document.getElementById('med301-stage');

  function renderMediationParties(sc) {
    partiesEl.innerHTML = '';
    [sc.partyA, sc.partyB].forEach((p, idx) => {
      const card = el('div', 'mediation-party-card-light');
      card.appendChild(el('span', 'sprint-ping-meta', `Party ${idx === 0 ? 'A' : 'B'} · ${p.role}`));
      const posP = el('p', '');
      posP.appendChild(el('strong', '', 'Position: '));
      posP.appendChild(document.createTextNode(p.position));
      const intP = el('p', '');
      intP.appendChild(el('strong', '', 'Underlying interest: '));
      intP.appendChild(document.createTextNode(p.interest));
      card.append(posP, intP);
      partiesEl.appendChild(card);
    });
  }

  renderMediationTurn = () => {
    const state = getPersonaState(activePersona.id);
    const scenarios = activePersona.stage301DeepDive.mediationScenarios;
    const masteredCount = scenarios.filter((sc) => state.mediations301[sc.id]).length;
    masteryReadout.textContent = `${masteredCount} / ${scenarios.length} mastered`;

    renderMediationParties(activeMediationScenario);
    medStageEl.innerHTML = '';

    if (medTurnIndex >= activeMediationScenario.turns.length) {
      turnIndicator.textContent = 'Completed (3 of 3)';
      const mastered = medScore >= 4;
      if (mastered && !state.mediations301[activeMediationScenario.id]) {
        state.mediations301[activeMediationScenario.id] = true;
        saveStore();
        updateProgressCounters();
      }
      const updatedMastered = scenarios.filter((sc) => state.mediations301[sc.id]).length;
      masteryReadout.textContent = `${updatedMastered} / ${scenarios.length} mastered`;

      const summary = el('div');
      summary.appendChild(el('h3', '', `Mediation complete: ${activeMediationScenario.stakeholders}`));
      const rating = medScore >= 5
        ? 'Neutral triad mastery (scenario mastered)'
        : medScore >= 4
          ? 'Strong interest synthesis (scenario mastered)'
          : medScore >= 2
            ? 'Mixed alignment — score 4+ of 6 to mark mediation mastered'
            : 'Picked a side or stalled — restart to practice neutral interest bridging';
      summary.appendChild(
        el(
          'p',
          'framework-summary',
          `Mediation score: ${medScore} / 6 (${rating}). Focus: ${activeMediationScenario.frameworkFocus}.`
        )
      );
      medStageEl.appendChild(summary);
      return;
    }

    const turn = activeMediationScenario.turns[medTurnIndex];
    turnIndicator.textContent = `Turn ${medTurnIndex + 1} of ${activeMediationScenario.turns.length}`;

    medStageEl.appendChild(
      el('div', 'sprint-ping-meta', `${activeMediationScenario.stakeholders} · ${activeMediationScenario.frameworkFocus}`)
    );
    medStageEl.appendChild(el('p', 'roleplay-counterpart-msg', turn.prompt));

    const choicesWrap = el('div', 'choice-list');
    const feedbackBox = el('div', 'choice-feedback');
    feedbackBox.hidden = true;

    const advanceBtn = el('button', 'btn-primary', medTurnIndex < 2 ? 'Continue mediation' : 'Finish mediation');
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
        medScore += opt.scoreDelta;
        btn.classList.add(opt.scoreDelta >= 2 ? 'is-correct' : 'is-incorrect');
        feedbackBox.hidden = false;
        feedbackBox.textContent = opt.outcome;
        advanceBtn.hidden = false;
      });
      choicesWrap.appendChild(btn);
    });

    advanceBtn.addEventListener('click', () => {
      medTurnIndex += 1;
      renderMediationTurn();
    });

    medStageEl.append(choicesWrap, feedbackBox, advanceBtn);
  };

  medResetBtn.addEventListener('click', () => {
    medTurnIndex = 0;
    medScore = 0;
    renderMediationTurn();
  });

  // Tool 3: SLA Studio & Weeks 6-8 Mastery Log
  const subTabs = document.getElementById('guardrails301-subtabs');
  const subPanel = document.getElementById('guardrails301-panel');
  const paneSla = document.getElementById('guardrails301-pane-sla');
  const paneLog = document.getElementById('guardrails301-pane-log');

  setupTabKeyboardNav(
    subTabs,
    (tab) => {
      const showSla = tab.dataset.sub !== 'log';
      paneSla.hidden = !showSla;
      paneLog.hidden = showSla;
    },
    subPanel
  );

  const presetSelect = document.getElementById('sla301-preset');
  const titleInput = document.getElementById('sla301-title');
  const triggerInput = document.getElementById('sla301-trigger');
  const ruleInput = document.getElementById('sla301-rule');
  const ownerInput = document.getElementById('sla301-owner');
  const cadenceInput = document.getElementById('sla301-cadence');
  const previewBox = document.getElementById('sla301-preview');
  const slaCopyBtn = document.getElementById('sla301-copy-btn');
  const slaResetBtn = document.getElementById('sla301-reset-btn');

  function formatSlaAgreement() {
    const title = titleInput.value.trim() || 'Operating Agreement SLA';
    const trigger = triggerInput.value.trim() || '(Define recurring exception trigger)';
    const rule = ruleInput.value.trim() || '(Define pre-agreed intake rule & trade-off)';
    const owner = ownerInput.value.trim() || '(Define co-owners)';
    const cadence = cadenceInput.value.trim() || 'Monthly review';
    return [
      `Operating Agreement: ${title}`,
      `Trigger (3+ occurrences): ${trigger}`,
      `Pre-Agreed Rule & Trade-Off: ${rule}`,
      `Co-Owners: ${owner}`,
      `Review Cadence & Channel: ${cadence}`,
    ].join('\n');
  }

  function updateSlaPreviewAndSave(persist = true) {
    previewBox.textContent = formatSlaAgreement();
    if (persist) {
      const state = getPersonaState(activePersona.id);
      state.slaDraft301 = {
        presetId: presetSelect.value,
        title: titleInput.value,
        trigger: triggerInput.value,
        rule: ruleInput.value,
        owner: ownerInput.value,
        cadence: cadenceInput.value,
      };
      saveStore();
    }
  }

  function applySlaTemplate(templateId, persist = true) {
    const templates = activePersona.stage301.guardrailTemplates;
    if (templateId === 'custom') {
      titleInput.value = '';
      triggerInput.value = '';
      ruleInput.value = '';
      ownerInput.value = '';
      cadenceInput.value = 'Monthly VP Staff · #exec-ops';
    } else {
      const t = templates.find((item) => item.id === templateId) || templates[0];
      presetSelect.value = t.id;
      titleInput.value = t.name;
      triggerInput.value = t.trigger;
      ruleInput.value = t.rule;
      ownerInput.value = t.owner;
      cadenceInput.value = 'Monthly leadership sync · #exec-ops';
    }
    updateSlaPreviewAndSave(persist);
  }

  renderSlaStudio = () => {
    const state = getPersonaState(activePersona.id);
    const templates = activePersona.stage301.guardrailTemplates;
    presetSelect.innerHTML = '';
    templates.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      presetSelect.appendChild(opt);
    });
    const customOpt = document.createElement('option');
    customOpt.value = 'custom';
    customOpt.textContent = 'Custom Rule-of-Three SLA (blank)';
    presetSelect.appendChild(customOpt);

    const saved = state.slaDraft301 || {};
    const hasSavedDraft = Boolean(saved.title || saved.trigger || saved.rule || saved.owner || saved.cadence);
    if (hasSavedDraft) {
      const validPreset = templates.some((t) => t.id === saved.presetId) || saved.presetId === 'custom';
      presetSelect.value = validPreset ? saved.presetId : templates[0].id;
      titleInput.value = saved.title || '';
      triggerInput.value = saved.trigger || '';
      ruleInput.value = saved.rule || '';
      ownerInput.value = saved.owner || '';
      cadenceInput.value = saved.cadence || '';
      updateSlaPreviewAndSave(false);
    } else {
      applySlaTemplate(templates[0].id, false);
    }
  };

  presetSelect.addEventListener('change', () => applySlaTemplate(presetSelect.value, true));
  [titleInput, triggerInput, ruleInput, ownerInput, cadenceInput].forEach((inp) => {
    inp.addEventListener('input', () => updateSlaPreviewAndSave(true));
  });

  slaCopyBtn.addEventListener('click', () => {
    copyToClipboard(formatSlaAgreement(), slaCopyBtn, 'Copy operating agreement');
  });

  slaResetBtn.addEventListener('click', () => {
    applySlaTemplate(presetSelect.value, true);
  });

  // Mastery Log & Calibration (Core checks + 5 Capstone reps + Monthly calibration note)
  const coreListEl = document.getElementById('core301-checklist');
  const capstoneListEl = document.getElementById('capstone301-list');
  const monthlyNoteEl = document.getElementById('monthly301-note');

  renderMasteryLog = () => {
    const state = getPersonaState(activePersona.id);

    coreListEl.innerHTML = '';
    activePersona.stage301.practiceSequence.forEach((item) => {
      const row = el('div', 'mission-row');

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = `s301-core-${item.id}`;
      cb.checked = Boolean(state.checks301[item.id]);
      cb.addEventListener('change', () => {
        state.checks301[item.id] = cb.checked;
        saveStore();
        updateProgressCounters();
      });

      const content = el('div', 'mission-content');
      const label = document.createElement('label');
      label.htmlFor = `s301-core-${item.id}`;
      label.className = 'mission-title';
      label.textContent = `${item.title}: ${item.detail}`;

      content.appendChild(label);
      row.append(cb, content);
      coreListEl.appendChild(row);
    });

    capstoneListEl.innerHTML = '';
    activePersona.stage301DeepDive.capstoneMissions.forEach((m) => {
      const row = el('div', 'mission-row');

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = `s301-${m.key}`;
      cb.checked = Boolean(state.fieldLab301W8[m.key]);
      cb.addEventListener('change', () => {
        state.fieldLab301W8[m.key] = cb.checked;
        saveStore();
        updateProgressCounters();
      });

      const content = el('div', 'mission-content');
      const label = document.createElement('label');
      label.htmlFor = `s301-${m.key}`;
      label.className = 'mission-title';
      label.textContent = `${m.day}: ${m.title}`;

      const cue = el('p', 'mission-script-cue', m.scriptCue);

      const note = document.createElement('input');
      note.type = 'text';
      note.className = 'mission-note-input';
      note.placeholder = 'Log executive decision outcome or SLA link...';
      note.value = state.notes301W8[m.key] || '';
      note.addEventListener('input', () => {
        state.notes301W8[m.key] = note.value;
        saveStore();
      });

      content.append(label, cue, note);
      row.append(cb, content);
      capstoneListEl.appendChild(row);
    });

    monthlyNoteEl.value = state.monthlyNote301 || '';
  };

  monthlyNoteEl.addEventListener('input', () => {
    const state = getPersonaState(activePersona.id);
    state.monthlyNote301 = monthlyNoteEl.value;
    saveStore();
  });
}

/* 6. Readiness Export Static Binding */
function bindReadinessExportOnce() {
  const copySummaryBtn = document.getElementById('stage301-copy-summary-btn');
  const feedbackEl = document.getElementById('stage301-export-feedback');

  copySummaryBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    const deep = activePersona.stage301DeepDive;
    const briefsDone = deep.briefExercises.filter((ex) => state.briefs301[ex.id]).length;
    const medDone = deep.mediationScenarios.filter((sc) => state.mediations301[sc.id]).length;

    const lines = [
      `Stage 3: 301 Mastery (${activePersona.name}) Workbook Summary`,
      '',
      `5-Case Executive Briefs Framed: ${briefsDone} / ${deep.briefExercises.length}`,
      `3-Party Mediations Mastered: ${medDone} / ${deep.mediationScenarios.length}`,
      '',
      'Core Stage 3 Milestones:',
    ];
    activePersona.stage301.practiceSequence.forEach((item) => {
      const mark = state.checks301[item.id] ? '[x]' : '[ ]';
      lines.push(`${mark} ${item.title}`);
    });

    lines.push('', 'Weeks 6-8 Capstone Field Reps:');
    deep.capstoneMissions.forEach((m) => {
      const mark = state.fieldLab301W8[m.key] ? '[x]' : '[ ]';
      const note = state.notes301W8[m.key] ? ` | Note: ${state.notes301W8[m.key]}` : '';
      lines.push(`${mark} ${m.day}: ${m.title}${note}`);
    });

    lines.push('', 'Stage 3 Mastery Readiness:');
    deep.readinessChecks.forEach((r) => {
      const mark = state.checks301Ready[r.id] ? '[x]' : '[ ]';
      lines.push(`${mark} ${r.habit}`);
    });

    if (state.slaDraft301?.title || state.slaDraft301?.rule) {
      lines.push(
        '',
        'Drafted Operating Agreement SLA:',
        `Agreement: ${state.slaDraft301.title || 'Custom SLA'}`,
        `Trigger: ${state.slaDraft301.trigger || ''}`,
        `Rule: ${state.slaDraft301.rule || ''}`,
        `Owners: ${state.slaDraft301.owner || ''}`,
        `Cadence: ${state.slaDraft301.cadence || ''}`
      );
    }

    if (state.monthlyNote301) {
      lines.push('', `Monthly Calibration Note: ${state.monthlyNote301}`);
    }

    const summary = lines.join('\n');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summary).then(() => {
        feedbackEl.textContent = `${activePersona.name} Stage 3 mastery summary copied to clipboard.`;
      });
    } else {
      feedbackEl.textContent = 'Summary generated in browser state.';
    }
  });
}

function renderBriefTabsAndExercise(persona) {
  const caseTabsEl = document.getElementById('brief-case-tabs');
  caseTabsEl.innerHTML = '';

  const exercises = persona.stage301DeepDive.briefExercises;
  exercises.forEach((ex, idx) => {
    const btn = el('button', '', `Case ${idx + 1}`);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `brief-tab-${ex.id}`;
    btn.dataset.exId = ex.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    caseTabsEl.appendChild(btn);
  });

  setupTabKeyboardNav(caseTabsEl, (tab) => {
    const ex = exercises.find((item) => item.id === tab.dataset.exId);
    if (ex) renderBriefExercise(ex);
  });

  renderBriefExercise(exercises[0]);
}

function renderMediationTabsAndStart(persona) {
  const scenarioTabs = document.getElementById('med301-scenario-tabs');
  scenarioTabs.innerHTML = '';

  const scenarios = persona.stage301DeepDive.mediationScenarios;
  activeMediationScenario = scenarios[0];
  medTurnIndex = 0;
  medScore = 0;

  scenarios.forEach((sc, idx) => {
    const btn = el('button', '', sc.title);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `med301-tab-${sc.id}`;
    btn.dataset.scId = sc.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    scenarioTabs.appendChild(btn);
  });

  setupTabKeyboardNav(scenarioTabs, (tab) => {
    const next = scenarios.find((s) => s.id === tab.dataset.scId);
    if (next) {
      activeMediationScenario = next;
      medTurnIndex = 0;
      medScore = 0;
      renderMediationTurn();
    }
  });

  renderMediationTurn();
}

function renderReadinessChecklist(persona) {
  const listEl = document.getElementById('readiness301-checklist');
  const state = getPersonaState(persona.id);
  listEl.innerHTML = '';

  persona.stage301DeepDive.readinessChecks.forEach((item) => {
    const row = el('div', 'mission-row');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = item.id;
    cb.checked = Boolean(state.checks301Ready[item.id]);
    cb.addEventListener('change', () => {
      state.checks301Ready[item.id] = cb.checked;
      saveStore();
      updateProgressCounters();
    });

    const content = el('div', 'mission-content');
    const label = document.createElement('label');
    label.htmlFor = item.id;
    label.className = 'mission-title';
    label.textContent = item.habit;

    content.appendChild(label);
    row.append(cb, content);
    listEl.appendChild(row);
  });
}

function renderSequenceStrip() {
  const seqList = document.getElementById('stage301-studio-sequence');
  const state = getPersonaState(activePersona.id);
  const deep = activePersona.stage301DeepDive;

  const briefsDone = deep.briefExercises.filter((ex) => state.briefs301[ex.id]).length;
  const medDone = deep.mediationScenarios.filter((sc) => state.mediations301[sc.id]).length;
  const coreDone = activePersona.stage301.practiceSequence.filter((item) => state.checks301[item.id]).length;
  const capstoneDone = deep.capstoneMissions.filter((m) => state.fieldLab301W8[m.key]).length;
  const totalLog = activePersona.stage301.practiceSequence.length + deep.capstoneMissions.length;

  const steps = [
    {
      step: 1,
      title: 'Frame 5 executive trade-off briefs',
      detail: 'Eliminate workload defense and positional walls to score 100/100 Executive Poise.',
      count: `${briefsDone} / ${deep.briefExercises.length} framed`,
    },
    {
      step: 2,
      title: 'Master 3 multi-party mediations',
      detail: 'Surface shared interests across conflicting leaders and score 4+ of 6 per scenario.',
      count: `${medDone} / ${deep.mediationScenarios.length} mastered`,
    },
    {
      step: 3,
      title: 'Publish SLA & log 8 mastery checks',
      detail: 'Draft a Rule-of-Three operating agreement and complete Weeks 6–8 calibration reps.',
      count: `${coreDone + capstoneDone} / ${totalLog} completed`,
    },
  ];

  seqList.innerHTML = '';
  steps.forEach((item) => {
    const li = document.createElement('li');
    li.appendChild(el('span', 'sequence-step-num tabular-nums', `Step ${item.step} · ${item.count}`));
    li.appendChild(el('strong', '', item.title));
    li.appendChild(el('span', '', item.detail));
    seqList.appendChild(li);
  });
}

function updateProgressCounters() {
  const state = getPersonaState(activePersona.id);
  const deep = activePersona.stage301DeepDive;

  const briefsDone = deep.briefExercises.filter((ex) => state.briefs301[ex.id]).length;
  const medDone = deep.mediationScenarios.filter((sc) => state.mediations301[sc.id]).length;
  const coreTotal = activePersona.stage301.practiceSequence.length;
  const coreDone = activePersona.stage301.practiceSequence.filter((item) => state.checks301[item.id]).length;
  const capstoneTotal = deep.capstoneMissions.length;
  const capstoneDone = deep.capstoneMissions.filter((m) => state.fieldLab301W8[m.key]).length;
  const readyDone = deep.readinessChecks.filter((r) => state.checks301Ready[r.id]).length;

  document.getElementById('brief-case-completion').textContent = `${briefsDone} / ${deep.briefExercises.length} framed`;
  document.getElementById('med301-mastery-readout').textContent = `${medDone} / ${deep.mediationScenarios.length} mastered`;
  document.getElementById('mastery301-log-status').textContent = `${coreDone + capstoneDone} / ${coreTotal + capstoneTotal} completed`;

  document.getElementById('r301-briefs').textContent = `${briefsDone} / ${deep.briefExercises.length}`;
  document.getElementById('r301-mediations').textContent = `${medDone} / ${deep.mediationScenarios.length}`;
  document.getElementById('r301-core').textContent = `${coreDone} / ${coreTotal}`;
  document.getElementById('r301-capstone').textContent = `${capstoneDone} / ${capstoneTotal}`;
  document.getElementById('r301-ready').textContent = `${readyDone} / ${deep.readinessChecks.length}`;

  renderSequenceStrip();
}

function renderForPersona(persona) {
  activePersona = persona;

  document.title = `Stage 3: 301 Mastery (${persona.shortLabel}) | Stance Assertive Communication`;
  document.documentElement.dataset.persona = persona.id;

  // Hero & Section Copy
  if (persona.stage301Hero.heroImage) {
    document.getElementById('s301-hero-backdrop-img').src = persona.stage301Hero.heroImage;
  }
  document.getElementById('persona-context-line').textContent = `${persona.audienceTag} · Key stakeholders: ${persona.stakeholders}`;
  document.getElementById('s301-hero-heading').textContent = persona.stage301Hero.heading;
  document.getElementById('s301-hero-subtitle').textContent = persona.stage301Hero.subtitle;
  document.getElementById('alignment-intro').textContent = persona.stage301Hero.workbenchIntro;
  document.getElementById('shifts301-heading').textContent = persona.stage301Hero.shiftsHeading;
  document.getElementById('shifts301-p1').textContent = persona.stage301Hero.shiftsParagraph1;
  document.getElementById('shifts301-p2').textContent = persona.stage301Hero.shiftsParagraph2;
  document.getElementById('readiness301-intro').textContent = persona.stage301Hero.readinessIntro;
  document.getElementById('s301-footer-meta').textContent = `Stage 3: 301 Mastery (${persona.name}) · Connected to full eight-week curriculum`;

  // Shift filter tab labels
  document.getElementById('shift301-tab-all').textContent = persona.stage301Hero.poleLabels.all;
  document.getElementById('shift301-tab-workload').textContent = persona.stage301Hero.poleLabels.workload;
  document.getElementById('shift301-tab-positional').textContent = persona.stage301Hero.poleLabels.positional;

  syncPersonaSwitchers(persona.id);
  syncPersonaLinks(persona.id);

  renderAlignmentWorkbench(persona);
  renderShiftRows(activeShiftFilter);
  renderWeeks67Explorer(persona);
  renderWeek8Explorer(persona);
  renderBriefTabsAndExercise(persona);
  renderMediationTabsAndStart(persona);
  renderSlaStudio();
  renderMasteryLog();
  renderReadinessChecklist(persona);
  updateProgressCounters();
}

function switchPersona(nextId) {
  const resolvedId = setActivePersonaId(nextId);
  const nextPersona = getPersonaById(resolvedId);
  document.getElementById('stage301-export-feedback').textContent = '';
  renderForPersona(nextPersona);
}

function init() {
  setupHeaderAndNav();
  renderSiteFooter({
    currentStage: '301',
    metaId: 's301-footer-meta',
    defaultMeta: 'Stage 3: 301 Mastery (Weeks 6-8) · Connected to full eight-week curriculum',
  });
  bindShiftTableOnce();
  bindPracticeStudioOnce();
  bindReadinessExportOnce();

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
      renderBriefExercise(activeBriefExercise);
      renderMediationTurn();
      renderSlaStudio();
      renderMasteryLog();
      renderReadinessChecklist(activePersona);
      updateProgressCounters();
    }
  });
}

init();
