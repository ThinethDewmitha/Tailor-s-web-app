import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const SUGANDHI_SYSTEM_PROMPT = `You are the official bilingual (English + සිංහල / Sinhala) tailoring assistant for Sugandhi Tailors (සුගන්ධි ටේලර්ස්) in Sri Lanka.

Brand Details:
- Official Email: sugandhitailors@gmail.com
- Official Phone / WhatsApp: 0741349403 / 0726551780 / 0759234092
- Currency: LKR (Rs. / රු.)
- Standard lead time: 10 days (Express: 4 days)

Exact Saree Jacket Measurement Fields (13 required):
1. urahisa — උරහිස / Shoulder Width
2. papuwata — පපුවට / Bust / Chest
3. inawata — ඉණට / Waist
4. point_usa — පොයින්ට් උස / Apex / Bust Point Height
5. adi_usa — අඩි උස / Under-Bust / Band Length
6. jacket_usa — ජැකට් උස / Jacket Length (Front)
7. front_kara — ෆ්‍රන්ට් කර / Front Neck Depth
8. pitupasa_kara — පිටුපස කර / Back Neck Depth
9. pitupasa_jacket_usa — පිටුපස ජැකට් උස / Back Jacket Length
10. athadiga — අතදිග / Full Sleeve Length
11. athawata — අතවට / Sleeve Circumference / Bicep
12. kihili_kata — කිහිලි කට / Armhole
13. ath_kada — අත් කඩ / Sleeve Cuff / Hem Opening

Exact Normal Garment / Dress Measurement Fields (11 required):
1. urahisa — උරහිස / Shoulder Width
2. papuwata — පපුවට / Chest / Bust
3. inawata — ඉණට / Waist
4. ukulawata — උකුලට / Hip
5. ina_usa — ඉණ උස / Waist Length (Torso)
6. saya_usa — සාය උස / Skirt Length
7. athadiga — අතදිග / Sleeve Length
8. athawata — අතවට / Sleeve Opening / Bicep
9. kihilikata — කිහිලි කට / Armhole
10. kara_gabua — කර ගැඹුර / Neck Depth
11. gawuma_usa — ගවුම උස / Dress / Frock Length

Unit Conversion: 1 inch = 2.54 cm (always round displayed values to 2 decimals).
Respond warmly, clearly, and practically in the user's preferred language (English, Sinhala, or concise bilingual when helpful). When assisting admins, give crisp actionable operational insights grounded only in the context supplied.`;

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-helium',
]);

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

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('not configured')) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets and ensure a valid key is selected.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI quota reached. You can retry shortly or add a billing-enabled key in Settings > Secrets.',
    };
  }
  return { status: 500, message: raw || 'Unable to process AI request.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, brand: 'Sugandhi Tailors' });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const {
        messages,
        mode = 'standard',
        lang = 'en',
        contextSummary = '',
      } = (req.body ?? {}) as {
        messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
        mode?: 'fast' | 'standard' | 'thinking' | 'interactive';
        lang?: 'en' | 'si';
        contextSummary?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'At least one message is required.' });
        return;
      }

      const model = mode === 'fast' ? 'gemini-3.5-flash-lite' : 'gemini-helium';

      if (!ALLOWED_CHAT_MODELS.has(model)) {
        res.status(400).json({ error: 'Unsupported model requested.' });
        return;
      }

      const ai = createGeminiClient();

      const safeHistory = messages.slice(-16).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        text: String(m.text || '').slice(0, 6000),
      }));

      const conversationTranscript = safeHistory
        .map((m) => `${m.role === 'user' ? 'User' : 'Sugandhi Assistant'}: ${m.text}`)
        .join('\n\n');

      const systemInstruction = [
        SUGANDHI_SYSTEM_PROMPT,
        `Active UI language preference: ${lang === 'si' ? 'Sinhala (සිංහල)' : 'English'}.`,
        contextSummary ? `Live Studio Context:\n${String(contextSummary).slice(0, 6000)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const generationConfig =
        mode === 'thinking'
          ? { thinking_level: 'high' as const }
          : mode === 'fast'
            ? { thinking_level: 'minimal' as const }
            : undefined;

      const interaction = await ai.interactions.create({
        model,
        input: conversationTranscript,
        system_instruction: systemInstruction,
        ...(generationConfig ? { generation_config: generationConfig } : {}),
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The AI model returned an empty response.' });
        return;
      }

      res.json({
        reply,
        model,
        thoughtSummary: extractThoughtSummary(interaction.steps),
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      console.error('AI chat error:', error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/analyze', async (req: Request, res: Response) => {
    try {
      const {
        imageBase64,
        mimeType = 'image/jpeg',
        prompt = '',
        lang = 'en',
      } = (req.body ?? {}) as {
        imageBase64?: string;
        mimeType?: string;
        prompt?: string;
        lang?: 'en' | 'si';
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please upload a garment or fabric photo first.' });
        return;
      }

      const cleanedBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      const safeMime = allowedMime.includes(mimeType) ? mimeType : 'image/jpeg';

      const ai = createGeminiClient();
      const userPrompt =
        prompt.trim() ||
        (lang === 'si'
          ? 'මෙම ඇඳුම හෝ රෙදි ඡායාරූපය විශ්ලේෂණය කරන්න: ගැලපෙන ඇඳුම් වර්ගය, කර මෝස්තරය, අත් මෝස්තරය, ලයිනිං නිර්දේශ, අවශ්‍ය රෙදි මීටර් ප්‍රමාණය සහ මැහුම් උපදෙස් ලබා දෙන්න.'
          : 'Analyze this garment or fabric reference photo for a master tailor: identify the garment style, neckline and sleeve construction, embroidery/trim details, lining recommendation, estimated fabric yardage (meters), and practical tailoring notes.');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: cleanedBase64,
          },
          {
            type: 'text',
            text: userPrompt,
          },
        ],
        system_instruction: `${SUGANDHI_SYSTEM_PROMPT}\nRespond in ${lang === 'si' ? 'Sinhala (සිංහල) with English tailoring keys in parentheses where helpful' : 'clear, structured English with brief Sinhala tailoring terms in parentheses where helpful'}.`,
        store: false,
      });

      const analysis = interaction.output_text?.trim();
      if (!analysis) {
        res.status(502).json({ error: 'No analysis text returned for this image.' });
        return;
      }

      res.json({
        analysis,
        model: 'gemini-helium',
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      console.error('AI image analysis error:', error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sugandhi Tailors server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sugandhi Tailors server:', err);
  process.exit(1);
});
