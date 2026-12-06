import { HRBP_TECH_PERSONA } from './hrbp-tech.js';
import { EM_TECH_PERSONA } from './em-tech.js';

export const PERSONAS = [HRBP_TECH_PERSONA, EM_TECH_PERSONA];

export const DEFAULT_PERSONA_ID = 'hrbp-tech';

export function isValidPersonaId(id) {
  return PERSONAS.some((p) => p.id === id);
}

export function getPersonaById(id) {
  return PERSONAS.find((p) => p.id === id) || PERSONAS[0];
}
