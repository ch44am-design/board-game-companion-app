// src/themes/useTheme.ts
//
// Bridges primary source store with theme objects.
//
// Primary source store holds:  theme: 'medieval' | 'steampunk'  (a string)
//
// Returns ALL original ThemeColors (used by old-branch components like Card,
// Button, ListItem, ScreenHeader) PLUS primary-source aliases:
//   .background  → bgPrimary
//   .text        → textPrimary
//   .error       → danger
//
// Also returns fonts (used by ScreenHeader, Button, ListItem, etc.)

import { useStore } from '../store';
import { themes } from './index';

export function useTheme() {
  const themeId = useStore((s) => s.theme);
  const themeObj = themes[themeId] ?? themes.medieval;
  const c = themeObj.colors;

  return {
    colors: {
      // ── Original old-branch names (Card, Button, ListItem, ScreenHeader) ──
      bgPrimary:          c.bgPrimary,
      bgSecondary:        c.bgSecondary,
      bgTertiary:         c.bgTertiary,
      bgOverlay:          c.bgOverlay,
      surface:            c.surface,
      surfaceElevated:    c.surfaceElevated,
      surfaceRecessed:    c.surfaceRecessed,
      textPrimary:        c.textPrimary,
      textSecondary:      c.textSecondary,
      textMuted:          c.textMuted,
      textInverse:        c.textInverse,
      textAccent:         c.textAccent,
      accent:             c.accent,
      accentLight:        c.accentLight,
      accentDark:         c.accentDark,
      accentGlow:         c.accentGlow,
      success:            c.success,
      warning:            c.warning,
      danger:             c.danger,
      info:               c.info,
      border:             c.border,
      borderStrong:       c.borderStrong,
      divider:            c.divider,
      interactive:        c.interactive,
      interactiveHover:   c.interactiveHover,
      interactiveDisabled: c.interactiveDisabled,
      narrativeBackground: c.narrativeBackground,
      voicePanelBg:       c.voicePanelBg,
      choiceBg:           c.choiceBg,
      choiceBorder:       c.choiceBorder,

      // ── Primary-source aliases (GameplayScreen, ScreenState, VoicePanel) ──
      background:         c.bgPrimary,
      text:               c.textPrimary,
      error:              c.danger,
    },
    fonts: themeObj.fonts,
  };
}
