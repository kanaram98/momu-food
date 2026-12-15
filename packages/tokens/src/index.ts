/**
 * Design tokens. Theme "Violet + Mango" (owner chose it 15 Dec 2026, replacing the first green):
 * deep violet for headers, violet for buttons, mango yellow for highlights.
 * Green stays only for the veg mark and "done" states, as on Indian food packets.
 */
export const colors = {
  brandDeep: '#2A1B6E',
  brand: '#5B3CF5',
  brandTint: '#EEEBFF',
  accent: '#FFB020',
  ink: '#1C1B29',
  muted: '#5F5D70',
  background: '#F6F5FB',
  surface: '#FFFFFF',
  line: '#E8E6F2',
  border: '#CFCBE0',
  amberTint: '#FFF3D6',
  amberInk: '#6B4500',
  red: '#C2272D',
  redInk: '#8A1F23',
  redTint: '#FDE7E8',
  success: '#1E8A4C',
  successTint: '#E3F4EA',
  veg: '#1E8A4C',
  nonVeg: '#9A3412',
  // Old green theme, still used by the rider and admin apps until they move to the new colours.
  /** @deprecated use brandDeep */
  deepGreen: '#14492F',
  /** @deprecated use brand */
  green: '#1E6B45',
  /** @deprecated use accent */
  yellow: '#F5B800',
  /** @deprecated use brandTint */
  greenTint: '#E3EFE7',
} as const;

export const fonts = {
  title: "'Baloo 2', sans-serif",
  body: 'Inter, sans-serif',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
