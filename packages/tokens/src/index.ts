/** Design tokens taken from the prototype screens (prototype/*.dc.html). */
export const colors = {
  deepGreen: '#14492F',
  green: '#1E6B45',
  yellow: '#F5B800',
  ink: '#1C2420',
  muted: '#5B665F',
  background: '#F6F7F3',
  surface: '#FFFFFF',
  line: '#E3E8E4',
  border: '#C9D3CC',
  greenTint: '#E3EFE7',
  amberTint: '#FFF1C7',
  amberInk: '#5C4300',
  red: '#B42318',
  redInk: '#8A2A1C',
  redTint: '#FBE4E1',
  veg: '#1E8A4C',
  nonVeg: '#9A3412',
} as const;

export const fonts = {
  title: "'Baloo 2', sans-serif",
  body: 'Inter, sans-serif',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
