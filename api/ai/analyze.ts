import { GoogleGenAI } from '@google/genai';

type ApiReq = { method?: string; body?: Record<string, unknown> };
type ApiRes = {
  status: (code: number) => ApiRes;
  json: (data: unknown) => void;
};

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
      imageBase64?: string;
      mimeType?: string;
      prompt?: string;
      lang?: 'en' | 'si';
    };

    if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
      res.status(400).json({ error: 'Please upload a garment or fabric photo first.' });
      return;
    }

    const cleanedBase64 = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;

    const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const safeMime = body.mimeType && allowedMime.includes(body.mimeType) ? body.mimeType : 'image/jpeg';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const userPrompt =
      (body.prompt || '').trim() ||
      (body.lang === 'si'
        ? 'මෙම ඇඳුම හෝ රෙදි ඡායාරූපය විශ්ලේෂණය කරන්න: ගැලපෙන ඇඳුම් වර්ගය, කර මෝස්තරය, අත් මෝස්තරය, ලයිනිං නිර්දේශ, අවශ්‍ය රෙදි මීටර් ප්‍රමාණය සහ මැහුම් උපදෙස් ලබා දෙන්න.'
        : 'Analyze this garment or fabric reference photo for a master tailor: identify the garment style, neckline and sleeve construction, embroidery/trim details, lining recommendation, estimated fabric yardage (meters), and practical tailoring notes.');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        { type: 'image', mime_type: safeMime, data: cleanedBase64 },
        { type: 'text', text: userPrompt },
      ],
      system_instruction: 'You are the official bilingual (English + සිංහල) tailoring advisor for Sugandhi Tailors in Sri Lanka.',
      store: false,
    });

    const analysis = interaction.output_text?.trim();
    if (!analysis) {
      res.status(502).json({ error: 'No analysis text returned for this image.' });
      return;
    }

    res.status(200).json({ analysis, model: 'gemini-helium' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Image analysis failed.';
    res.status(500).json({ error: message });
  }
}
