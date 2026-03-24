/**
 * copy.ts
 * Board Game Companion — UX Copy System
 *
 * Single source of truth for all user-facing strings.
 *
 * TONE: Modern and clear first, lightly atmospheric second.
 *       Never verbose, never cliché fantasy.
 *
 * Usage:
 *   import { copy } from '../content/copy';
 *   <Text>{copy.campaigns.title}</Text>
 *   <Text>{copy.campaigns.empty.title}</Text>
 */

export const copy = {

  // ─────────────────────────────────────────────
  // HOME SCREEN
  // ─────────────────────────────────────────────
  home: {
    greeting: 'Welcome back',          // append user name if available: "Welcome back, Aldric"
    subtitle: 'Your world is waiting.',
    cta: {
      resume: 'Continue campaign',
      new: 'Start something new',
    },
    loading: {
      indicator: 'Preparing your world…',
    },
    error: {
      title: 'Could not load your profile',
      message: 'Check your connection and try again.',
      retry: 'Try again',
    },
  },

  // ─────────────────────────────────────────────
  // CAMPAIGNS SCREEN
  // ─────────────────────────────────────────────
  campaigns: {
    title: 'Campaigns',
    subtitle: 'Your active and past adventures.',
    fallbackDescription: 'No description provided.',
    loading: {
      indicator: 'Gathering your campaigns…',
    },
    empty: {
      title: 'No campaigns yet',
      subtitle: 'Every legend begins somewhere.',
      cta: 'Start your first campaign',
    },
    error: {
      title: 'Could not load campaigns',
      message: 'Something went wrong retrieving your data.',
      retry: 'Try again',
    },
    actions: {
      new: 'New campaign',
      open: 'Continue',
      delete: 'Remove campaign',
    },
  },

  // ─────────────────────────────────────────────
  // CAMPAIGN DETAIL SCREEN
  // ─────────────────────────────────────────────
  campaignDetail: {
    sections: {
      overview: 'Overview',
      sessions: 'Sessions',
      players: 'Players',
      notes: 'Notes',
    },
    empty: {
      sessions: 'No sessions recorded yet.',
      players: 'No players added.',
      notes: 'Nothing noted down.',
    },
    actions: {
      beginSession: 'Begin session',
      resumeSession: 'Resume session',
      addPlayer: 'Add player',
    },
  },

  // ─────────────────────────────────────────────
  // CHARACTER SCREEN
  // ─────────────────────────────────────────────
  character: {
    title: 'Character',
    subtitle: 'Your sheet, stats, and gear.',
    sections: {
      stats: 'Stats',
      inventory: 'Inventory',
      traits: 'Traits',
      notes: 'Notes',
    },
    loading: {
      indicator: 'Loading your character…',
    },
    empty: {
      noCharacter: {
        title: 'No character yet',
        subtitle: 'Your character sheet will appear once a campaign is active.',
      },
      inventory: {
        title: 'Your pack is empty',
        subtitle: 'Items you carry will appear here.',
      },
      traits: 'No traits defined.',
      notes: 'No notes yet.',
    },
    error: {
      title: 'Could not load character',
      message: 'Something went wrong retrieving your data.',
      retry: 'Try again',
    },
    fallback: {
      unnamed: 'Unknown Hero',
      noDescription: 'No description provided.',
    },
  },

  // ─────────────────────────────────────────────
  // JOURNAL SCREEN
  // ─────────────────────────────────────────────
  journal: {
    title: 'Journal',
    subtitle: 'A record of your journey.',
    untitledEntry: 'Untitled Entry',
    loading: {
      indicator: 'Opening the journal…',
    },
    empty: {
      title: 'The journal is empty',
      subtitle: 'Events from your sessions will be recorded here.',
    },
    error: {
      title: 'Could not load journal',
      message: 'Something went wrong retrieving your entries.',
      retry: 'Try again',
    },
    actions: {
      newEntry: 'New entry',
      readEntry: 'Read',
    },
  },

  // ─────────────────────────────────────────────
  // SETTINGS SCREEN
  // ─────────────────────────────────────────────
  settings: {
    title: 'Settings',
    subtitle: 'Preferences and account options.',
    sections: {
      account: 'Account',
      gameplay: 'Gameplay',
      voice: 'Voice',
      display: 'Display',
      about: 'About',
    },
    labels: {
      signOut: 'Sign out',
      deleteAccount: 'Delete account',
      voiceEnabled: 'Voice narration',
      soundEffects: 'Sound effects',
      haptics: 'Haptic feedback',
      theme: 'Theme',
      language: 'Language',
      version: 'Version',
      sendFeedback: 'Send feedback',
      privacyPolicy: 'Privacy policy',
    },
    confirmations: {
      signOut: 'Are you sure you want to sign out?',
      deleteAccount:
        'This will permanently delete your account and all data. This cannot be undone.',
    },
    error: {
      title: 'Could not load settings',
      message: 'Your preferences may not save correctly.',
      retry: 'Try again',
    },
  },

  // ─────────────────────────────────────────────
  // GAMEPLAY SCREEN
  // ─────────────────────────────────────────────
  gameplay: {
    title: 'Session',
    subtitle: 'The story is unfolding.',
    loading: {
      indicator: 'Entering the world…',
      preparing: 'Preparing the scene…',
    },
    empty: {
      noSession: {
        title: 'No active session',
        subtitle: 'Start or resume a campaign to begin playing.',
        cta: 'Go to campaigns',
      },
    },
    actions: {
      speak: 'Speak',
      pause: 'Pause',
      resume: 'Resume',
      endSession: 'End session',
      rollDice: 'Roll dice',
      viewCharacter: 'Character sheet',
      openJournal: 'Journal',
    },
    prompts: {
      yourTurn: 'Choose your next move',
      listening: 'Listening…',
      thinking: 'The world is responding…',
      narrating: 'The GM is speaking…',
    },
    error: {
      title: 'Something went wrong',
      message: 'The session encountered a problem.',
      retry: 'Resume session',
    },
    confirmations: {
      endSession:
        'End the session? Your progress will be saved.',
    },
  },

  // ─────────────────────────────────────────────
  // VOICE PANEL
  // ─────────────────────────────────────────────
  voice: {
    idle: 'Tap to speak',
    listening: 'Listening…',
    processing: 'The world is responding…',
    speaking: 'Narrating…',
    error: {
      micPermission: 'Microphone access is needed to use voice.',
      notAvailable: 'Voice is not available right now.',
      generic: 'Voice encountered an error.',
    },
    actions: {
      enable: 'Enable voice',
      disable: 'Disable voice',
      tapToSpeak: 'Tap to speak',
      tapToStop: 'Tap to stop',
    },
  },

  // ─────────────────────────────────────────────
  // AUTH SCREENS
  // ─────────────────────────────────────────────
  auth: {
    signIn: {
      title: 'Sign in',
      subtitle: 'Continue your journey.',
      emailPlaceholder: 'Your email',
      passwordPlaceholder: 'Your password',
      submitLabel: 'Sign in',
      forgotPassword: 'Forgot password?',
      switchToSignUp: "Don't have an account? Sign up",
    },
    signUp: {
      title: 'Create account',
      subtitle: 'Your adventure starts here.',
      emailPlaceholder: 'Your email',
      passwordPlaceholder: 'Choose a password',
      submitLabel: 'Create account',
      switchToSignIn: 'Already have an account? Sign in',
    },
    error: {
      invalidCredentials: 'Email or password is incorrect.',
      emailInUse: 'An account with this email already exists.',
      weakPassword: 'Password must be at least 8 characters.',
      generic: 'Something went wrong. Please try again.',
    },
    loading: {
      signingIn: 'Signing in…',
      creatingAccount: 'Creating your account…',
    },
  },

  // ─────────────────────────────────────────────
  // SHARED / GLOBAL
  // ─────────────────────────────────────────────
  global: {
    loading: 'Loading…',
    error: {
      generic: {
        title: 'Something went wrong',
        message: 'Please try again.',
        retry: 'Try again',
      },
      noConnection: {
        title: 'No connection',
        message: 'Check your internet and try again.',
        retry: 'Retry',
      },
    },
    actions: {
      save: 'Save',
      cancel: 'Cancel',
      confirm: 'Confirm',
      delete: 'Delete',
      edit: 'Edit',
      done: 'Done',
      back: 'Back',
      close: 'Close',
      continue: 'Continue',
      goBack: 'Go back',
    },
    // Accessible labels for icon-only buttons
    a11y: {
      closeModal: 'Close',
      openMenu: 'Open menu',
      settings: 'Settings',
      voiceToggle: 'Toggle voice',
      diceRoll: 'Roll dice',
    },
  },
} as const;

// ─────────────────────────────────────────────
// Type helpers
// ─────────────────────────────────────────────

export type CopyKeys = typeof copy;
