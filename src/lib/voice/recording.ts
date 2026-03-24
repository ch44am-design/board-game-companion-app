/**
 * src/lib/voice/recording.ts
 *
 * Wraps expo-av Audio.Recording.
 * Handles permissions, start, stop, and cleanup.
 * Returns the local file URI for the recorded audio.
 *
 * Install: npx expo install expo-av
 */

import { Audio } from 'expo-av';

export interface RecordingResult {
  uri: string;
  durationMs: number;
}

let _recording: Audio.Recording | null = null;
let _recordingStartedAt: number | null = null;

export async function requestMicrophonePermission(): Promise<boolean> {
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
}

export async function startRecording(): Promise<void> {
  if (_recording) {
    await stopRecording().catch(() => null);
  }

  const hasPermission = await requestMicrophonePermission();
  if (!hasPermission) {
    throw new Error('Microphone permission denied. Please allow microphone access in settings.');
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY,
  );

  _recording = recording;
  _recordingStartedAt = Date.now();
}

export async function stopRecording(): Promise<RecordingResult | null> {
  if (!_recording) return null;

  const recording = _recording;
  const startedAt = _recordingStartedAt ?? Date.now();

  _recording = null;
  _recordingStartedAt = null;

  await recording.stopAndUnloadAsync();

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
  });

  const uri = recording.getURI();
  if (!uri) {
    throw new Error('Recording completed but no file URI was returned.');
  }

  const durationMs = Date.now() - startedAt;

  return { uri, durationMs };
}

export async function cancelRecording(): Promise<void> {
  if (!_recording) return;
  const recording = _recording;
  _recording = null;
  _recordingStartedAt = null;
  try {
    await recording.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
  } catch {
    // Discard errors on cancel
  }
}

export function isRecordingActive(): boolean {
  return _recording !== null;
}
