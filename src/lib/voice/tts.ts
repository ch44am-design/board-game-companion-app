/**
 * src/lib/voice/tts.ts
 *
 * Text-to-speech service layer.
 *
 * 'expo-speech' (default) — zero config, works on device and simulator.
 * 'elevenlabs'            — high quality via Supabase Edge Function.
 *
 * Set EXPO_PUBLIC_TTS_PROVIDER=elevenlabs to switch.
 * Install: npx expo install expo-speech expo-av
 */

import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';

export interface TTSCallbacks {
  onStart?: () => void;
  onDone?: () => void;
  onError?: (error: Error) => void;
}

type TTSProvider = 'expo-speech' | 'elevenlabs';

function getProvider(): TTSProvider {
  const env = process.env.EXPO_PUBLIC_TTS_PROVIDER as TTSProvider | undefined;
  if (env === 'elevenlabs') return 'elevenlabs';
  return 'expo-speech';
}

let _sound: Audio.Sound | null = null;

async function unloadCurrentSound(): Promise<void> {
  if (_sound) {
    const sound = _sound;
    _sound = null;
    try {
      await sound.stopAsync();
      await sound.unloadAsync();
    } catch {
      // Ignore errors during cleanup
    }
  }
}

async function speakWithExpoSpeech(text: string, callbacks?: TTSCallbacks): Promise<void> {
  await Speech.stop();

  callbacks?.onStart?.();

  return new Promise((resolve) => {
    Speech.speak(text, {
      language: 'en-GB',
      pitch: 0.95,
      rate: 0.9,
      onDone: () => {
        callbacks?.onDone?.();
        resolve();
      },
      onError: (err) => {
        const error = new Error(String(err));
        callbacks?.onError?.(error);
        resolve();
      },
      onStopped: () => {
        callbacks?.onDone?.();
        resolve();
      },
    });
  });
}

async function stopExpoSpeech(): Promise<void> {
  await Speech.stop();
}

async function speakWithElevenLabs(text: string, callbacks?: TTSCallbacks): Promise<void> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase credentials not configured for ElevenLabs TTS.');
  }

  callbacks?.onStart?.();

  await unloadCurrentSound();

  const response = await fetch(`${supabaseUrl}/functions/v1/tts-elevenlabs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
    },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`ElevenLabs TTS error ${response.status}: ${err}`);
  }

  const audioUri = response.url;

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
  });

  const { sound } = await Audio.Sound.createAsync(
    { uri: audioUri },
    { shouldPlay: true },
    (status) => {
      if (!status.isLoaded) return;
      if (status.didJustFinish) {
        callbacks?.onDone?.();
        unloadCurrentSound();
      }
    },
  );

  _sound = sound;
}

async function stopElevenLabs(): Promise<void> {
  await unloadCurrentSound();
}

export async function speak(text: string, callbacks?: TTSCallbacks): Promise<void> {
  const provider = getProvider();

  if (!text.trim()) {
    callbacks?.onDone?.();
    return;
  }

  if (provider === 'elevenlabs') {
    return speakWithElevenLabs(text, callbacks);
  }

  return speakWithExpoSpeech(text, callbacks);
}

export async function stopSpeaking(): Promise<void> {
  const provider = getProvider();
  if (provider === 'elevenlabs') {
    await stopElevenLabs();
  } else {
    await stopExpoSpeech();
  }
}

export function isTTSConfigured(): boolean {
  return getProvider() !== 'expo-speech';
}

export function getTTSProvider(): TTSProvider {
  return getProvider();
}
