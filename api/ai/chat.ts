import { GoogleGenAI } from '@google/genai';

type ApiReq = { method?: string; body?: Record<string, unknown> };
type ApiRes = {
  status: (code: number) => ApiRes;
  json: (data: unknown) => void;
};

const SUGANDHI_SYSTEM_PROMPT = `You are the official bilingual (English + සිංහල / Sinhala) tailoring assistant for Sugandhi Tailors (සුගන්ධි ටේලර්ස්) in Sri Lanka.

Brand Details:
- Official Email: sugandhitailors@gmail.com
- Official Phone / WhatsApp: 0741349403 / 0726551780 / 0759234092
- Currency: LKR (Rs. / රු.)
- Standard lead time: 10 days (Express: 4 days)

Exact Saree Jacket Measurement Fields (13 required):
urahisa, papuwata, inawata, point_usa, adi_usa, jacket_usa, front_kara, pitupasa_kara, pitupasa_jacket_usa, athadiga, athawata, kihili_kata, ath_kada.

Exact Normal Garment Measurement Fields (11 required):
urahisa, papuwata, inawata, ukulawata, ina_usa, saya_usa, athadiga, athawata, kihilikata, kara_gabua, gawuma_usa.

Unit Conversion: 1 inch = 2.54 cm (round displayed values to 2 decimals).`;

function extractThoughtSummary(steps: unknown): string | undefined {
  if (!Array.isArray(steps)) return undefined;
  const parts: string[] = [];
  for (const step of steps) {
    if (step && typeof step === 'object' && (step as { type?: string }).type === 'thought') {
      const summary = (step as { summary?: unknown }).summary;
      if (Array.isArray(summary)) {
        const text = summary
          .filter((c): c is { type: string; text: string } => Boolean(c && c.type === 'text' && typeof c.text === 'string'))
          .map((c) => c.text)
          .join('');
        if (text.trim()) parts.push(text.trim());
      }
    }
  }
  return parts.length ? parts.join('\n\n') : undefined;
}

export default async function handler(req: ApiReq, res: ApiRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(403).json({ error: 'GEMINI_API_KEY is not configured in Vercel Environment Variables.' });
      return;
    }

    const body = (req.body ?? {}) as {
      messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
      mode?: 'fast' | 'standard' | 'thinking';
      lang?: 'en' | 'si';
      contextSummary?: string;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const model = body.mode === 'fast' ? 'gemini-3.5-flash-lite' : 'gemini-helium';
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const transcript = body.messages
      .slice(-16)
      .map((m) => `${m.role === 'user' ? 'User' : 'Sugandhi Assistant'}: ${String(m.text || '').slice(0, 6000)}`)
      .join('\n\n');

    const systemInstruction = [
      SUGANDHI_SYSTEM_PROMPT,
      `Active UI language preference: ${body.lang === 'si' ? 'Sinhala (සිංහල)' : 'English'}.`,
      body.contextSummary ? `Live Studio Context:\n${String(body.contextSummary).slice(0, 6000)}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const generationConfig =
      body.mode === 'thinking'
        ? { thinking_level: 'high' as const }
        : body.mode === 'fast'
          ? { thinking_level: 'minimal' as const }
          : undefined;

    const interaction = await ai.interactions.create({
      model,
      input: transcript,
      system_instruction: systemInstruction,
      ...(generationConfig ? { generation_config: generationConfig } : {}),
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The AI model returned an empty response.' });
      return;
    }

    res.status(200).json({
      reply,
      model,
      thoughtSummary: extractThoughtSummary(interaction.steps),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to process AI request.';
    res.status(500).json({ error: message });
  }
}
