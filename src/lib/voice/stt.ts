/**
 * src/lib/voice/stt.ts
 *
 * Speech-to-text service layer.
 *
 * Mock mode: no env var set — returns canned transcript after delay.
 * Production: set EXPO_PUBLIC_STT_PROVIDER to 'whisper' or 'deepgram'.
 * All provider calls route through Supabase Edge Functions — API keys never in client.
 */

export interface STTResult {
  transcript: string;
  confidence: number;
}

type STTProvider = 'mock' | 'whisper' | 'deepgram';

function getProvider(): STTProvider {
  const env = process.env.EXPO_PUBLIC_STT_PROVIDER as STTProvider | undefined;
  if (env === 'whisper' || env === 'deepgram') return env;
  return 'mock';
}

const MOCK_TRANSCRIPTS = [
  'I look around the room carefully',
  'I approach the figure cautiously',
  'I ask the stranger their name',
  'I draw my weapon and stand ready',
  'I search for a hidden passage',
];

async function transcribeMock(_uri: string): Promise<STTResult> {
  await new Promise((r) => setTimeout(r, 900));
  const transcript = MOCK_TRANSCRIPTS[Math.floor(Math.random() * MOCK_TRANSCRIPTS.length)];
  return { transcript, confidence: 0.95 };
}

async function transcribeWhisper(uri: string): Promise<STTResult> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase credentials not configured for Whisper STT.');
  }

  const response = await fetch(uri);
  const audioBlob = await response.blob();

  const form = new FormData();
  form.append('audio', audioBlob, 'recording.m4a');
  form.append('language', 'en');

  const sttResponse = await fetch(`${supabaseUrl}/functions/v1/stt-whisper`, {
    method: 'POST',
    headers: { apikey: supabaseAnonKey },
    body: form,
  });

  if (!sttResponse.ok) {
    const err = await sttResponse.text();
    throw new Error(`Whisper STT error ${sttResponse.status}: ${err}`);
  }

  return sttResponse.json() as Promise<STTResult>;
}

async function transcribeDeepgram(uri: string): Promise<STTResult> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase credentials not configured for Deepgram STT.');
  }

  const response = await fetch(uri);
  const audioBlob = await response.blob();

  const form = new FormData();
  form.append('audio', audioBlob, 'recording.m4a');

  const sttResponse = await fetch(`${supabaseUrl}/functions/v1/stt-deepgram`, {
    method: 'POST',
    headers: { apikey: supabaseAnonKey },
    body: form,
  });

  if (!sttResponse.ok) {
    const err = await sttResponse.text();
    throw new Error(`Deepgram STT error ${sttResponse.status}: ${err}`);
  }

  return sttResponse.json() as Promise<STTResult>;
}

export async function transcribeAudio(uri: string): Promise<STTResult> {
  const provider = getProvider();

  switch (provider) {
    case 'whisper':
      return transcribeWhisper(uri);
    case 'deepgram':
      return transcribeDeepgram(uri);
    case 'mock':
    default:
      return transcribeMock(uri);
  }
}

export function isSTTConfigured(): boolean {
  return getProvider() !== 'mock';
}
