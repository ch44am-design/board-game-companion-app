/**
 * app/_layout.tsx
 *
 * Root layout — wires Supabase auth.
 *
 * Auth flow:
 *   1. On mount, check for an existing session.
 *   2. Subscribe to auth state changes for the lifetime of the app.
 *   3. While session state is unknown, show a splash/loading screen.
 *   4. If no session, render the sign-in gate (OTP or anonymous).
 *   5. If session exists, render the tab navigator normally.
 *
 * Kept deliberately minimal — no large auth UI yet.
 * Expand the <SignInGate> component as auth requirements grow.
 */

import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack } from 'expo-router';
import { Session } from '@supabase/supabase-js';

import { supabase, isSupabaseConfigured } from '../src/lib/supabase';
import { useStore } from '../src/store';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type AuthPhase = 'loading' | 'unauthenticated' | 'authenticated';

// ---------------------------------------------------------------------------
// Sign-in gate (minimal OTP flow)
// ---------------------------------------------------------------------------

function SignInGate({ onSessionReady }: { onSessionReady: () => void }) {
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSendOtp() {
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setLoading(false);
    if (authError) {
      setError(authError.message);
    } else {
      setOtpSent(true);
    }
  }

  async function handleVerifyOtp() {
    if (!otp.trim()) return;
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: otp.trim(),
      type: 'email',
    });
    setLoading(false);
    if (authError) {
      setError(authError.message);
    } else {
      onSessionReady();
    }
  }

  async function handleAnonymousSignIn() {
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInAnonymously();
    setLoading(false);
    if (authError) {
      setError(authError.message);
    } else {
      onSessionReady();
    }
  }

  return (
    <View style={authStyles.container}>
      <Text style={authStyles.title}>Board Game Companion</Text>
      <Text style={authStyles.subtitle}>Sign in to continue your journey</Text>

      {error && <Text style={authStyles.error}>{error}</Text>}

      {!otpSent ? (
        <>
          <TextInput
            style={authStyles.input}
            placeholder="Email address"
            placeholderTextColor="#888"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <TouchableOpacity
            style={[authStyles.button, loading && authStyles.buttonDisabled]}
            onPress={handleSendOtp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={authStyles.buttonText}>Send magic link</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={authStyles.ghostButton}
            onPress={handleAnonymousSignIn}
            disabled={loading}
          >
            <Text style={authStyles.ghostButtonText}>Continue as guest</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={authStyles.hint}>Check your email for a 6-digit code.</Text>
          <TextInput
            style={authStyles.input}
            placeholder="000000"
            placeholderTextColor="#888"
            value={otp}
            onChangeText={setOtp}
            keyboardType="number-pad"
            maxLength={6}
          />
          <TouchableOpacity
            style={[authStyles.button, loading && authStyles.buttonDisabled]}
            onPress={handleVerifyOtp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={authStyles.buttonText}>Verify code</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={authStyles.ghostButton} onPress={() => setOtpSent(false)}>
            <Text style={authStyles.ghostButtonText}>← Back</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Root layout
// ---------------------------------------------------------------------------

export default function RootLayout() {
  const [authPhase, setAuthPhase] = useState<AuthPhase>('loading');
  const { setUser, loadProfile, loadCampaignData, clearData } = useStore();

  async function bootstrapUserData(session: Session) {
    const userId = session.user.id;
    setUser(session.user);
    await Promise.allSettled([
      loadProfile(userId),
      loadCampaignData(userId),
    ]);
  }

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setAuthPhase('authenticated');
      return;
    }

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        await bootstrapUserData(session);
        setAuthPhase('authenticated');
      } else {
        setAuthPhase('unauthenticated');
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event: string, session: Session | null) => {
        if (session) {
          await bootstrapUserData(session);
          setAuthPhase('authenticated');
        } else {
          clearData();
          setAuthPhase('unauthenticated');
        }
      },
    );

    return () => {
      subscription.unsubscribe();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (authPhase === 'loading') {
    return (
      <View style={splashStyles.container}>
        <ActivityIndicator size="large" color="#c9a84c" />
        <Text style={splashStyles.loadingText}>Loading your world…</Text>
      </View>
    );
  }

  if (authPhase === 'unauthenticated') {
    return (
      <SignInGate
        onSessionReady={async () => {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            await bootstrapUserData(session);
          }
          setAuthPhase('authenticated');
        }}
      />
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="gameplay" options={{ presentation: 'fullScreenModal' }} />
    </Stack>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const authStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  title: {
    color: '#c9a84c',
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    color: '#888',
    fontSize: 14,
    marginBottom: 16,
    textAlign: 'center',
  },
  hint: {
    color: '#aaa',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 4,
  },
  input: {
    width: '100%',
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#fff',
    fontSize: 15,
  },
  button: {
    width: '100%',
    backgroundColor: '#c9a84c',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#111',
    fontWeight: '700',
    fontSize: 15,
  },
  ghostButton: {
    paddingVertical: 10,
  },
  ghostButtonText: {
    color: '#666',
    fontSize: 13,
  },
  error: {
    color: '#e05c5c',
    fontSize: 13,
    textAlign: 'center',
  },
});

const splashStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#666',
    fontSize: 13,
    marginTop: 4,
  },
});
