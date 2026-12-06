import { DEFAULT_PERSONA_ID, isValidPersonaId } from './personas/index.js';

export const STORAGE_KEY = 'stance_assertive_comms_v2';
const LEGACY_STORAGE_KEY = 'stance_assertive_comms_v1';

export function defaultPersonaState() {
  return {
    missions101: {},
    notes101: {},
    missions101W2: {},
    notes101W2: {},
    audits101: {},
    auditDrafts101: {},
    sprints101: {},
    checks101Ready: {},
    fieldLab201: {},
    notes201: {},
    predrafts201: {},
    predraftDrafts201: {},
    roleplays201: {},
    fieldLab201W5: {},
    notes201W5: {},
    checks201Ready: {},
    checks301: {},
    monthlyNote301: '',
    briefs301: {},
    briefDrafts301: {},
    mediations301: {},
    slaDraft301: {},
    fieldLab301W8: {},
    notes301W8: {},
    checks301Ready: {},
  };
}

function normalizePersonaState(raw) {
  const base = defaultPersonaState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    missions101: raw.missions101 && typeof raw.missions101 === 'object' ? { ...raw.missions101 } : {},
    notes101: raw.notes101 && typeof raw.notes101 === 'object' ? { ...raw.notes101 } : {},
    missions101W2: raw.missions101W2 && typeof raw.missions101W2 === 'object' ? { ...raw.missions101W2 } : {},
    notes101W2: raw.notes101W2 && typeof raw.notes101W2 === 'object' ? { ...raw.notes101W2 } : {},
    audits101: raw.audits101 && typeof raw.audits101 === 'object' ? { ...raw.audits101 } : {},
    auditDrafts101: raw.auditDrafts101 && typeof raw.auditDrafts101 === 'object' ? { ...raw.auditDrafts101 } : {},
    sprints101: raw.sprints101 && typeof raw.sprints101 === 'object' ? { ...raw.sprints101 } : {},
    checks101Ready: raw.checks101Ready && typeof raw.checks101Ready === 'object' ? { ...raw.checks101Ready } : {},
    fieldLab201: raw.fieldLab201 && typeof raw.fieldLab201 === 'object' ? { ...raw.fieldLab201 } : {},
    notes201: raw.notes201 && typeof raw.notes201 === 'object' ? { ...raw.notes201 } : {},
    predrafts201: raw.predrafts201 && typeof raw.predrafts201 === 'object' ? { ...raw.predrafts201 } : {},
    predraftDrafts201: raw.predraftDrafts201 && typeof raw.predraftDrafts201 === 'object' ? { ...raw.predraftDrafts201 } : {},
    roleplays201: raw.roleplays201 && typeof raw.roleplays201 === 'object' ? { ...raw.roleplays201 } : {},
    fieldLab201W5: raw.fieldLab201W5 && typeof raw.fieldLab201W5 === 'object' ? { ...raw.fieldLab201W5 } : {},
    notes201W5: raw.notes201W5 && typeof raw.notes201W5 === 'object' ? { ...raw.notes201W5 } : {},
    checks201Ready: raw.checks201Ready && typeof raw.checks201Ready === 'object' ? { ...raw.checks201Ready } : {},
    checks301: raw.checks301 && typeof raw.checks301 === 'object' ? { ...raw.checks301 } : {},
    monthlyNote301: typeof raw.monthlyNote301 === 'string' ? raw.monthlyNote301 : '',
    briefs301: raw.briefs301 && typeof raw.briefs301 === 'object' ? { ...raw.briefs301 } : {},
    briefDrafts301: raw.briefDrafts301 && typeof raw.briefDrafts301 === 'object' ? { ...raw.briefDrafts301 } : {},
    mediations301: raw.mediations301 && typeof raw.mediations301 === 'object' ? { ...raw.mediations301 } : {},
    slaDraft301: raw.slaDraft301 && typeof raw.slaDraft301 === 'object' ? { ...raw.slaDraft301 } : {},
    fieldLab301W8: raw.fieldLab301W8 && typeof raw.fieldLab301W8 === 'object' ? { ...raw.fieldLab301W8 } : {},
    notes301W8: raw.notes301W8 && typeof raw.notes301W8 === 'object' ? { ...raw.notes301W8 } : {},
    checks301Ready: raw.checks301Ready && typeof raw.checks301Ready === 'object' ? { ...raw.checks301Ready } : {},
  };
}

function defaultStore() {
  return {
    activePersona: DEFAULT_PERSONA_ID,
    byPersona: {},
  };
}

function getPersonaFromUrl() {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('persona');
    return isValidPersonaId(param) ? param : null;
  } catch {
    return null;
  }
}

function syncUrlPersonaParam(personaId) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('persona', personaId);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history errors in restricted contexts
  }
}

export function loadStore() {
  const base = defaultStore();
  if (typeof localStorage === 'undefined') return base;

  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const activePersona = isValidPersonaId(parsed?.activePersona) ? parsed.activePersona : DEFAULT_PERSONA_ID;
      const byPersona = {};
      if (parsed?.byPersona && typeof parsed.byPersona === 'object') {
        Object.entries(parsed.byPersona).forEach(([id, state]) => {
          if (isValidPersonaId(id)) {
            byPersona[id] = normalizePersonaState(state);
          }
        });
      }
      return { activePersona, byPersona };
    }

    // One-time migration from v1 into em-tech while defaulting activePersona to hrbp-tech
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      const migrated = {
        activePersona: DEFAULT_PERSONA_ID,
        byPersona: {
          'em-tech': normalizePersonaState(parsedV1),
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // Fallback if storage is unavailable
  }

  return base;
}

let store = loadStore();

export function resolveInitialPersonaId() {
  const urlPersona = getPersonaFromUrl();
  if (urlPersona) {
    store.activePersona = urlPersona;
    saveStore();
    return urlPersona;
  }
  const resolved = isValidPersonaId(store.activePersona) ? store.activePersona : DEFAULT_PERSONA_ID;
  store.activePersona = resolved;
  syncUrlPersonaParam(resolved);
  return resolved;
}

export function saveStore() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function reloadStoreFromStorage() {
  store = loadStore();
  return store;
}

export function getActivePersonaId() {
  return isValidPersonaId(store.activePersona) ? store.activePersona : DEFAULT_PERSONA_ID;
}

export function setActivePersonaId(id) {
  const nextId = isValidPersonaId(id) ? id : DEFAULT_PERSONA_ID;
  store.activePersona = nextId;
  saveStore();
  syncUrlPersonaParam(nextId);
  return nextId;
}

export function getPersonaState(personaId = getActivePersonaId()) {
  const targetId = isValidPersonaId(personaId) ? personaId : DEFAULT_PERSONA_ID;
  if (!store.byPersona[targetId]) {
    store.byPersona[targetId] = defaultPersonaState();
  }
  return store.byPersona[targetId];
}

export function resetPersonaState(personaId = getActivePersonaId()) {
  const targetId = isValidPersonaId(personaId) ? personaId : DEFAULT_PERSONA_ID;
  store.byPersona[targetId] = defaultPersonaState();
  saveStore();
  return store.byPersona[targetId];
}
