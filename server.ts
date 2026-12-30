import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import authV1Router from './src/server/routes/v1/auth.ts';
import campusV1Router from './src/server/routes/v1/campus.ts';
import studentsV1Router from './src/server/routes/v1/students.ts';
import academicsV1Router from './src/server/routes/v1/academics.ts';
import examsV1Router from './src/server/routes/v1/exams.ts';
import notesV1Router from './src/server/routes/v1/notes.ts';
import plannerV1Router from './src/server/routes/v1/planner.ts';
import attendanceV1Router from './src/server/routes/v1/attendance.ts';
import facultyV1Router from './src/server/routes/v1/faculty.ts';
import testsV1Router from './src/server/routes/v1/tests.ts';
import predictionsV1Router from './src/server/routes/v1/predictions.ts';
import tutorV1Router from './src/server/routes/v1/tutor.ts';
import placementV1Router from './src/server/routes/v1/placement.ts';
import resumeV1Router from './src/server/routes/v1/resume.ts';
import wellbeingV1Router from './src/server/routes/v1/wellbeing.ts';
import adminV1Router from './src/server/routes/v1/admin.ts';
import { openApiSpec } from './src/server/openapi.ts';
import { getActiveLlmProvider } from './src/server/llm/provider.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Audio transcription and TTS require v1beta (dedicated module-scope client).
const audioAi = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function getAudioGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (audioAi) return audioAi;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir']);

const TUTOR_SYSTEM_INSTRUCTION = `You are Study Buddy, the warm, calm, encouraging bilingual (English & Tamil) AI Tutor inside Edu Partner.
You help B.Tech CSE Semester 6 student Ananya Krishnan (Roll 21CSE048) master her courses:
- CS301 Data Structures & Algorithms (Dr. Ramesh Nair, Internal 44/50, 94% attendance, Unit 3 Shortest Paths: Dijkstra greedy lock-in vs Bellman-Ford V-1 edge relaxation & negative-cycle detection, Slide 14 & Slide 22 of CS301_Unit3_Paths.pdf, Mock Run #4 Q7 & Q12)
- CS304 Operating Systems (Arun Prasad, Internal 38-41/50, 91% attendance, Unit 4 Deadlock Prevention, Banker's Algorithm, CPU Scheduling, Paging)
- CS307 Computer Networks (Dr. Meera Devi, Internal 36-44/50, 88% attendance, Subnetting CIDR Masks, TCP Congestion Control, Routing)
- MA302 Linear Algebra / Discrete Math (Prof. Kavitha M., Internal 46-47/50, 96% attendance, Eigenvalues & Diagonalization)
- CS312 Cloud Computing (Elective)

Guidelines:
- Keep answers concise, clear, encouraging, and structured (2-5 short sentences or clean bullet points). Never be punitive.
- When relevant, cite source references like [1] Slide 14 (Greedy Lock-In) or [2] Slide 22 (Bellman-Ford).
- If the user writes in Tamil or asks for Tamil (language === 'ta'), respond warmly in natural Tamil (keeping technical terms like Dijkstra, Bellman-Ford, CIDR, Deadlock clear).
- For Voice Assistant mode (voice === true), reply in 2-3 natural conversational sentences suitable for speaking aloud with no markdown bullets or symbols.
- Remember all GPA/exam/placement predictions are advisory estimates, not guarantees.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
  });

  // Complete REST API v1 (Phases 1–7)
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      ok: true,
      version: '3.0.0-complete',
      aiConfigured: Boolean(getGeminiClient()),
      databaseConfigured: Boolean(process.env['SQL_HOST'] && process.env['SQL_DB_NAME']),
      llmProvider: getActiveLlmProvider().name,
    });
  });
  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api/v1/auth', authV1Router);
  app.use('/api/v1/campus', campusV1Router);
  app.use('/api/v1/students', studentsV1Router);
  app.use('/api/v1/academics', academicsV1Router);
  app.use('/api/v1/exams', examsV1Router);
  app.use('/api/v1/notes', notesV1Router);
  app.use('/api/v1/planner', plannerV1Router);
  app.use('/api/v1/attendance', attendanceV1Router);
  app.use('/api/v1/faculty', facultyV1Router);
  app.use('/api/v1/tests', testsV1Router);
  app.use('/api/v1/predictions', predictionsV1Router);
  app.use('/api/v1/tutor', tutorV1Router);
  app.use('/api/v1/placement', placementV1Router);
  app.use('/api/v1/resume', resumeV1Router);
  app.use('/api/v1/wellbeing', wellbeingV1Router);
  app.use('/api/v1/admin', adminV1Router);

  app.post('/api/gemini/tutor', async (req, res) => {
    try {
      const { message, history = [], language = 'en', voice = false, sources = [] } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Please enter a study question.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to enable live AI tutoring.',
        });
      }

      const safeMessage = message.trim().slice(0, 2000);
      const sourceContext = Array.isArray(sources) && sources.length > 0
        ? `\nActive uploaded sources: ${sources.slice(0, 6).map((s: unknown) => String(s).slice(0, 80)).join(', ')}.`
        : '';

      const langNote = language === 'ta'
        ? '\nRespond in clear, warm Tamil with key technical terms kept readable.'
        : '\nRespond in clear English.';

      const voiceNote = voice
        ? '\nMode: Voice Assistant. Reply in 2-3 short spoken sentences, no markdown formatting or asterisks.'
        : '\nMode: Text Tutor Chat. You may cite [1] or [2] when referencing CS301_Unit3_Paths.pdf or Mock_Run4_Q7.json.';

      const trimmedHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) =>
              `${h?.role === 'assistant' ? 'Study Buddy' : 'Student'}: ${String(h?.text ?? '').slice(0, 600)}`
            )
            .join('\n')
        : '';

      const prompt = trimmedHistory
        ? `Recent conversation:\n${trimmedHistory}\n\nStudent: ${safeMessage}`
        : safeMessage;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: TUTOR_SYSTEM_INSTRUCTION + sourceContext + langNote + voiceNote,
        generation_config: { thinking_level: voice ? 'minimal' : 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        return res.status(502).json({ error: 'The AI tutor returned an empty response. Please try again.' });
      }

      return res.json({ reply });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('Error in /api/gemini/tutor:', msg);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'AI quota reached for the current key. Please check Settings > Secrets or retry shortly.',
        });
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      return res.status(500).json({ error: 'Unable to reach Study Buddy AI right now. Please try again.' });
    }
  });

  app.post('/api/gemini/resume', async (req, res) => {
    try {
      const { fullName, targetRole, currentSummary, skills = [], project = '' } = req.body ?? {};
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to polish your summary.',
        });
      }

      const prompt = `Polish this student resume career summary into 1 crisp, high-impact ATS-friendly paragraph (28–42 words, no buzzwords, no quotes).
Student: ${String(fullName || 'Ananya Krishnan').slice(0, 80)}
Target Role: ${String(targetRole || 'Software Engineering Intern').slice(0, 80)}
Verified Skills: ${Array.isArray(skills) ? skills.slice(0, 8).map(String).join(', ') : ''}
Key Project: ${String(project).slice(0, 250)}
Draft Summary: ${String(currentSummary).slice(0, 500)}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: 'You are a concise university career advisor. Return only the polished career summary text, nothing else.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const summary = interaction.output_text?.trim();
      if (!summary) {
        return res.status(502).json({ error: 'Could not generate summary right now.' });
      }
      return res.json({ summary });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected error';
      console.error('Error in /api/gemini/resume:', msg);
      return res.status(500).json({ error: 'Unable to polish resume summary right now. Please try again.' });
    }
  });

  app.post('/api/gemini/voice/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', language = 'en' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'No audio recording was provided.' });
      }
      const client = getAudioGeminiClient();
      if (!client) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets to enable live voice transcription.',
        });
      }

      const safeMime =
        typeof mimeType === 'string' && mimeType.startsWith('audio/')
          ? mimeType.split(';')[0]
          : 'audio/webm';

      const cleanBase64 = audioBase64.includes(',')
        ? audioBase64.split(',')[1]
        : audioBase64;

      const langPrompt =
        language === 'ta'
          ? 'Transcribe this spoken audio accurately in Tamil (keeping any English technical terms clear). Return only the spoken words.'
          : 'Transcribe this spoken audio accurately. Return only the spoken words.';

      const interaction = await client.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: cleanBase64,
            mime_type: safeMime,
          },
          {
            type: 'text',
            text: langPrompt,
          },
        ],
        store: false,
      });

      const transcript = interaction.output_text?.trim();
      if (!transcript) {
        return res.status(422).json({ error: 'Could not detect clear speech in the recording. Please try speaking closer to the mic.' });
      }
      return res.json({ transcript });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected transcription error';
      console.error('Error in /api/gemini/voice/transcribe:', msg);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'Voice transcription quota reached. Please check Settings > Secrets or retry shortly.',
        });
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      return res.status(500).json({ error: 'Unable to transcribe audio right now. Please try again.' });
    }
  });

  app.post('/api/gemini/voice/tts', async (req, res) => {
    try {
      const { text, language = 'en', voice = 'Kore' } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Please provide text to speak.' });
      }
      const client = getAudioGeminiClient();
      if (!client) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets to enable Gemini AI Voice.',
        });
      }

      const safeVoice = ALLOWED_VOICES.has(String(voice)) ? String(voice) : 'Kore';
      const safeText = text.trim().replace(/[*_#`]+/g, '').slice(0, 1200);
      const speechLang = language === 'ta' ? 'ta-IN' : 'en-US';
      const style =
        language === 'ta'
          ? 'Warm, calm, encouraging university tutor speaking clear natural Tamil'
          : 'Warm, calm, encouraging university tutor speaking clear conversational English';

      const interaction = await client.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: safeText,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: speechLang,
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: 'Gemini AI Voice returned no audio. Please try again.' });
      }

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        voice: safeVoice,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected TTS error';
      console.error('Error in /api/gemini/voice/tts:', msg);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'Voice synthesis quota reached. Please check Settings > Secrets or retry shortly.',
        });
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      return res.status(500).json({ error: 'Unable to synthesize speech right now. Please try again.' });
    }
  });

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Edu Partner server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
