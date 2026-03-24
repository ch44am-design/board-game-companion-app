// src/themes/index.ts
// ─────────────────────────────────────────────
// THEME SYSTEM — Medieval Fantasy + Steampunk
// ─────────────────────────────────────────────

export type ThemeColors = {
  // Backgrounds
  bgPrimary: string;
  bgSecondary: string;
  bgTertiary: string;
  bgOverlay: string;

  // Surfaces
  surface: string;
  surfaceElevated: string;
  surfaceRecessed: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  textAccent: string;

  // Accent / Brand
  accent: string;
  accentLight: string;
  accentDark: string;
  accentGlow: string;

  // Semantic
  success: string;
  warning: string;
  danger: string;
  info: string;

  // UI Chrome
  border: string;
  borderStrong: string;
  divider: string;

  // Interactive
  interactive: string;
  interactiveHover: string;
  interactiveDisabled: string;

  // Gameplay specific
  narrativeBackground: string;
  voicePanelBg: string;
  choiceBg: string;
  choiceBorder: string;
};

export type ThemeFonts = {
  display: string;
  heading: string;
  body: string;
  mono: string;
};

export type Theme = {
  id: 'medieval' | 'steampunk';
  name: string;
  colors: ThemeColors;
  fonts: ThemeFonts;
  decorative: {
    pattern: string;
    gradientStart: string;
    gradientEnd: string;
    tabBarGradient: string[];
  };
};

// ── MEDIEVAL FANTASY THEME ──────────────────────────────────
export const medievalTheme: Theme = {
  id: 'medieval',
  name: 'Medieval Fantasy',
  colors: {
    bgPrimary: '#0F0B07',
    bgSecondary: '#1A1208',
    bgTertiary: '#221808',
    bgOverlay: 'rgba(15, 11, 7, 0.92)',

    surface: '#1E1509',
    surfaceElevated: '#2A1E0E',
    surfaceRecessed: '#140D05',

    textPrimary: '#F2E4C4',
    textSecondary: '#C9A96E',
    textMuted: '#7A6240',
    textInverse: '#0F0B07',
    textAccent: '#E8B84B',

    accent: '#C8902A',
    accentLight: '#E8B84B',
    accentDark: '#8A5E14',
    accentGlow: 'rgba(200, 144, 42, 0.35)',

    success: '#4CAF6A',
    warning: '#E8A030',
    danger: '#C84040',
    info: '#5A8FC8',

    border: '#3D2A12',
    borderStrong: '#6B4820',
    divider: 'rgba(200, 144, 42, 0.15)',

    interactive: '#C8902A',
    interactiveHover: '#E8B84B',
    interactiveDisabled: '#3D2A12',

    narrativeBackground: '#100C05',
    voicePanelBg: '#1A1208',
    choiceBg: '#1E1509',
    choiceBorder: '#3D2A12',
  },
  fonts: {
    display: 'Palatino',
    heading: 'Georgia',
    body: 'Georgia',
    mono: 'Courier New',
  },
  decorative: {
    pattern: 'celtic',
    gradientStart: '#C8902A',
    gradientEnd: '#8A5E14',
    tabBarGradient: ['#1A1208', '#0F0B07'],
  },
};

// ── STEAMPUNK THEME ─────────────────────────────────────────
export const steampunkTheme: Theme = {
  id: 'steampunk',
  name: 'Steampunk',
  colors: {
    bgPrimary: '#080B0F',
    bgSecondary: '#0D1118',
    bgTertiary: '#121820',
    bgOverlay: 'rgba(8, 11, 15, 0.92)',

    surface: '#0F1520',
    surfaceElevated: '#172030',
    surfaceRecessed: '#090D14',

    textPrimary: '#D4E8F2',
    textSecondary: '#7AACCC',
    textMuted: '#3D6080',
    textInverse: '#080B0F',
    textAccent: '#5BE0FF',

    accent: '#1A90C8',
    accentLight: '#5BE0FF',
    accentDark: '#0D5A82',
    accentGlow: 'rgba(26, 144, 200, 0.35)',

    success: '#3AC87A',
    warning: '#E8B030',
    danger: '#C83030',
    info: '#1A90C8',

    border: '#1A3050',
    borderStrong: '#2A5080',
    divider: 'rgba(26, 144, 200, 0.15)',

    interactive: '#1A90C8',
    interactiveHover: '#5BE0FF',
    interactiveDisabled: '#1A3050',

    narrativeBackground: '#060910',
    voicePanelBg: '#0D1118',
    choiceBg: '#0F1520',
    choiceBorder: '#1A3050',
  },
  fonts: {
    display: 'Palatino',
    heading: 'Georgia',
    body: 'Georgia',
    mono: 'Courier New',
  },
  decorative: {
    pattern: 'gears',
    gradientStart: '#1A90C8',
    gradientEnd: '#0D5A82',
    tabBarGradient: ['#0D1118', '#080B0F'],
  },
};

export const themes: Record<string, Theme> = {
  medieval: medievalTheme,
  steampunk: steampunkTheme,
};
