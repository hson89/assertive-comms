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
let activePoleFilter = 'all';
let activeWeek1Id = null;
let activeWeek2Id = null;
let activeMissionWeek = 'week1';

// Audit workbench state
let activeAuditExercise = activePersona.stage101DeepDive.auditExercises[0];

// Sprint drill state
let sprintSecondsLeft = 60;
let sprintTimerId = null;
let sprintPromptIdx = 0;

// Static render hooks initialized once in init()
let renderPhraseRows = () => {};
let renderAuditExercise = () => {};
let updateAuditDraft = () => {};
let syncAuditCompleteButton = () => {};
let renderSprintPrompt = () => {};
let stopSprintTimer = () => {};
let renderMissionWeek = () => {};

/* 1. Reflex Calibrator Workbench */
function renderReflexWorkbench(persona) {
  const tabsEl = document.getElementById('reflex-trigger-tabs');
  const panelEl = document.getElementById('reflex-panel');
  tabsEl.innerHTML = '';

  const triggers = persona.stage101DeepDive.pressureTriggers;

  function renderTrigger(trigger) {
    panelEl.innerHTML = '';

    const incoming = el('div', 'reflex-incoming');
    incoming.appendChild(el('div', 'sprint-ping-meta', `${trigger.sender} · ${trigger.context}`));
    incoming.appendChild(el('p', 'reflex-ping-quote', trigger.incomingPing));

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
        ['Internal reflex cue', p.bodyCue],
        ['Language signal', p.verbalLeak],
        ['30-day downstream effect', p.thirtyDayCost],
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
    btn.id = `reflex-tab-${tr.id}`;
    btn.dataset.triggerId = tr.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `reflex-tab-${triggers[0].id}`);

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

/* 2. Posture Phrase Translation Table (Static tabs bound once) */
function bindPhraseTableOnce() {
  const tabsEl = document.getElementById('phrase-filter-tabs');
  const panelEl = document.getElementById('phrase-table-panel');
  const tbody = document.getElementById('phrase-table-body');

  renderPhraseRows = (poleFilter) => {
    activePoleFilter = poleFilter;
    tbody.innerHTML = '';
    const shifts = activePersona.stage101DeepDive.phraseShifts;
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
      renderPhraseRows(tab.dataset.pole || 'all');
    },
    panelEl
  );
}

/* 3. Week 1 Interactive Framework Anatomy & Field Playbooks */
function renderWeek1Explorer(persona) {
  const tabsEl = document.getElementById('week1-fw-tabs');
  const panelEl = document.getElementById('week1-fw-panel');
  tabsEl.innerHTML = '';

  const modules = persona.stage101DeepDive.week1Modules;
  const initialMod = modules.find((m) => m.id === activeWeek1Id) || modules[0];

  function renderModule(mod) {
    activeWeek1Id = mod.id;
    panelEl.innerHTML = '';

    const layout = el('div', 'framework-layout');

    const left = el('div', 'week1-overview-col');
    left.appendChild(el('h3', '', `${mod.name} (${mod.dayRange}): ${mod.tagline}`));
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
    right.appendChild(el('div', 'reframe-label is-assertive', 'Interactive clause anatomy'));
    right.appendChild(el('p', 'scanner-hint', mod.anatomyIntro));

    const clauseTabs = el('div', 'segmented-control');
    clauseTabs.setAttribute('role', 'tablist');
    clauseTabs.setAttribute('aria-label', `${mod.name} sentence clauses`);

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
      btn.id = `clause-${mod.id}-${idx}`;
      btn.dataset.clauseIdx = String(idx);
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      clauseTabs.appendChild(btn);
    });

    clauseStage.setAttribute('aria-labelledby', `clause-${mod.id}-0`);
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
    const btn = el('button', '', `${mod.name} (${mod.dayRange})`);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `w1-tab-${mod.id}`;
    btn.dataset.modId = mod.id;
    btn.setAttribute('aria-selected', mod.id === initialMod.id ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `w1-tab-${initialMod.id}`);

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

/* 4. Week 2 Pushback Anatomy Explorer (Dark Band) */
function renderWeek2Explorer(persona) {
  const tabsEl = document.getElementById('week2-fw-tabs');
  const panelEl = document.getElementById('week2-fw-panel');
  tabsEl.innerHTML = '';

  const modules = persona.stage101DeepDive.week2Modules;
  const initialMod = modules.find((m) => m.id === activeWeek2Id) || modules[0];

  function renderWeek2Module(mod) {
    activeWeek2Id = mod.id;
    panelEl.innerHTML = '';

    const head = el('div', 'week2-panel-head');
    head.appendChild(el('h3', '', `${mod.name} (${mod.dayRange}): ${mod.tagline}`));
    head.appendChild(el('p', 'week2-rule-line', mod.ruleTitle));
    head.appendChild(el('p', 'week2-summary', mod.summary));

    const exchangeGrid = el('div', 'escalation-compare');

    const turnBox = el('div', 'compare-panel');
    turnBox.appendChild(el('span', 'compare-label', 'Turn 1 boundary + Turn 2 pushback'));
    turnBox.appendChild(el('p', 'compare-text', `You (Turn 1): ${mod.turn1}\n\nPushback (Turn 2): ${mod.pushback}`));

    const compareBox = el('div', 'compare-panel is-strong');
    compareBox.appendChild(el('span', 'compare-label', 'Calm Week 2 hold vs. detour trap'));
    compareBox.appendChild(el('p', 'compare-text', `Calm hold: ${mod.calmHold}\n\nAvoid (detour trap): ${mod.detourMistake}`));

    exchangeGrid.append(turnBox, compareBox);

    const drillsWrap = el('div', 'playbook-stack week2-drills');
    mod.drills.forEach((d) => {
      const details = document.createElement('details');
      details.className = 'playbook-details details-dark';
      const summary = el('summary', '', d.title);
      const body = el('div', 'details-body');
      body.appendChild(el('p', 'week2-bait', `Pushback bait: ${d.bait}`));
      body.appendChild(el('p', 'week2-hold-reply', `Week 2 reply: ${d.hold}`));
      details.append(summary, body);
      drillsWrap.appendChild(details);
    });

    panelEl.append(head, exchangeGrid, drillsWrap);
  }

  modules.forEach((mod) => {
    const btn = el('button', '', `${mod.name} (${mod.dayRange})`);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `w2-tab-${mod.id}`;
    btn.dataset.modId = mod.id;
    btn.setAttribute('aria-selected', mod.id === initialMod.id ? 'true' : 'false');
    tabsEl.appendChild(btn);
  });

  panelEl.setAttribute('aria-labelledby', `w2-tab-${initialMod.id}`);

  setupTabKeyboardNav(
    tabsEl,
    (tab) => {
      const mod = modules.find((item) => item.id === tab.dataset.modId);
      if (mod) renderWeek2Module(mod);
    },
    panelEl
  );

  renderWeek2Module(initialMod);
}

/* 5. Stage 1 Practice Studio Static Bindings */
function bindPracticeStudioOnce() {
  const studioTabs = document.getElementById('studio-lab-tabs');
  const panes = {
    audit: document.getElementById('studio-pane-audit'),
    sprint: document.getElementById('studio-pane-sprint'),
    missions: document.getElementById('studio-pane-missions'),
  };

  setupTabKeyboardNav(studioTabs, (tab) => {
    Object.entries(panes).forEach(([key, pane]) => {
      pane.hidden = key !== tab.dataset.lab;
    });
  });

  // Audit Workbench static bindings
  const contextEl = document.getElementById('audit-context-label');
  const trapEl = document.getElementById('audit-trap-label');
  const originalBox = document.getElementById('audit-original-box');
  const guidingEl = document.getElementById('audit-guiding-prompt');
  const sampleDetails = document.getElementById('audit-sample-details');
  const sampleTextEl = document.getElementById('audit-sample-text');

  const inputD = document.getElementById('audit-d');
  const inputE = document.getElementById('audit-e');
  const inputS = document.getElementById('audit-s');
  const inputC = document.getElementById('audit-c');
  const toneStatusEl = document.getElementById('audit-tone-status');
  const previewTextEl = document.getElementById('audit-preview-text');
  const warningsTextEl = document.getElementById('audit-warnings-text');
  const completeBtn = document.getElementById('audit-complete-btn');
  const copyBtn = document.getElementById('audit-copy-btn');
  const fillSampleBtn = document.getElementById('audit-fill-sample-btn');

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

  updateAuditDraft = (persist = true) => {
    const state = getPersonaState(activePersona.id);
    const draft = {
      d: inputD.value,
      e: inputE.value,
      s: inputS.value,
      c: inputC.value,
    };
    if (persist) {
      state.auditDrafts101[activeAuditExercise.id] = draft;
      saveStore();
      updateProgressCounters();
    }

    const parts = [draft.d.trim(), draft.e.trim(), draft.s.trim(), draft.c.trim()].filter(Boolean);
    const assembled = parts.join(' ');
    previewTextEl.textContent = assembled || 'Fill in the four DESC fields above to verify a blame-free, hedge-free rewrite.';

    if (!assembled) {
      toneStatusEl.textContent = 'Awaiting draft';
      toneStatusEl.style.color = 'var(--ink-muted)';
      warningsTextEl.textContent = '';
      return;
    }

    const lower = assembled.toLowerCase();
    const lexicon = getToneLexicon(activePersona);
    const foundBlame = lexicon.blamePhrases.filter((p) => lower.includes(p));
    const foundHedges = lexicon.hedges.filter((h) =>
      new RegExp(`\\b${escapeRegex(h)}\\b`, 'i').test(lower)
    );

    if (foundBlame.length === 0 && foundHedges.length === 0 && parts.length === 4) {
      toneStatusEl.textContent = 'Clean 4-part DESC';
      toneStatusEl.style.color = 'var(--sem-assertive)';
      warningsTextEl.textContent = 'All four DESC elements present with zero blame phrases or apology hedges.';
    } else if (foundBlame.length === 0 && foundHedges.length === 0) {
      toneStatusEl.textContent = `${parts.length} of 4 DESC parts filled`;
      toneStatusEl.style.color = 'var(--accent)';
      warningsTextEl.textContent = 'No hedges or blame phrases detected so far. Complete all four DESC fields.';
    } else {
      toneStatusEl.textContent = 'Needs tightening';
      toneStatusEl.style.color = 'var(--sem-passive)';
      const notes = [];
      if (foundBlame.length) notes.push(`Remove blame words: ${foundBlame.join(', ')}`);
      if (foundHedges.length) notes.push(`Cut hedges: ${foundHedges.join(', ')}`);
      warningsTextEl.textContent = notes.join(' | ');
    }
  };

  syncAuditCompleteButton = () => {
    const state = getPersonaState(activePersona.id);
    const done = Boolean(state.audits101[activeAuditExercise.id]);
    completeBtn.textContent = done ? 'Audited (click to unmark)' : 'Mark message audited';
  };

  renderAuditExercise = (ex) => {
    const state = getPersonaState(activePersona.id);
    activeAuditExercise = ex;
    contextEl.textContent = ex.senderContext;
    trapEl.textContent = `Default trap: ${ex.postureTrap}`;
    renderOriginalWithHighlights(ex);
    guidingEl.textContent = `Rewrite goal: ${ex.guidingPrompt}`;
    sampleDetails.open = false;
    sampleTextEl.textContent = `${ex.sampleRewrite.d} ${ex.sampleRewrite.e} ${ex.sampleRewrite.s} ${ex.sampleRewrite.c}`;

    const saved = state.auditDrafts101[ex.id] || {};
    inputD.value = saved.d || '';
    inputE.value = saved.e || '';
    inputS.value = saved.s || '';
    inputC.value = saved.c || '';

    syncAuditCompleteButton();
    updateAuditDraft(false);
  };

  [inputD, inputE, inputS, inputC].forEach((inp) => {
    inp.addEventListener('input', () => updateAuditDraft(true));
  });

  fillSampleBtn.addEventListener('click', () => {
    inputD.value = activeAuditExercise.sampleRewrite.d;
    inputE.value = activeAuditExercise.sampleRewrite.e;
    inputS.value = activeAuditExercise.sampleRewrite.s;
    inputC.value = activeAuditExercise.sampleRewrite.c;
    updateAuditDraft(true);
  });

  completeBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    state.audits101[activeAuditExercise.id] = !state.audits101[activeAuditExercise.id];
    syncAuditCompleteButton();
    saveStore();
    updateProgressCounters();
  });

  copyBtn.addEventListener('click', () => {
    const text = previewTextEl.textContent.trim();
    if (text) copyToClipboard(text, copyBtn, 'Copy rewrite');
  });

  // Sprint 101 Drill static bindings
  const timerDisplay = document.getElementById('sprint101-timer-display');
  const scoreReadout = document.getElementById('sprint101-score-readout');
  const startBtn = document.getElementById('sprint101-start-btn');
  const nextBtn = document.getElementById('sprint101-next-btn');
  const resetBtn = document.getElementById('sprint101-reset-btn');
  const promptContainer = document.getElementById('sprint101-prompt-container');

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
    const state = getPersonaState(activePersona.id);
    const prompts = activePersona.stage101DeepDive.sprintPrompts;
    const item = prompts[sprintPromptIdx % prompts.length];
    promptContainer.innerHTML = '';

    const masteredLabel = state.sprints101[item.id] ? 'Mastered' : 'Not mastered yet';
    promptContainer.appendChild(
      el(
        'div',
        'sprint-ping-meta',
        `Prompt ${sprintPromptIdx + 1} of ${prompts.length} · ${item.week} · ${item.sender} · ${item.context} · ${masteredLabel}`
      )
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

        if (choice.isBest) {
          state.sprints101[item.id] = true;
          saveStore();
          scoreReadout.textContent = `${Object.values(state.sprints101).filter(Boolean).length} / ${prompts.length} mastered`;
          updateProgressCounters();
        }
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
    const prompts = activePersona.stage101DeepDive.sprintPrompts;
    sprintPromptIdx = (sprintPromptIdx + 1) % prompts.length;
    renderSprintPrompt();
  });

  // 14-Day Foundations Log static bindings
  const weekTabs = document.getElementById('missions-week-tabs');
  const weekPanel = document.getElementById('missions-week-panel');
  const listEl = document.getElementById('missions-14day-list');

  renderMissionWeek = (weekKey) => {
    activeMissionWeek = weekKey;
    listEl.innerHTML = '';
    const state = getPersonaState(activePersona.id);
    const items = activePersona.stage101DeepDive.twoWeekMissions[weekKey];
    const doneStore = weekKey === 'week1' ? state.missions101 : state.missions101W2;
    const noteStore = weekKey === 'week1' ? state.notes101 : state.notes101W2;

    items.forEach((m) => {
      const row = el('div', 'mission-row');

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = `s101-${m.key}`;
      cb.checked = Boolean(doneStore[m.key]);
      cb.addEventListener('change', () => {
        doneStore[m.key] = cb.checked;
        saveStore();
        updateProgressCounters();
      });

      const content = el('div', 'mission-content');
      const label = document.createElement('label');
      label.htmlFor = `s101-${m.key}`;
      label.className = 'mission-title';
      label.textContent = `${m.day}: ${m.title}`;

      const cue = el('p', 'mission-script-cue', m.scriptCue);

      const note = document.createElement('input');
      note.type = 'text';
      note.className = 'mission-note-input';
      note.placeholder = 'Log interaction outcome or wording tweak...';
      note.value = noteStore[m.key] || '';
      note.addEventListener('input', () => {
        noteStore[m.key] = note.value;
        saveStore();
      });

      content.append(label, cue, note);
      row.append(cb, content);
      listEl.appendChild(row);
    });
  };

  setupTabKeyboardNav(
    weekTabs,
    (tab) => {
      renderMissionWeek(tab.dataset.week || 'week1');
    },
    weekPanel
  );
}

/* 6. Readiness Export Static Binding */
function bindReadinessExportOnce() {
  const copySummaryBtn = document.getElementById('stage101-copy-summary-btn');
  const feedbackEl = document.getElementById('stage101-export-feedback');

  copySummaryBtn.addEventListener('click', () => {
    const state = getPersonaState(activePersona.id);
    const deep = activePersona.stage101DeepDive;
    const lines = [
      `Stage 1: 101 Foundations (${activePersona.name}) Workbook Summary`,
      '',
      `5-Message Audits Completed: ${Object.values(state.audits101).filter(Boolean).length} / 5`,
      `Sprint Prompts Mastered: ${Object.values(state.sprints101).filter(Boolean).length} / ${deep.sprintPrompts.length}`,
      '',
      'Week 1 Core Micro-Missions (Days 1-7):',
    ];
    deep.twoWeekMissions.week1.forEach((m) => {
      const mark = state.missions101[m.key] ? '[x]' : '[ ]';
      const note = state.notes101[m.key] ? ` | Note: ${state.notes101[m.key]}` : '';
      lines.push(`${mark} ${m.day}: ${m.title}${note}`);
    });
    lines.push('', 'Week 2 Pushback Micro-Missions (Days 8-14):');
    deep.twoWeekMissions.week2.forEach((m) => {
      const mark = state.missions101W2[m.key] ? '[x]' : '[ ]';
      const note = state.notes101W2[m.key] ? ` | Note: ${state.notes101W2[m.key]}` : '';
      lines.push(`${mark} ${m.day}: ${m.title}${note}`);
    });
    lines.push('', 'Baseline Habit Readiness:');
    deep.readinessChecks.forEach((r) => {
      const mark = state.checks101Ready[r.id] ? '[x]' : '[ ]';
      lines.push(`${mark} ${r.habit}`);
    });

    const summary = lines.join('\n');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(summary).then(() => {
        feedbackEl.textContent = `${activePersona.name} Stage 1 summary copied to clipboard.`;
      });
    } else {
      feedbackEl.textContent = 'Summary generated in browser state.';
    }
  });
}

function renderAuditTabsAndExercise(persona) {
  const caseTabsEl = document.getElementById('audit-case-tabs');
  caseTabsEl.innerHTML = '';

  const exercises = persona.stage101DeepDive.auditExercises;
  exercises.forEach((ex, idx) => {
    const btn = el('button', '', `Msg ${idx + 1}`);
    btn.type = 'button';
    btn.role = 'tab';
    btn.id = `audit-tab-${ex.id}`;
    btn.dataset.exId = ex.id;
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    caseTabsEl.appendChild(btn);
  });

  setupTabKeyboardNav(caseTabsEl, (tab) => {
    const ex = exercises.find((item) => item.id === tab.dataset.exId);
    if (ex) renderAuditExercise(ex);
  });

  renderAuditExercise(exercises[0]);
}

function renderReadinessChecklist(persona) {
  const listEl = document.getElementById('readiness-checklist');
  const state = getPersonaState(persona.id);
  listEl.innerHTML = '';

  persona.stage101DeepDive.readinessChecks.forEach((item) => {
    const row = el('div', 'mission-row');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.id = item.id;
    cb.checked = Boolean(state.checks101Ready[item.id]);
    cb.addEventListener('change', () => {
      state.checks101Ready[item.id] = cb.checked;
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
  const seqList = document.getElementById('stage101-studio-sequence');
  const state = getPersonaState(activePersona.id);
  const sprintTotal = activePersona.stage101DeepDive.sprintPrompts.length;
  const auditsDone = Object.values(state.audits101).filter(Boolean).length;
  const sprintsDone = Object.values(state.sprints101).filter(Boolean).length;
  const w1Done = Object.values(state.missions101).filter(Boolean).length;
  const w2Done = Object.values(state.missions101W2).filter(Boolean).length;

  const steps = [
    {
      step: 1,
      title: 'Audit 5 flawed messages',
      detail: 'Strip apologies, hedges, and "you always" labels into clean 4-part DESC drafts.',
      count: `${auditsDone} / 5 audited`,
    },
    {
      step: 2,
      title: 'Master 8 sprint prompts',
      detail: 'Pick the Strategic Partner reply across Week 1 asks and Week 2 pushback pings.',
      count: `${sprintsDone} / ${sprintTotal} mastered`,
    },
    {
      step: 3,
      title: 'Log 14 daily repetitions',
      detail: 'Practice one intentional boundary move every workday across Weeks 1 and 2.',
      count: `${w1Done + w2Done} / 14 completed`,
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
  const sprintTotal = activePersona.stage101DeepDive.sprintPrompts.length;
  const auditsDone = Object.values(state.audits101).filter(Boolean).length;
  const sprintsDone = Object.values(state.sprints101).filter(Boolean).length;
  const w1Done = Object.values(state.missions101).filter(Boolean).length;
  const w2Done = Object.values(state.missions101W2).filter(Boolean).length;
  const readyDone = Object.values(state.checks101Ready).filter(Boolean).length;

  document.getElementById('audit-case-completion').textContent = `${auditsDone} / 5 audited`;
  document.getElementById('sprint101-score-readout').textContent = `${sprintsDone} / ${sprintTotal} mastered`;
  document.getElementById('missions-14day-status').textContent = `${w1Done + w2Done} / 14 completed`;

  document.getElementById('rstat-audits').textContent = `${auditsDone} / 5`;
  document.getElementById('rstat-sprints').textContent = `${sprintsDone} / ${sprintTotal}`;
  document.getElementById('rstat-w1').textContent = `${w1Done} / 7`;
  document.getElementById('rstat-w2').textContent = `${w2Done} / 7`;
  document.getElementById('rstat-ready').textContent = `${readyDone} / 4`;

  renderSequenceStrip();
}

function renderForPersona(persona) {
  activePersona = persona;

  document.title = `Stage 1: 101 Foundations (${persona.shortLabel}) | Stance Assertive Communication`;
  document.documentElement.dataset.persona = persona.id;

  // Hero & Section Copy
  if (persona.stage101Hero.heroImage) {
    document.getElementById('s101-hero-backdrop-img').src = persona.stage101Hero.heroImage;
  }
  document.getElementById('persona-context-line').textContent = `${persona.audienceTag} · Key stakeholders: ${persona.stakeholders}`;
  document.getElementById('s101-hero-heading').textContent = persona.stage101Hero.heading;
  document.getElementById('s101-hero-subtitle').textContent = persona.stage101Hero.subtitle;
  document.getElementById('reflex-intro').textContent = persona.stage101Hero.reflexIntro;
  document.getElementById('postures-heading').textContent = persona.stage101Hero.posturesHeading;
  document.getElementById('postures-p1').textContent = persona.stage101Hero.posturesParagraph1;
  document.getElementById('postures-p2').textContent = persona.stage101Hero.posturesParagraph2;
  document.getElementById('readiness-intro').textContent = persona.stage101Hero.readinessIntro;
  document.getElementById('s101-footer-meta').textContent = `Stage 1: 101 Foundations (${persona.name}) · Connected to full eight-week curriculum`;

  // Phrase filter tab labels
  document.getElementById('phrase-tab-all').textContent = persona.stage101Hero.poleLabels.all;
  document.getElementById('phrase-tab-passive').textContent = persona.stage101Hero.poleLabels.passive;
  document.getElementById('phrase-tab-aggressive').textContent = persona.stage101Hero.poleLabels.aggressive;

  syncPersonaSwitchers(persona.id);
  syncPersonaLinks(persona.id);

  renderReflexWorkbench(persona);
  renderPhraseRows(activePoleFilter);
  renderWeek1Explorer(persona);
  renderWeek2Explorer(persona);
  renderAuditTabsAndExercise(persona);

  stopSprintTimer(true);
  sprintPromptIdx = 0;
  renderSprintPrompt();

  renderMissionWeek(activeMissionWeek);
  renderReadinessChecklist(persona);
  updateProgressCounters();
}

function switchPersona(nextId) {
  const resolvedId = setActivePersonaId(nextId);
  const nextPersona = getPersonaById(resolvedId);
  document.getElementById('stage101-export-feedback').textContent = '';
  renderForPersona(nextPersona);
}

function init() {
  setupHeaderAndNav();
  renderSiteFooter({
    currentStage: '101',
    metaId: 's101-footer-meta',
    defaultMeta: 'Stage 1: 101 Foundations (Weeks 1-2) · Connected to full eight-week curriculum',
  });
  bindPhraseTableOnce();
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
      renderAuditExercise(activeAuditExercise);
      renderMissionWeek(activeMissionWeek);
      renderReadinessChecklist(activePersona);
      updateProgressCounters();
    }
  });
}

init();
