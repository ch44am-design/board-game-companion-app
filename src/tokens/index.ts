// src/tokens/index.ts
// ─────────────────────────────────────────────
// Design tokens — spacing, typography, radii, elevation, animation
// Named exports used by old-branch components (Card, ScreenHeader, etc.)
// Default export provides the interface expected by primary-source components
// ─────────────────────────────────────────────

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  full: 9999,
} as const;

export const typography = {
  family: {
    display: 'serif',
    body: 'sans-serif',
    mono: 'monospace',
  },
  size: {
    display: 36,
    h1: 28,
    h2: 22,
    h3: 18,
    bodyLg: 16,
    body: 14,
    bodySm: 13,
    caption: 11,
  },
  weight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    black: '900' as const,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
} as const;

export const elevation = {
  none: {},
  low: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  mid: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 5,
  },
  high: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 10,
  },
} as const;

export const animation = {
  fast: 150,
  normal: 250,
  slow: 400,
  spring: { damping: 18, stiffness: 200 },
} as const;

// ─────────────────────────────────────────────
// Default export: compatibility shim for primary-source components
// Maps old-branch key names → names expected by GameplayScreen,
// ScreenState, and VoicePanel from the primary source.
// ─────────────────────────────────────────────
const tokens = {
  spacing,
  borderRadius: radius,        // primary source uses tokens.borderRadius.md
  typography: {
    sizes: typography.size,    // primary source uses tokens.typography.sizes.body
    weights: typography.weight, // primary source uses tokens.typography.weights.semibold
  },
};

export default tokens;
