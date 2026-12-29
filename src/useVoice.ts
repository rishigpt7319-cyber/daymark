import { useCallback, useEffect, useRef, useState } from 'react';
import { toWav16k } from './wav';
import { savedPin } from './write';

export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';
export type Lang = 'en-IN' | 'hi-IN' | 'unknown';

const ASK = '/api/ask';
const MAX_RECORD_MS = 25_000; // Sarvam's speech-to-text takes up to 30 seconds per request

interface AskResponse {
  transcript?: string;
  reply?: string;
  audio?: string | null; // base64 mp3
  error?: string;
  detail?: string;
}

const ERRORS: Record<string, string> = {
  not_configured: 'The voice bot is not set up yet (the Sarvam key is missing).',
  stt_failed: 'I could not understand the audio. Please try again, a little closer to the phone.',
  empty_speech: 'I did not catch anything. Tap the mic and try again.',
  data_unavailable: 'I could not reach your spending data right now.',
  chat_failed: 'The AI could not answer right now. Please try again.',
};

/** Records a question (or takes typed text), sends it to /api/ask and plays back the spoken answer. */
export function useVoice(lang: Lang = 'en-IN') {
  const [phase, setPhase] = useState<Phase>('idle');
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [canReplay, setCanReplay] = useState(false);

  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const lastAudio = useRef<string | null>(null);

  const stopTracks = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  const play = useCallback((b64: string) => {
    audio.current?.pause();
    const a = new Audio(`data:audio/mpeg;base64,${b64}`);
    audio.current = a;
    a.onended = () => setPhase('idle');
    a.onerror = () => setPhase('idle');
    setPhase('speaking');
    a.play().catch(() => setPhase('idle')); // the browser may block autoplay: the Replay button still works
  }, []);

  const send = useCallback(
    async (body: BodyInit, extra?: Record<string, string>) => {
      const pin = savedPin();
      const headers: Record<string, string> = { ...(extra ?? {}), ...(pin ? { 'x-pin': pin } : {}) };
      setPhase('thinking');
      setError('');
      const began = Date.now();
      const kb = body instanceof FormData ? Math.round(((body.get('audio') as Blob | null)?.size ?? 0) / 1024) : 0;
      try {
        let res: Response;
        try {
          res = await fetch(ASK, { method: 'POST', body, headers });
        } catch {
          // A dropped connection on mobile: try once more before giving up
          res = await fetch(ASK, { method: 'POST', body, headers }).catch((e: unknown) => {
            throw new Error(`Could not reach the server (${e instanceof Error ? e.message : 'network error'}) after ${Math.round((Date.now() - began) / 100) / 10}s, sending ${kb} KB. Please try again.`);
          });
        }
        const data = (await res.json().catch(() => ({ error: 'server_error', detail: `HTTP ${res.status}` }))) as AskResponse;
        if (!res.ok || data.error) throw new Error((ERRORS[data.error ?? ''] ?? 'Something went wrong. Please try again.') + (data.detail ? `\n\nDetails: ${data.detail}` : ''));
        setTranscript(data.transcript ?? '');
        setReply(data.reply ?? '');
        lastAudio.current = data.audio ?? null;
        setCanReplay(Boolean(data.audio));
        if (data.audio) play(data.audio);
        else setPhase('idle');
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.');
        setPhase('idle');
      }
    },
    [play],
  );

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError('');
    audio.current?.pause();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record audio. You can type your question instead.');
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch {
      setError('Microphone permission was denied. Allow the microphone for this site, or type your question.');
      return;
    }
    const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream.current, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
    rec.onstop = async () => {
      stopTracks();
      const type = rec.mimeType || mime || 'audio/webm';
      const blob = new Blob(chunks.current, { type });
      if (blob.size < 1500) {
        setError(ERRORS.empty_speech ?? '');
        setPhase('idle');
        return;
      }
      setPhase('thinking');
      const wav = await toWav16k(blob); // falls back to the original recording if the browser cannot convert it
      const form = new FormData();
      form.append('lang', lang);
      if (wav) form.append('audio', wav, 'speech.wav');
      else form.append('audio', blob, type.includes('mp4') ? 'speech.m4a' : 'speech.webm');
      void send(form);
    };
    recorder.current = rec;
    rec.start();
    setPhase('listening');
    timer.current = setTimeout(stop, MAX_RECORD_MS);
  }, [send, stop, lang]);

  const askText = useCallback(
    (text: string) => {
      const q = text.trim().slice(0, 300);
      if (q) void send(JSON.stringify({ text: q }), { 'content-type': 'application/json' });
    },
    [send],
  );

  const replay = useCallback(() => lastAudio.current && play(lastAudio.current), [play]);
  const stopSpeaking = useCallback(() => {
    audio.current?.pause();
    setPhase('idle');
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      audio.current?.pause();
      stopTracks();
    },
    [],
  );

  return { phase, transcript, reply, error, canReplay, start, stop, askText, replay, stopSpeaking };
}
