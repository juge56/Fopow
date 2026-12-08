/**
 * FoPOW design tokens: the FoPOW 2 "night on the mountain" look. Deep navy
 * surfaces, glacier blue for actions, gold for points and medals, coral red for
 * live badges and alerts. Montserrat throughout.
 */
export const colors = {
  /** chrome: header, tab bar, selected segments */
  primary: '#1c2d49',
  primaryDark: '#0d1626',
  timberLight: '#2a3f63',
  /** glacier blue: links, highlights, primary buttons */
  accent: '#5aa2ff',
  /** call-to-action fill and the text that sits on it */
  cta: '#5aa2ff',
  onCta: '#06101f',
  red: '#ff5468',
  green: '#34d399',
  blue: '#5aa2ff',
  /** gold for points, levels and medals */
  gold: '#f8c83e',
  goldDeep: '#f5b61a',
  ink: '#eef2f8',
  text: '#cfd8e6',
  muted: '#93a2bc',
  faint: '#51627e',
  bg: '#0d1626',
  surface: '#152238',
  surfaceAlt: '#1c2d49',
  line: 'rgba(255,255,255,0.09)',
  cream: '#eef2f8',
  white: '#ffffff',
  black: '#070d18',
  overlay: 'rgba(4,8,16,0.72)',
  /** tinted status backgrounds that read on navy */
  greenSoft: 'rgba(52,211,153,0.15)',
  goldSoft: 'rgba(248,200,62,0.15)',
  redSoft: 'rgba(255,84,104,0.15)',
  blueSoft: 'rgba(90,162,255,0.14)',
} as const;

export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const fonts = {
  400: 'Montserrat_400Regular',
  500: 'Montserrat_500Medium',
  600: 'Montserrat_600SemiBold',
  700: 'Montserrat_700Bold',
  800: 'Montserrat_800ExtraBold',
  900: 'Montserrat_900Black',
} as const;
export type Weight = keyof typeof fonts;

/** Headings use heavier Montserrat (FoPOW 2 has no separate display face). */
export const displayFonts = { 500: fonts[600], 600: fonts[700], 700: fonts[800] } as const;
export const displayFont = (w: Weight) => (w >= 700 ? displayFonts[700] : w >= 600 ? displayFonts[600] : displayFonts[500]);

export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  float: {
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
} as const;

/** Trail difficulty colors used on the map, in profiles and on the crew deck. */
export const difficulty = {
  Green: '#34d399',
  Blue: '#5aa2ff',
  Black: '#f1f4f9',
  'Double Black': '#f1f4f9',
} as const;

/** US regions plus Canada, in board order. */
export const REGIONS = [
  ['northeast', 'Northeast'], ['southeast', 'Southeast'], ['midwest', 'Midwest'], ['rockies', 'Rockies'],
  ['southwest', 'Southwest'], ['pnw', 'Pacific Northwest'], ['california', 'California'], ['canada', 'Canada'],
] as const;
export type Region = (typeof REGIONS)[number][0];
