export type MotifId = 'm0' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5';

export const SPECTRAL_PALETTE: readonly string[] = [
  '#E8473F',
  '#F28A2E',
  '#F2C23A',
  '#4CAF6D',
  '#1F9E95',
  '#3B6FD4',
  '#6E4BC4',
  '#D44A8E',
];

export const HERO_STAGE_BG = '#0E0B0A';
export const HERO_STAGE_VIEWBOX = '0 0 560 440';
export const MAX_SVG_BYTES = 25 * 1024;

export const MOTIF_LABELS: Record<MotifId, string> = {
  m0: 'Orbital Rings',
  m1: 'Prism Grid',
  m2: 'Harmonic Arc',
  m3: 'Radial Burst',
  m4: 'Lattice Wave',
  m5: 'Monolith Frame',
};

export const CATEGORY_HUE_WINDOWS: Record<string, { motif: MotifId; stops: readonly string[] }> = {
  membership_session: { motif: 'm0', stops: ['#E8473F', '#F28A2E', '#F2C23A', '#1F9E95'] },
  appointment_service: { motif: 'm2', stops: ['#D44A8E', '#E8473F', '#F2C23A', '#6E4BC4'] },
  pos_inventory: { motif: 'm1', stops: ['#F28A2E', '#F2C23A', '#4CAF6D', '#3B6FD4'] },
  project_milestone: { motif: 'm5', stops: ['#3B6FD4', '#6E4BC4', '#1F9E95', '#F2C23A'] },
  rental_booking: { motif: 'm4', stops: ['#1F9E95', '#4CAF6D', '#3B6FD4', '#F2C23A'] },
  education_cohort: { motif: 'm3', stops: ['#6E4BC4', '#3B6FD4', '#1F9E95', '#F2C23A'] },
  freelance_solo: { motif: 'm2', stops: ['#E8473F', '#6E4BC4', '#F2C23A', '#1F9E95'] },
  trading_commercial: { motif: 'm1', stops: ['#F28A2E', '#E8473F', '#3B6FD4', '#4CAF6D'] },
  medical_clinic: { motif: 'm0', stops: ['#1F9E95', '#3B6FD4', '#4CAF6D', '#F2C23A'] },
  legal_accounting: { motif: 'm5', stops: ['#6E4BC4', '#1F9E95', '#F2C23A', '#E8473F'] },
  auto_garage: { motif: 'm3', stops: ['#E8473F', '#F28A2E', '#3B6FD4', '#F2C23A'] },
  real_estate: { motif: 'm5', stops: ['#4CAF6D', '#1F9E95', '#F2C23A', '#3B6FD4'] },
  manufacturing_production: { motif: 'm1', stops: ['#F28A2E', '#3B6FD4', '#E8473F', '#F2C23A'] },
  logistics_delivery: { motif: 'm4', stops: ['#3B6FD4', '#1F9E95', '#F28A2E', '#4CAF6D'] },
  construction_contractor: { motif: 'm5', stops: ['#F2C23A', '#F28A2E', '#E8473F', '#3B6FD4'] },
  agriculture_farming: { motif: 'm0', stops: ['#4CAF6D', '#F2C23A', '#1F9E95', '#F28A2E'] },
};

export const REF_SYMBOL_M0 = `<symbol id="m0" viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="10" fill="currentColor"/></symbol>`;
export const REF_SYMBOL_M1 = `<symbol id="m1" viewBox="0 0 64 64"><rect x="12" y="12" width="40" height="40" rx="8" fill="none" stroke="currentColor" stroke-width="2"/><rect x="24" y="24" width="16" height="16" rx="4" fill="currentColor"/></symbol>`;
export const REF_SYMBOL_M2 = `<symbol id="m2" viewBox="0 0 64 64"><path d="M10 44A22 22 0 0 1 54 44" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="32" cy="40" r="8" fill="currentColor"/></symbol>`;
export const REF_SYMBOL_M3 = `<symbol id="m3" viewBox="0 0 64 64"><polygon points="32,8 56,32 32,56 8,32" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="8" fill="currentColor"/></symbol>`;
export const REF_SYMBOL_M4 = `<symbol id="m4" viewBox="0 0 64 64"><path d="M8 24Q20 8 32 24T56 24M8 40Q20 24 32 40T56 40" fill="none" stroke="currentColor" stroke-width="2.5"/></symbol>`;
export const REF_SYMBOL_M5 = `<symbol id="m5" viewBox="0 0 64 64"><rect x="16" y="8" width="32" height="48" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M24 22h16M24 32h16M24 42h10" stroke="currentColor" stroke-width="2.5"/></symbol>`;

export const REF_SVG_SYMBOLS_SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none"><defs>${REF_SYMBOL_M0}${REF_SYMBOL_M1}${REF_SYMBOL_M2}${REF_SYMBOL_M3}${REF_SYMBOL_M4}${REF_SYMBOL_M5}</defs></svg>`;

export function buildFocalObjectPaths(category: string, accentHex = '#E8473F'): string {
  const safeAccent = /^#[0-9a-f]{6}$/i.test(accentHex) ? accentHex : '#E8473F';
  const recipe = CATEGORY_HUE_WINDOWS[category] || CATEGORY_HUE_WINDOWS.pos_inventory;
  const secondary = recipe.stops[1] || '#F2C23A';
  return `<rect x="12" y="12" width="40" height="40" rx="10" fill="none" stroke="${safeAccent}" stroke-width="2"/><circle cx="32" cy="32" r="10" fill="${secondary}"/>`;
}
