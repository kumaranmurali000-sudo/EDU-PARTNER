import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { UI_TEXT } from '../data/translations';

interface TranscriptEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
  audioBase64?: string;
  audioMime?: string;
  voiceName?: string;
}

type VoiceName = 'Kore' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir';

const VOICES: Array<{ id: VoiceName; labelEn: string; labelTa: string }> = [
  { id: 'Kore', labelEn: 'Kore (Calm)', labelTa: 'Kore (அமைதியான)' },
  { id: 'Zephyr', labelEn: 'Zephyr (Bright)', labelTa: 'Zephyr (தெளிவான)' },
  { id: 'Puck', labelEn: 'Puck (Friendly)', labelTa: 'Puck (நட்பான)' },
  { id: 'Charon', labelEn: 'Charon (Deep)', labelTa: 'Charon (ஆழமான)' },
  { id: 'Fenrir', labelEn: 'Fenrir (Bold)', labelTa: 'Fenrir (உறுதியான)' },
];

const SPEEDS = [0.85, 1.0, 1.15, 1.25] as const;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function AIVoiceAssistant() {
  const { language, toggleLanguage, navigate, uploadedSources, showToast } = useApp();
  const isTa = language === 'ta';
  const t = UI_TEXT[language];

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [voice, setVoice] = useState<VoiceName>('Kore');
  const [speed, setSpeed] = useState<number>(1.0);
  const [typedInput, setTypedInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([
    {
      id: 'v1',
      role: 'user',
      text: isTa
        ? 'பெல்மேன்-ஃபோர்டு அல்காரிதத்தை சுருக்கமாக விளக்குங்கள்.'
        : 'Give me a 30-second recap of Bellman-Ford.',
      time: '10:21 AM',
    },
    {
      id: 'v2',
      role: 'assistant',
      text: isTa
        ? 'பெல்மேன்-ஃபோர்டு ஒவ்வொரு விளிம்பையும் V-1 முறை தளர்த்துவதால், எதிர்மறை எடைகளையும் பாதுகாப்பாகக் கையாளும். கூடுதல் V-வது சுழற்சி எதிர்மறை சுழற்சிகளைக் கண்டறிய உதவும்.'
        : 'Bellman-Ford relaxes every edge V minus 1 times, so it handles negative weights safely. A final V-th pass catches any negative cycles.',
      time: '10:21 AM',
    },
  ]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcript.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const playBase64Audio = async (
    entryId: string,
    audioBase64: string,
    mimeType = 'audio/wav'
  ) => {
    if (muted) return;
    stopPlayback();
    const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
    audio.playbackRate = speed;
    audioRef.current = audio;
    setSpeakingId(entryId);
    audio.onended = () => {
      setSpeakingId((curr) => (curr === entryId ? null : curr));
    };
    audio.onerror = () => {
      setSpeakingId((curr) => (curr === entryId ? null : curr));
    };
    try {
      await audio.play();
    } catch {
      setSpeakingId(null);
      setStatusNote(
        isTa
          ? 'தானியங்கி ஒலி நிறுத்தப்பட்டது. கேட்க "Play" பொத்தானை அழுத்தவும்.'
          : 'Autoplay paused by browser. Tap Play on the message to listen.'
      );
    }
  };

  const speakWithBrowserFallback = (entryId: string, text: string) => {
    if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    stopPlayback();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'ta' ? 'ta-IN' : 'en-US';
    utter.rate = speed;
    setSpeakingId(entryId);
    utter.onend = () => setSpeakingId((curr) => (curr === entryId ? null : curr));
    utter.onerror = () => setSpeakingId((curr) => (curr === entryId ? null : curr));
    window.speechSynthesis.speak(utter);
  };

  const synthesizeAndPlay = async (entryId: string, text: string) => {
    if (muted) return;
    setSynthesizing(true);
    try {
      const resp = await fetch('/api/gemini/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language, voice }),
      });
      const data = (await resp.json()) as {
        audioBase64?: string;
        mimeType?: string;
        voice?: string;
        error?: string;
      };
      if (!resp.ok || !data.audioBase64) {
        setStatusNote(
          data.error ||
            (isTa
              ? 'உலாவி குரல் மூலம் படிக்கப்படுகிறது.'
              : 'Using browser voice playback as fallback.')
        );
        speakWithBrowserFallback(entryId, text);
        return;
      }
      setTranscript((prev) =>
        prev.map((item) =>
          item.id === entryId
            ? {
                ...item,
                audioBase64: data.audioBase64,
                audioMime: data.mimeType || 'audio/wav',
                voiceName: data.voice || voice,
              }
            : item
        )
      );
      await playBase64Audio(entryId, data.audioBase64, data.mimeType || 'audio/wav');
    } catch {
      speakWithBrowserFallback(entryId, text);
    } finally {
      setSynthesizing(false);
    }
  };

  const askVoice = async (query: string) => {
    const clean = query.trim();
    if (!clean || thinking || transcribing) return;

    setErrorMsg(null);
    setStatusNote(null);
    stopPlayback();

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userId = `vu-${Date.now()}`;
    setTranscript((prev) => [...prev, { id: userId, role: 'user', text: clean, time: now }]);
    setThinking(true);

    try {
      const resp = await fetch('/api/gemini/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          language,
          voice: true,
          sources: uploadedSources,
          history: transcript.slice(-4).map((e) => ({ role: e.role, text: e.text })),
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok || !data.reply) {
        setErrorMsg(
          data.error ||
            (isTa
              ? 'AI குரல் பதில் இப்போது கிடைக்கவில்லை.'
              : 'Could not get a voice reply right now.')
        );
        return;
      }

      const replyId = `va-${Date.now()}`;
      setTranscript((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'assistant',
          text: data.reply!,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setThinking(false);
      await synthesizeAndPlay(replyId, data.reply);
    } catch {
      setErrorMsg(
        isTa
          ? 'இணையப் பிழை. மீண்டும் முயற்சிக்கவும்.'
          : 'Network error reaching Study Buddy Voice. Please try again.'
      );
    } finally {
      setThinking(false);
    }
  };

  const startRecording = async () => {
    setErrorMsg(null);
    setStatusNote(null);
    stopPlayback();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        isTa
          ? 'இந்த உலாவியில் மைக்ரோஃபோன் பதிவு கிடைக்கவில்லை. கீழே தட்டச்சு செய்து பேசவும்.'
          : 'Microphone recording is not available in this browser. Type your question below to hear AI Voice respond.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) =>
        MediaRecorder.isTypeSupported(m)
      );
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;

        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (blob.size < 400) {
          setErrorMsg(
            isTa
              ? 'பதிவு மிகவும் சிறியது. மீண்டும் மைக்கை அழுத்திப் பேசவும்.'
              : 'Recording was too short. Tap the mic and speak a full question.'
          );
          return;
        }

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const resp = await fetch('/api/gemini/voice/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType, language }),
          });
          const data = (await resp.json()) as { transcript?: string; error?: string };
          if (!resp.ok || !data.transcript) {
            setErrorMsg(
              data.error ||
                (isTa
                  ? 'குரலை உரையாக மாற்ற முடியவில்லை.'
                  : 'Could not transcribe your recording.')
            );
            return;
          }
          setTranscribing(false);
          await askVoice(data.transcript);
        } catch {
          setErrorMsg(
            isTa
              ? 'குரல் பதிவேற்றத்தில் பிழை ஏற்பட்டது.'
              : 'Error uploading audio for transcription. Please try again.'
          );
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg(
        isTa
          ? 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவி அமைப்புகளில் அனுமதிக்கவும் அல்லது கீழே தட்டச்சு செய்யவும்.'
          : 'Microphone access was denied or unavailable. Allow mic access or type your question below.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const toggleMic = () => {
    if (recording) {
      stopRecording();
    } else if (!transcribing && !thinking) {
      void startRecording();
    }
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    const text = typedInput.trim();
    setTypedInput('');
    void askVoice(text);
  };

  const handleReplay = (entry: TranscriptEntry) => {
    if (speakingId === entry.id) {
      stopPlayback();
      return;
    }
    if (entry.audioBase64) {
      void playBase64Audio(entry.id, entry.audioBase64, entry.audioMime || 'audio/wav');
    } else {
      void synthesizeAndPlay(entry.id, entry.text);
    }
  };

  const handleClear = () => {
    stopPlayback();
    setTranscript([]);
    setErrorMsg(null);
    setStatusNote(null);
    showToast(isTa ? 'உரையாடல் அழிக்கப்பட்டது.' : 'Transcript cleared.');
  };

  const isBusy = transcribing || thinking || synthesizing;
  const isActiveWave = recording || transcribing || thinking || synthesizing || Boolean(speakingId);

  const stateLabel = recording
    ? isTa
      ? `பதிவாகிறது • ${recordSeconds}வி`
      : `Recording • ${recordSeconds}s — tap to send`
    : transcribing
      ? isTa
        ? 'குரல் உரையாக மாற்றப்படுகிறது...'
        : 'Transcribing speech...'
      : thinking
        ? isTa
          ? 'பதில் தயாராகிறது...'
          : 'Thinking...'
        : synthesizing
          ? isTa
            ? 'AI குரல் உருவாகிறது...'
            : 'Generating AI voice...'
          : speakingId
            ? isTa
              ? 'பதில் ஒலிக்கிறது...'
              : 'Speaking reply...'
            : isTa
              ? 'தயார் • பேச மைக்கை அழுத்தவும்'
              : 'Ready • Tap mic or type below';

  const quickPrompts = isTa
    ? [
        'Dijkstra அல்காரிதத்தை சுருக்கமாக விளக்குங்கள்',
        'பெல்மேன்-ஃபோர்டு 30 விநாடி சுருக்கம்',
        'OS Deadlock தடுப்பு வழிகள் என்ன?',
      ]
    : [
        'Quiz me on Dijkstra',
        '30s Bellman-Ford recap',
        'Explain OS Deadlock prevention',
      ];

  return (
    <div className="w-full min-w-0 flex flex-col gap-5">
      {/* Header Row */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="font-display text-display-lg text-light-on-background dark:text-dark-on-background">
            {t.voiceTitle}
          </h1>
          <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
            {isTa
              ? 'நிகழ்நேர தமிழ் & ஆங்கிலம் AI குரல் பயிற்சி — மைக் பதிவு, உரை மற்றும் இயற்கை குரல் பதில்'
              : 'Live bilingual AI voice coaching with real mic recording, Gemini transcription, and natural speech replies'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border font-label text-label-sm hover:bg-light-surface-subtle transition-colors"
          >
            <Icon name="translate" className="text-body-md text-light-primary dark:text-dark-primary" />
            <span>{isTa ? 'தமிழ் → EN' : 'EN → தமிழ்'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('ai-tutor')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm whitespace-nowrap hover:bg-light-primary-accent/40 transition-colors"
          >
            <Icon name="chat" className="text-body-md" />
            <span>{isTa ? 'உரை உரையாடல்' : 'Text Chat Mode'}</span>
          </button>
        </div>
      </section>

      {/* Main Landscape 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch w-full min-w-0">
        {/* Left 6 Columns: Voice Stage + Typed Input */}
        <article className="lg:col-span-6 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-5 sm:p-6 shadow-sm flex flex-col gap-5">
          {/* Status + Voice Settings Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm ${
                recording
                  ? 'bg-tile-pink text-on-tile'
                  : 'bg-tile-lavender text-on-tile'
              }`}
            >
              <Icon name="graphic_eq" className="text-body-sm shrink-0" />
              <span>{stateLabel}</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value as VoiceName)}
                aria-label={isTa ? 'AI குரலைத் தேர்ந்தெடுக்கவும்' : 'Select AI voice'}
                className="px-3 py-1.5 rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-label text-label-sm focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {isTa ? v.labelTa : v.labelEn}
                  </option>
                ))}
              </select>

              <select
                value={speed}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setSpeed(next);
                  if (audioRef.current) audioRef.current.playbackRate = next;
                }}
                aria-label={isTa ? 'பேச்சு வேகம்' : 'Playback speed'}
                className="px-3 py-1.5 rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-label text-label-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary"
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s.toFixed(2).replace(/\.00$/, '.0')}x
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Center Mic Orb */}
          <div className="flex flex-col items-center justify-center gap-4 py-3">
            <button
              type="button"
              onClick={toggleMic}
              disabled={transcribing || thinking}
              aria-label={recording ? 'Stop recording and send' : 'Start voice recording'}
              className={`relative w-36 h-36 sm:w-40 sm:h-40 rounded-full flex items-center justify-center transition-all duration-200 disabled:opacity-60 ${
                recording
                  ? 'scale-105 bg-light-danger text-white shadow-xl'
                  : speakingId
                    ? 'bg-tile-mint text-on-tile shadow-lg scale-102'
                    : isBusy
                      ? 'bg-light-primary text-light-on-primary shadow-lg'
                      : 'bg-tile-lavender text-on-tile hover:scale-105 shadow-sm'
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <Icon
                  name={
                    recording
                      ? 'stop'
                      : transcribing || thinking || synthesizing
                        ? 'hourglass_top'
                        : speakingId
                          ? 'volume_up'
                          : 'mic'
                  }
                  className="text-[48px]"
                />
                <div className="flex items-end gap-1 h-5">
                  {[0.45, 0.85, 1, 0.72, 0.5].map((h, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full ${isActiveWave ? 'bg-current' : 'bg-current/35'}`}
                      style={{
                        height: `${h * 20}px`,
                        animation: isActiveWave
                          ? `voiceWave ${0.6 + i * 0.12}s ease-in-out infinite`
                          : 'none',
                      }}
                    />
                  ))}
                </div>
              </div>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={toggleMic}
                disabled={transcribing || thinking}
                className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-label text-label-lg hover:opacity-90 disabled:opacity-60 ${
                  recording
                    ? 'bg-light-danger text-white'
                    : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                }`}
              >
                <Icon name={recording ? 'stop_circle' : 'mic'} className="text-title-md" />
                <span>
                  {recording
                    ? isTa
                      ? 'நிறுத்தி அனுப்பு'
                      : 'Stop & Send'
                    : isTa
                      ? 'பேச தொடங்கு'
                      : 'Start Speaking'}
                </span>
              </button>

              {speakingId && (
                <button
                  type="button"
                  onClick={stopPlayback}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-tile-peach text-on-tile font-label text-label-sm hover:opacity-90"
                >
                  <Icon name="stop" className="text-body-md" />
                  <span>{isTa ? 'ஒலி நிறுத்து' : 'Stop Audio'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMuted((m) => {
                    if (!m) stopPlayback();
                    return !m;
                  });
                }}
                aria-label={muted ? 'Unmute voice output' : 'Mute voice output'}
                className="w-11 h-11 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border flex items-center justify-center hover:bg-light-primary-accent/40"
              >
                <Icon name={muted ? 'volume_off' : 'volume_up'} className="text-title-md" />
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="w-full rounded-input bg-tile-pink/60 border border-light-danger/30 p-3 font-body text-body-sm text-on-tile"
            >
              {errorMsg}
            </div>
          )}

          {statusNote && !errorMsg && (
            <div className="w-full rounded-input bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-3 font-body text-body-sm text-light-muted dark:text-dark-muted">
              {statusNote}
            </div>
          )}

          {/* Type & Speak Bar (works even without microphone) */}
          <form onSubmit={handleTypedSubmit} className="flex flex-col sm:flex-row gap-2 w-full">
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={
                isTa
                  ? 'மைக் இல்லையா? இங்கே தட்டச்சு செய்து AI குரல் பதிலை கேட்கவும்...'
                  : 'Or type your question to hear AI Voice reply...'
              }
              disabled={thinking || transcribing}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
            <button
              type="submit"
              disabled={!typedInput.trim() || thinking || transcribing}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap hover:opacity-90 disabled:opacity-50 shrink-0"
            >
              <Icon name="send" className="text-body-md" />
              <span>{isTa ? 'கேள் & கேள்வி கேட்க' : 'Ask Voice'}</span>
            </button>
          </form>

          {/* Quick Prompts */}
          <div className="flex flex-col gap-2 w-full pt-2 border-t border-light-border dark:border-dark-border">
            <span className="font-label text-label-sm text-light-muted dark:text-dark-muted">
              {isTa ? 'இவற்றை முயற்சிக்கவும்:' : 'Try asking:'}
            </span>
            <div className="flex flex-wrap gap-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={thinking || transcribing}
                  onClick={() => void askVoice(prompt)}
                  className="px-3.5 py-1.5 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm hover:bg-light-primary-accent/50 transition-colors disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </article>

        {/* Right 6 Columns: Live Transcript with Replay Buttons */}
        <article className="lg:col-span-6 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-5 sm:p-6 shadow-sm flex flex-col gap-4 min-h-[420px]">
          <header className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-border dark:border-dark-border">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {isTa ? 'நேரடி உரையாடல் பதிவு' : 'Live Voice Transcript'}
              </h2>
              <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                {voice} • {speed.toFixed(2).replace(/\.00$/, '.0')}x • {isTa ? 'தமிழ்' : 'English'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm hover:text-light-danger transition-colors"
            >
              <Icon name="delete_outline" className="text-body-md" />
              <span>{isTa ? 'அழி' : 'Clear'}</span>
            </button>
          </header>

          <div className="flex-1 flex flex-col gap-3 max-h-[430px] overflow-y-auto pr-1">
            {transcript.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 p-6 rounded-card bg-light-surface-subtle/50 dark:bg-dark-surface-subtle/40 border border-dashed border-light-border dark:border-dark-border">
                <Icon name="record_voice_over" className="text-display-lg text-light-muted" />
                <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                  {isTa
                    ? 'பேச மைக்கை அழுத்தவும் அல்லது இடதுபுறம் தட்டச்சு செய்யவும்.'
                    : 'Tap the mic to record or type a question on the left to start your voice session.'}
                </p>
              </div>
            ) : (
              transcript.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-card p-3.5 sm:p-4 flex flex-col gap-1.5 ${
                    entry.role === 'user'
                      ? 'self-end max-w-[90%] bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'self-start max-w-[94%] bg-light-surface-subtle text-light-on-surface-subtle dark:bg-dark-surface-subtle dark:text-dark-on-surface-subtle border border-light-border dark:border-dark-border'
                  }`}
                >
                  {entry.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary">
                        <Icon name="smart_toy" className="text-body-md" />
                        <span>
                          {isTa ? 'படிப்புத் துணை குரல்' : 'Study Buddy Voice'}
                          {entry.voiceName ? ` • ${entry.voiceName}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReplay(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border font-label text-label-sm hover:opacity-85 shrink-0"
                      >
                        <Icon
                          name={speakingId === entry.id ? 'stop' : 'play_arrow'}
                          className="text-body-sm"
                        />
                        <span>
                          {speakingId === entry.id
                            ? isTa
                              ? 'நிறுத்து'
                              : 'Stop'
                            : isTa
                              ? 'கேள்'
                              : 'Play'}
                        </span>
                      </button>
                    </div>
                  )}
                  <p className="font-body text-body-md leading-relaxed break-words">{entry.text}</p>
                  <span
                    className={`font-body text-body-sm self-end ${
                      entry.role === 'user' ? 'opacity-80' : 'text-light-muted dark:text-dark-muted'
                    }`}
                  >
                    {entry.time}
                  </span>
                </div>
              ))
            )}
            <div ref={scrollEndRef} />
          </div>

          <footer className="rounded-input bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-3 flex items-start gap-2.5">
            <Icon
              name="auto_awesome"
              className="text-title-md text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
            />
            <p className="font-body text-body-sm text-light-muted dark:text-dark-muted leading-snug">
              {isTa
                ? 'உங்கள் பாடக்குறிப்புகளின் அடிப்படையில் AI உருவாக்கும் குரல் வழிகாட்டல். மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல.'
                : 'Powered by Gemini speech transcription, grounded tutoring, and natural TTS. AI-Generated coaching; estimate, not a guarantee.'}
            </p>
          </footer>
        </article>
      </div>
    </div>
  );
}
