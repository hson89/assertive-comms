import { getToneLexicon } from './src/core-curriculum.js';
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
let activeWeeks34Id = null;
let activeWeek5Id = null;
let activeFieldLabWeek = 'weeks34';

// Pre-Draft Workbench state
let activePredraftExercise = activePersona.stage201DeepDive.predraftExercises[0];

// Roleplay simulator state
let activeRoleplayScenario = activePersona.stage201DeepDive.roleplayScenarios[0];
let roleplayTurnIndex = 0;
let roleplayScore = 0;

// Static render hooks initialized once in init()
let renderShiftRows = () => {};
let renderPredraftExercise = () => {};
let updatePredraftDraft = () => {};
let syncPredraftCompleteButton = () => {};
let renderRoleplayTurn = () => {};
let renderFieldLabWeek = () => {};

/* 1. Tension Navigator Workbench */
function renderTensionWorkbench(persona) {
  const tabsEl = document.getElementById('tension-trigger-tabs');
  const panelEl = document.getElementById('tension-panel');
  tabsEl.innerHTML = '';

  const triggers = persona.stage201DeepDive.tensionTriggers;

  function renderTrigger(trigger) {
    panelEl.innerHTML = '';

    const incoming = el('div', 'reflex-incoming');
    incoming.appendChild(el('div', 'sprint-ping-meta', `${trigger.sender} · ${trigger.context}`));
    incoming.appendChild(el('p', 'reflex-ping-quote', trigger.incomingPing));
    incoming.appendChild(
      el(
        'p',
        'tension-diagnosis-line',
        `Root tension: ${trigger.tensionType} · Recommended move: ${trigger.recommendedMove}`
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
        ['Tension diagnosis', p.diagnosis],
        ['Verbal signal', p.verbalLeak],
        ['Downstream effect', p.downstreamEffect],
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
    btn.id = `tension-tab-${tr.id}`;
    btn.dataset.triggerId = tr.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `tension-tab-${triggers[0].id}`);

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

/* 2. Executive Language & De-escalation Shifts Table (Static tabs bound once) */
function bindShiftTableOnce() {
  const tabsEl = document.getElementById('shift-filter-tabs');
  const panelEl = document.getElementById('shift-table-panel');
  const tbody = document.getElementById('shift-table-body');

  renderShiftRows = (poleFilter) => {
    activeShiftFilter = poleFilter;
    tbody.innerHTML = '';
    const shifts = activePersona.stage201DeepDive.phraseShifts;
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

/* 3. Weeks 3-4 Applied Frameworks Explorer */
function renderWeeks34Explorer(persona) {
  const tabsEl = document.getElementById('weeks34-fw-tabs');
  const panelEl = document.getElementById('weeks34-fw-panel');
  tabsEl.innerHTML = '';

  const modules = persona.stage201DeepDive.weeks34Modules;
  const initialMod = modules.find((m) => m.id === activeWeeks34Id) || modules[0];

  function renderModule(mod) {
    activeWeeks34Id = mod.id;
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
    clauseTabs.setAttribute('aria-label', `${mod.name} move components`);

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
      btn.id = `s201-clause-${mod.id}-${idx}`;
      btn.dataset.clauseIdx = String(idx);
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      clauseTabs.appendChild(btn);
    });

    clauseStage.setAttribute('aria-labelledby', `s201-clause-${mod.id}-0`);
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
    btn.id = `w34-tab-${mod.id}`;
    btn.dataset.modId = mod.id;
    btn.setAttribute('aria-selected', mod.id === initialMod.id ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `w34-tab-${initialMod.id}`);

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

/* 4. Week 5 Multi-Turn & Executive Poise Explorer (Dark Band) */
function renderWeek5Explorer(persona) {
  const tabsEl = document.getElementById('week5-fw-tabs');
  const panelEl = document.getElementById('week5-fw-panel');
  tabsEl.innerHTML = '';

  const modules = persona.stage201DeepDive.week5Modules;
  const initialMod = modules.find((m) => m.id === activeWeek5Id) || modules[0];

  function renderWeek5Module(mod) {
    activeWeek5Id = mod.id;
    panelEl.innerHTML = '';

    const head = el('div', 'week2-panel-head');
    head.appendChild(el('h3', '', `${mod.name} (${mod.weekRange}): ${mod.tagline}`));
    head.appendChild(el('p', 'week2-rule-line', mod.ruleTitle));
    head.appendChild(el('p', 'week2-summary', mod.summary));

    const exchangeGrid = el('div', 'escalation-compare');

    const turnBox = el('div', 'compare-panel');
    turnBox.appendChild(el('span', 'compare-label', 'Turn 1 anchor + Turn 2 escalation'));
    turnBox.appendChild(el('p', 'compare-text', `Turn 1: ${mod.turn1}\n\nPushback (Turn 2): ${mod.pushback}`));

    const compareBox = el('div', 'compare-panel is-strong');
    compareBox.appendChild(el('span', 'compare-label', 'Calm Week 5 hold vs. detour trap'));
    compareBox.appendChild(el('p', 'compare-text', `Calm hold: ${mod.calmHold}\n\nAvoid (detour trap): ${mod.detourMistake}`));

    exchangeGrid.append(turnBox, compareBox);

    const drillsWrap = el('div', 'playbook-stack week2-drills');
    mod.drills.forEach((d) => {
      const details = document.createElement('details');
      details.className = 'playbook-details details-dark';
      const summary = el('summary', '', d.title);
      const body = el('div', 'details-body');
      body.appendChild(el('p', 'week2-bait', `Stakeholder bait: ${d.bait}`));
      body.appendChild(el('p', 'week2-hold-reply', `Week 5 move: ${d.hold}`));
      details.append(summary, body);
      drillsWrap.appendChild(details);
    });

    panelEl.append(head, exchangeGrid, drillsWrap);
  }

  modules.forEach((mod) => {
    const btn = el('button', '', mod.name);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `w5-tab-${mod.id}`;
    btn.dataset.modId = mod.id;
    btn.setAttribute('aria-selected', mod.id === initialMod.id ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `w5-tab-${initialMod.id}`);

  setupTabKeyboardNav(
    tabsEl,
    (tab) => {
      const mod = modules.find((item) => item.id === tab.dataset.modId);
      if (mod) renderWeek5Module(mod);
    },
    panelEl
  );

  renderWeek5Module(initialMod);
}

/* 5. Stage 2 Practice Studio Static Bindings */
function bindPracticeStudioOnce() {
  const studioTabs = document.getElementById('studio201-lab-tabs');
  const panes = {
    predraft: document.getElementById('studio201-pane-predraft'),
    roleplay: document.getElementById('studio201-pane-roleplay'),
    fieldlab: document.getElementById('studio201-pane-fieldlab'),
  };

  setupTabKeyboardNav(studioTabs, (tab) => {
    Object.entries(panes).forEach(([key, pane]) => {
      pane.hidden = key !== tab.dataset.lab;
    });
  });

  // Tool 1: 5-Scenario Pre-Draft Workbench + Live Executive Tone Scanner
  const contextEl = document.getElementById('predraft-context-label');
  const tensionEl = document.getElementById('predraft-tension-label');
  const trapEl = document.getElementById('predraft-trap-label');
  const originalBox = document.getElementById('predraft-original-box');
  const guidingEl = document.getElementById('predraft-guiding-prompt');
  const sampleDetails = document.getElementById('predraft-sample-details');
  const sampleTextEl = document.getElementById('predraft-sample-text');

  const label1 = document.getElementById('predraft-l1');
  const label2 = document.getElementById('predraft-l2');
  const label3 = document.getElementById('predraft-l3');
  const label4 = document.getElementById('predraft-l4');

  const input1 = document.getElementById('predraft-f1');
  const input2 = document.getElementById('predraft-f2');
  const input3 = document.getElementById('predraft-f3');
  const input4 = document.getElementById('predraft-f4');

  const toneStatusEl = document.getElementById('predraft-tone-status');
  const previewTextEl = document.getElementById('predraft-preview-text');
  const warningsTextEl = document.getElementById('predraft-warnings-text');
  const completeBtn = document.getElementById('predraft-complete-btn');
  const copyBtn = document.getElementById('predraft-copy-btn');
  const fillSampleBtn = document.getElementById('predraft-fill-sample-btn');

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
      mark.className = ex.trapPole === 'aggressive' ? 'tone-blame' : 'tone-hedge';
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

  updatePredraftDraft = (persist = true) => {
    const state = getPersonaState(activePersona.id);
    const draft = {
      f1: input1.value,
      f2: input2.value,
      f3: input3.value,
      f4: input4.value,
    };
    if (persist) {
      state.predraftDrafts201[activePredraftExercise.id] = draft;
      saveStore();
      updateProgressCounters();
    }

    const parts = [draft.f1.trim(), draft.f2.trim(), draft.f3.trim(), draft.f4.trim()].filter(Boolean);
    const assembled = parts.join(' ');
    previewTextEl.textContent = assembled || 'Fill in the four Stage 2 fields above to verify a 100/100 Executive Poise draft.';

    if (!assembled) {
      toneStatusEl.textContent = 'Awaiting draft';
      toneStatusEl.style.color = 'var(--ink-muted)';
      warningsTextEl.textContent = '';
      return;
    }

    const lexicon = getToneLexicon(activePersona);
    const blameResult = countMatches(assembled, lexicon.blamePhrases);
    const hedgeResult = countMatches(assembled, lexicon.hedges);
    const score = Math.max(0, 100 - blameResult.count * 18 - hedgeResult.count * 10);

    if (blameResult.count === 0 && hedgeResult.count === 0 && parts.length === 4) {
      toneStatusEl.textContent = `Poise ${score} / 100 · Ready`;
      toneStatusEl.style.color = 'var(--sem-assertive)';
      warningsTextEl.textContent = 'All four Stage 2 parts complete with zero hedges or blame phrases.';
    } else if (blameResult.count === 0 && hedgeResult.count === 0) {
      toneStatusEl.textContent = `Poise ${score} / 100 · ${parts.length} of 4 filled`;
      toneStatusEl.style.color = 'var(--accent)';
      warningsTextEl.textContent = 'Zero leaks detected so far. Complete all four fields for a full pre-draft.';
    } else {
      toneStatusEl.textContent = `Poise ${score} / 100 · Tighten`;
      toneStatusEl.style.color = 'var(--sem-passive)';
      const notes = [];
      if (blameResult.matched.length) notes.push(`Remove blame: ${blameResult.matched.join(', ')}`);
      if (hedgeResult.matched.length) notes.push(`Cut hedges: ${hedgeResult.matched.join(', ')}`);
      warningsTextEl.textContent = notes.join(' | ');
    }
  };

  syncPredraftCompleteButton = () => {
    const state = getPersonaState(activePersona.id);
    const done = Boolean(state.predrafts201[activePredraftExercise.id]);
    completeBtn.textContent = done ? 'Pre-drafted (click to unmark)' : 'Mark pre-draft ready';
  };

  renderPredraftExercise = (ex) => {
    const state = getPersonaState(activePersona.id);
    activePredraftExercise = ex;
    contextEl.textContent = ex.senderContext;
    tensionEl.textContent = `Tension & move: ${ex.tensionType}`;
    trapEl.textContent = `Default trap: ${ex.postureTrap}`;
    renderOriginalWithHighlights(ex);
    guidingEl.textContent = `Pre-draft goal: ${ex.guidingPrompt}`;
    sampleDetails.open = false;
    sampleTextEl.textContent = `${ex.sampleRewrite.f1} ${ex.sampleRewrite.f2} ${ex.sampleRewrite.f3} ${ex.sampleRewrite.f4}`;

    label1.textContent = ex.fieldLabels.f1;
    label2.textContent = ex.fieldLabels.f2;
    label3.textContent = ex.fieldLabels.f3;
    label4.textContent = ex.fieldLabels.f4;

    const saved = state.predraftDrafts201[ex.id] || {};
    input1.value = saved.f1 || '';
    input2.value = saved.f2 || '';
    input3.value = saved.f3 || '';
    input4.value = saved.f4 || '';

    syncPredraftCompleteButton();
    updatePredraftDraft(false);
  };

  [input1, input2, input3, input4].forEach((inp) => {
    inp.addEventListener('input', () => updatePredraftDraft(true));
  });

  fillSampleBtn.addEventListener('click', () => {
    input1.value = activePredraftExercise.sampleRewrite.f1;
    input2.value = activePredraftExercise.sampleRewrite.f2;
    input3.value = activePredraftExercise.sampleRewrite.f3;
    input4.value = activePredraftExercise.sampleRewrite.f4;
    updatePredraftDraft(true);
  });

  completeBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    state.predrafts201[activePredraftExercise.id] = !state.predrafts201[activePredraftExercise.id];
    syncPredraftCompleteButton();
    saveStore();
    updateProgressCounters();
  });

  copyBtn.addEventListener('click', () => {
    const text = previewTextEl.textContent.trim();
    if (text) copyToClipboard(text, copyBtn, 'Copy draft');
  });

  // Tool 2: 3-Turn Pushback Simulator
  const turnIndicator = document.getElementById('rp201-turn-indicator');
  const masteryReadout = document.getElementById('rp201-mastery-readout');
  const rpResetBtn = document.getElementById('rp201-reset-btn');
  const rpStageEl = document.getElementById('rp201-stage');

  renderRoleplayTurn = () => {
    const state = getPersonaState(activePersona.id);
    const scenarios = activePersona.stage201DeepDive.roleplayScenarios;
    const masteredCount = scenarios.filter((sc) => state.roleplays201[sc.id]).length;
    masteryReadout.textContent = `${masteredCount} / ${scenarios.length} mastered`;

    rpStageEl.innerHTML = '';

    if (roleplayTurnIndex >= activeRoleplayScenario.turns.length) {
      turnIndicator.textContent = 'Completed (3 of 3)';
      const mastered = roleplayScore >= 4;
      if (mastered && !state.roleplays201[activeRoleplayScenario.id]) {
        state.roleplays201[activeRoleplayScenario.id] = true;
        saveStore();
        updateProgressCounters();
      }
      const updatedMastered = scenarios.filter((sc) => state.roleplays201[sc.id]).length;
      masteryReadout.textContent = `${updatedMastered} / ${scenarios.length} mastered`;

      const summary = el('div');
      summary.appendChild(el('h3', '', `Roleplay complete with ${activeRoleplayScenario.counterpart}`));
      const rating = roleplayScore >= 5
        ? 'High composure and partnership (scenario mastered)'
        : roleplayScore >= 4
          ? 'Strong Stage 2 alignment (scenario mastered)'
          : roleplayScore >= 2
            ? 'Mixed alignment — score 4+ of 6 to mark scenario mastered'
            : 'Boundary slipped or triggered defensiveness — retry to lock Turn-2 composure';
      summary.appendChild(
        el(
          'p',
          'framework-summary',
          `Composure score: ${roleplayScore} / 6 (${rating}). Focus: ${activeRoleplayScenario.frameworkFocus}.`
        )
      );
      rpStageEl.appendChild(summary);
      return;
    }

    const turn = activeRoleplayScenario.turns[roleplayTurnIndex];
    turnIndicator.textContent = `Turn ${roleplayTurnIndex + 1} of ${activeRoleplayScenario.turns.length}`;

    rpStageEl.appendChild(
      el('div', 'sprint-ping-meta', `${activeRoleplayScenario.counterpart} · ${activeRoleplayScenario.frameworkFocus}`)
    );
    rpStageEl.appendChild(el('p', 'roleplay-counterpart-msg', turn.prompt));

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

    rpStageEl.append(choicesWrap, feedbackBox, advanceBtn);
  };

  rpResetBtn.addEventListener('click', () => {
    roleplayTurnIndex = 0;
    roleplayScore = 0;
    renderRoleplayTurn();
  });

  // Tool 3: 3-Week Field Lab (Weeks 3-4 synced with index.html + Week 5 reps)
  const weekTabs = document.getElementById('fieldlab-week-tabs');
  const weekPanel = document.getElementById('fieldlab-week-panel');
  const listEl = document.getElementById('fieldlab-201-list');

  renderFieldLabWeek = (weekKey) => {
    activeFieldLabWeek = weekKey;
    listEl.innerHTML = '';
    const state = getPersonaState(activePersona.id);

    if (weekKey === 'weeks34') {
      activePersona.stage201.fieldLabMissions.forEach((m) => {
        const row = el('div', 'mission-row');

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.id = `s201-${m.id}`;
        cb.checked = Boolean(state.fieldLab201[m.id]);
        cb.addEventListener('change', () => {
          state.fieldLab201[m.id] = cb.checked;
          saveStore();
          updateProgressCounters();
        });

        const content = el('div', 'mission-content');
        const label = document.createElement('label');
        label.htmlFor = `s201-${m.id}`;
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
        listEl.appendChild(row);
      });
    } else {
      activePersona.stage201DeepDive.week5Missions.forEach((m) => {
        const row = el('div', 'mission-row');

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.id = `s201-${m.key}`;
        cb.checked = Boolean(state.fieldLab201W5[m.key]);
        cb.addEventListener('change', () => {
          state.fieldLab201W5[m.key] = cb.checked;
          saveStore();
          updateProgressCounters();
        });

        const content = el('div', 'mission-content');
        const label = document.createElement('label');
        label.htmlFor = `s201-${m.key}`;
        label.className = 'mission-title';
        label.textContent = `${m.day}: ${m.title}`;

        const cue = el('p', 'mission-script-cue', m.scriptCue);

        const note = document.createElement('input');
        note.type = 'text';
        note.className = 'mission-note-input';
        note.placeholder = 'Log pushback outcome or Turn-2 refinement...';
        note.value = state.notes201W5[m.key] || '';
        note.addEventListener('input', () => {
          state.notes201W5[m.key] = note.value;
          saveStore();
        });

        content.append(label, cue, note);
        row.append(cb, content);
        listEl.appendChild(row);
      });
    }
  };

  setupTabKeyboardNav(
    weekTabs,
    (tab) => {
      renderFieldLabWeek(tab.dataset.week || 'weeks34');
    },
    weekPanel
  );
}

/* 6. Readiness Export Static Binding */
function bindReadinessExportOnce() {
  const copySummaryBtn = document.getElementById('stage201-copy-summary-btn');
  const feedbackEl = document.getElementById('stage201-export-feedback');

  copySummaryBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    const deep = activePersona.stage201DeepDive;
    const predraftsDone = deep.predraftExercises.filter((ex) => state.predrafts201[ex.id]).length;
    const roleplaysDone = deep.roleplayScenarios.filter((sc) => state.roleplays201[sc.id]).length;

    const lines = [
      `Stage 2: 201 Applied (${activePersona.name}) Workbook Summary`,
      '',
      `5-Scenario Pre-Drafts Completed: ${predraftsDone} / ${deep.predraftExercises.length}`,
      `3-Turn Pushback Roleplays Mastered: ${roleplaysDone} / ${deep.roleplayScenarios.length}`,
      '',
      'Weeks 3-4 Field Lab Missions:',
    ];
    activePersona.stage201.fieldLabMissions.forEach((m) => {
      const mark = state.fieldLab201[m.id] ? '[x]' : '[ ]';
      const note = state.notes201[m.id] ? ` | Note: ${state.notes201[m.id]}` : '';
      lines.push(`${mark} ${m.framework}: ${m.task}${note}`);
    });
    lines.push('', 'Week 5 Multi-Turn Reps:');
    deep.week5Missions.forEach((m) => {
      const mark = state.fieldLab201W5[m.key] ? '[x]' : '[ ]';
      const note = state.notes201W5[m.key] ? ` | Note: ${state.notes201W5[m.key]}` : '';
      lines.push(`${mark} ${m.day}: ${m.title}${note}`);
    });
    lines.push('', 'Stage 2 Readiness Habits:');
    deep.readinessChecks.forEach((r) => {
      const mark = state.checks201Ready[r.id] ? '[x]' : '[ ]';
      lines.push(`${mark} ${r.habit}`);
    });

    const summary = lines.join('\n');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summary).then(() => {
        feedbackEl.textContent = `${activePersona.name} Stage 2 summary copied to clipboard.`;
      });
    } else {
      feedbackEl.textContent = 'Summary generated in browser state.';
    }
  });
}

function renderPredraftTabsAndExercise(persona) {
  const caseTabsEl = document.getElementById('predraft-case-tabs');
  caseTabsEl.innerHTML = '';

  const exercises = persona.stage201DeepDive.predraftExercises;
  exercises.forEach((ex, idx) => {
    const btn = el('button', '', `Case ${idx + 1}`);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `predraft-tab-${ex.id}`;
    btn.dataset.exId = ex.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    caseTabsEl.appendChild(btn);
  });

  setupTabKeyboardNav(caseTabsEl, (tab) => {
    const ex = exercises.find((item) => item.id === tab.dataset.exId);
    if (ex) renderPredraftExercise(ex);
  });

  renderPredraftExercise(exercises[0]);
}

function renderRoleplayTabsAndStart(persona) {
  const scenarioTabs = document.getElementById('rp201-scenario-tabs');
  scenarioTabs.innerHTML = '';

  const scenarios = persona.stage201DeepDive.roleplayScenarios;
  activeRoleplayScenario = scenarios[0];
  roleplayTurnIndex = 0;
  roleplayScore = 0;

  scenarios.forEach((sc, idx) => {
    const btn = el('button', '', sc.title);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `rp201-tab-${sc.id}`;
    btn.dataset.scId = sc.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    scenarioTabs.appendChild(btn);
  });

  setupTabKeyboardNav(scenarioTabs, (tab) => {
    const next = scenarios.find((s) => s.id === tab.dataset.scId);
    if (next) {
      activeRoleplayScenario = next;
      roleplayTurnIndex = 0;
      roleplayScore = 0;
      renderRoleplayTurn();
    }
  });

  renderRoleplayTurn();
}

function renderReadinessChecklist(persona) {
  const listEl = document.getElementById('readiness201-checklist');
  const state = getPersonaState(persona.id);
  listEl.innerHTML = '';

  persona.stage201DeepDive.readinessChecks.forEach((item) => {
    const row = el('div', 'mission-row');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = item.id;
    cb.checked = Boolean(state.checks201Ready[item.id]);
    cb.addEventListener('change', () => {
      state.checks201Ready[item.id] = cb.checked;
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
  const seqList = document.getElementById('stage201-studio-sequence');
  const state = getPersonaState(activePersona.id);
  const deep = activePersona.stage201DeepDive;

  const predraftsDone = deep.predraftExercises.filter((ex) => state.predrafts201[ex.id]).length;
  const roleplaysDone = deep.roleplayScenarios.filter((sc) => state.roleplays201[sc.id]).length;
  const w34Done = activePersona.stage201.fieldLabMissions.filter((m) => state.fieldLab201[m.id]).length;
  const w5Done = deep.week5Missions.filter((m) => state.fieldLab201W5[m.key]).length;

  const steps = [
    {
      step: 1,
      title: 'Pre-draft 5 stakeholder cases',
      detail: 'Strip hedges and blame to reach 100/100 Executive Poise with structured Conditional Options.',
      count: `${predraftsDone} / ${deep.predraftExercises.length} ready`,
    },
    {
      step: 2,
      title: 'Master 3 pushback roleplays',
      detail: 'Hold composure across all 3 turns and score 4+ of 6 in each executive scenario.',
      count: `${roleplaysDone} / ${deep.roleplayScenarios.length} mastered`,
    },
    {
      step: 3,
      title: 'Log 12 live field reps',
      detail: 'Apply Weeks 3-4 frameworks and Week 5 multi-turn holds in real conversations.',
      count: `${w34Done + w5Done} / 12 completed`,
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
  const deep = activePersona.stage201DeepDive;

  const predraftsDone = deep.predraftExercises.filter((ex) => state.predrafts201[ex.id]).length;
  const roleplaysDone = deep.roleplayScenarios.filter((sc) => state.roleplays201[sc.id]).length;
  const w34Done = activePersona.stage201.fieldLabMissions.filter((m) => state.fieldLab201[m.id]).length;
  const w5Done = deep.week5Missions.filter((m) => state.fieldLab201W5[m.key]).length;
  const readyDone = deep.readinessChecks.filter((r) => state.checks201Ready[r.id]).length;

  document.getElementById('predraft-case-completion').textContent = `${predraftsDone} / ${deep.predraftExercises.length} pre-drafted`;
  document.getElementById('rp201-mastery-readout').textContent = `${roleplaysDone} / ${deep.roleplayScenarios.length} mastered`;
  document.getElementById('fieldlab-12-status').textContent = `${w34Done + w5Done} / 12 completed`;

  document.getElementById('r201-predrafts').textContent = `${predraftsDone} / ${deep.predraftExercises.length}`;
  document.getElementById('r201-roleplays').textContent = `${roleplaysDone} / ${deep.roleplayScenarios.length}`;
  document.getElementById('r201-w34').textContent = `${w34Done} / ${activePersona.stage201.fieldLabMissions.length}`;
  document.getElementById('r201-w5').textContent = `${w5Done} / ${deep.week5Missions.length}`;
  document.getElementById('r201-ready').textContent = `${readyDone} / ${deep.readinessChecks.length}`;

  renderSequenceStrip();
}

function renderForPersona(persona) {
  activePersona = persona;

  document.title = `Stage 2: 201 Applied (${persona.shortLabel}) | Stance Assertive Communication`;
  document.documentElement.dataset.persona = persona.id;

  // Hero & Section Copy
  if (persona.stage201Hero.heroImage) {
    document.getElementById('s201-hero-backdrop-img').src = persona.stage201Hero.heroImage;
  }
  document.getElementById('persona-context-line').textContent = `${persona.audienceTag} · Key stakeholders: ${persona.stakeholders}`;
  document.getElementById('s201-hero-heading').textContent = persona.stage201Hero.heading;
  document.getElementById('s201-hero-subtitle').textContent = persona.stage201Hero.subtitle;
  document.getElementById('tension-intro').textContent = persona.stage201Hero.workbenchIntro;
  document.getElementById('shifts-heading').textContent = persona.stage201Hero.shiftsHeading;
  document.getElementById('shifts-p1').textContent = persona.stage201Hero.shiftsParagraph1;
  document.getElementById('shifts-p2').textContent = persona.stage201Hero.shiftsParagraph2;
  document.getElementById('readiness201-intro').textContent = persona.stage201Hero.readinessIntro;
  document.getElementById('s201-footer-meta').textContent = `Stage 2: 201 Applied (${persona.name}) · Connected to full eight-week curriculum`;

  // Shift filter tab labels
  document.getElementById('shift-tab-all').textContent = persona.stage201Hero.poleLabels.all;
  document.getElementById('shift-tab-hedge').textContent = persona.stage201Hero.poleLabels.hedge;
  document.getElementById('shift-tab-wall').textContent = persona.stage201Hero.poleLabels.wall;

  syncPersonaSwitchers(persona.id);
  syncPersonaLinks(persona.id);

  renderTensionWorkbench(persona);
  renderShiftRows(activeShiftFilter);
  renderWeeks34Explorer(persona);
  renderWeek5Explorer(persona);
  renderPredraftTabsAndExercise(persona);
  renderRoleplayTabsAndStart(persona);
  renderFieldLabWeek(activeFieldLabWeek);
  renderReadinessChecklist(persona);
  updateProgressCounters();
}

function switchPersona(nextId) {
  const resolvedId = setActivePersonaId(nextId);
  const nextPersona = getPersonaById(resolvedId);
  document.getElementById('stage201-export-feedback').textContent = '';
  renderForPersona(nextPersona);
}

function init() {
  setupHeaderAndNav();
  renderSiteFooter({
    currentStage: '201',
    metaId: 's201-footer-meta',
    defaultMeta: 'Stage 2: 201 Applied (Weeks 3-5) · Connected to full eight-week curriculum',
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
      renderPredraftExercise(activePredraftExercise);
      renderRoleplayTurn();
      renderFieldLabWeek(activeFieldLabWeek);
      renderReadinessChecklist(activePersona);
      updateProgressCounters();
    }
  });
}

init();
