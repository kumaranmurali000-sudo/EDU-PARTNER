import { GoogleGenAI } from '@google/genai';

export interface TutorCitation {
  ref: number;
  document: string;
  page: number;
  excerpt: string;
}

export interface LlmGenerateParams {
  question: string;
  language: 'en' | 'ta';
  voice?: boolean;
  citations: TutorCitation[];
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface LlmProvider {
  readonly name: 'gemini' | 'mock';
  generateTutorReply(params: LlmGenerateParams): Promise<string>;
}

class MockTutorProvider implements LlmProvider {
  readonly name = 'mock' as const;

  async generateTutorReply(params: LlmGenerateParams): Promise<string> {
    if (params.citations.length === 0) {
      return params.language === 'ta'
        ? 'உங்கள் பதிவேற்றப்பட்ட பாடக்குறிப்புகளில் இந்தக் கேள்விக்குப் பொருத்தமான குறிப்புகள் கிடைக்கவில்லை. தயவுசெய்து தொடர்புடைய PDF-ஐ பதிவேற்றவும் அல்லது வேறு வார்த்தைகளில் கேட்கவும். (மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல)'
        : 'Your currently uploaded course documents do not cover that question directly. Try uploading the relevant lecture PDF or asking about topics already in your syllabus, such as Dijkstra or Bellman-Ford. (Estimate, not a guarantee)';
    }

    const first = params.citations[0];
    if (params.language === 'ta') {
      return `உங்கள் பாடக்குறிப்பின் அடிப்படையில் [${first.ref}] (${first.document}, பக்கம் ${first.page}): ${first.excerpt} இதைச் சிறிய படிகளாகப் பிரித்துப் பயிற்சி செய்யலாம். (மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல)`;
    }
    return `Based on your uploaded course material [${first.ref}] (${first.document}, p. ${first.page}): ${first.excerpt} Let me know if you'd like a quick practice question on this! (Estimate, not a guarantee)`;
  }
}

class GeminiTutorProvider implements LlmProvider {
  readonly name = 'gemini' as const;
  private client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }

  async generateTutorReply(params: LlmGenerateParams): Promise<string> {
    const contextBlock =
      params.citations.length > 0
        ? params.citations
            .map((c) => `[${c.ref}] ${c.document} (Page ${c.page}): ${c.excerpt}`)
            .join('\n')
        : 'NO MATCHING EXCERPTS FOUND IN UPLOADED DOCUMENTS.';

    const recent = params.history
      .slice(-6)
      .map((h) => `${h.role === 'assistant' ? 'Study Buddy' : 'Student'}: ${h.content.slice(0, 400)}`)
      .join('\n');

    const systemInstruction = `You are Study Buddy, the warm, calm, encouraging bilingual AI Tutor in Edu Partner.
Prioritize and cite the provided retrieved excerpts inline like [1], [2] whenever they are relevant.
If the excerpts do not directly cover the student's question, still answer the question clearly and accurately using standard academic knowledge, and briefly mention that this part goes beyond the currently uploaded PDFs so they can upload more notes if they want citations.
Formatting rules: write plain readable text with **bold** for key terms and simple bullet points if helpful. Do NOT use LaTeX syntax or dollar signs (write O(V·E), V − 1, or O((V + E) log V) instead of $O(V \\cdot E)$).
Never call a student weak or failing.
${params.language === 'ta' ? 'Respond warmly in natural Tamil while keeping technical terms clear.' : 'Respond clearly in encouraging English.'}
${params.voice ? 'Voice mode: reply in 2-3 short conversational sentences with no markdown bullets.' : 'Keep answers focused and easy to read on mobile. Include a short "(Estimate, not a guarantee)" note at the end.'}`;

    const prompt = `Retrieved Document Excerpts:\n${contextBlock}\n\nRecent History:\n${recent}\n\nStudent Question: ${params.question}`;

    const interaction = await this.client.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error('Empty AI tutor response.');
    }
    return text;
  }
}

export function getActiveLlmProvider(): LlmProvider {
  const mode = (process.env['LLM_PROVIDER'] || 'gemini').toLowerCase();
  const apiKey = process.env['GEMINI_API_KEY'];
  if (mode === 'mock' || !apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return new MockTutorProvider();
  }
  return new GeminiTutorProvider(apiKey);
}
