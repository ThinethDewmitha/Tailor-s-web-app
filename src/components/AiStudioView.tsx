import React, { useRef, useState } from 'react';
import { Brain, Camera, Copy, Send, Sparkles, Upload, Zap } from 'lucide-react';
import type { AiChatMessage, Language } from '../lib/types';

type AiMode = 'fast' | 'standard' | 'thinking';

interface AiStudioViewProps {
  lang: Language;
  contextSummary: string;
  onApplyNotesToOrder?: (notes: string) => void;
}

export function AiStudioView({ lang, contextSummary, onApplyNotesToOrder }: AiStudioViewProps) {
  const [mode, setMode] = useState<AiMode>('standard');
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'si'
          ? 'ආයුබෝවන්! මම සුගන්ධි ටේලර්ස් AI මැහුම් උපදේශකයා. සාරි ජැකට් මිණුම් (ක්ෂේත්‍ර 13), ඇඳුම් මිණුම් (ක්ෂේත්‍ර 11), රෙදි මීටර් ගණන් හෝ ඇණවුම් තත්ත්වය ගැන අසන්න.'
          : 'Welcome to Sugandhi Tailors AI Stylist. Ask about our 13-field saree jacket measurements, 11-field dress sizing, fabric yardage estimates, LKR quoting advice, or upload a garment photo for detailed construction analysis.',
      model: 'gemini-helium',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Image analyzer state (uses gemini-4-neon server-side)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('image/jpeg');
  const [photoPrompt, setPhotoPrompt] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const sendChat = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || sending) return;

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setSending(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          mode,
          lang,
          contextSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to get AI response.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          model: data.model,
          thoughtSummary: data.thoughtSummary,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setSending(false);
    }
  };

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setAnalysisError('Please pick an image smaller than 8 MB.');
      return;
    }
    setAnalysisError(null);
    setAnalysisText(null);
    setPreviewMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const runPhotoAnalysis = async () => {
    if (!previewDataUrl || analyzing) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewDataUrl,
          mimeType: previewMime,
          prompt: photoPrompt,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Image analysis failed.');
      }
      setAnalysisText(data.analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Image analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const quickPrompts =
    lang === 'si'
      ? [
          'සාරි ජැකට් එකකට කපු ලයිනිං සමඟ රෙදි මීටර් කීයක් අවශ්‍යද?',
          'ඉණට (inawata) සහ අඩි උස (adi_usa) නිවැරදිව මැන ගන්නේ කෙසේද?',
          'මංගල ගවුම් ඇණවුමකට සුදුසු LKR මිල ගණන් උපදෙස් දෙන්න',
        ]
      : [
          'How much silk do I need for a full-sleeve Kandyan saree jacket?',
          'Explain how to measure point_usa and adi_usa accurately',
          'Suggest pricing & cutting checks for a bridal party of 4 frocks',
        ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Multi-Turn Bilingual Chat */}
      <section className="lg:col-span-7 bg-white border border-[#E6DDD4] rounded-xl overflow-hidden flex flex-col min-h-[560px]">
        <div className="px-5 py-4 border-b border-[#E6DDD4] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-[#1E1618]">
              {lang === 'si' ? 'AI මැහුම් උපදේශක' : 'AI Tailoring Assistant'}
            </h2>
            <p className="text-xs text-[#6B5E62]">
              {lang === 'si'
                ? 'සිංහල සහ English සංවාද · මිණුම් හා ඇණවුම් උපදෙස්'
                : 'Multi-turn bilingual advisor grounded in Sugandhi Tailors catalog & measurements'}
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#FAF6F0] border border-[#E6DDD4] rounded-lg">
            <button
              type="button"
              onClick={() => setMode('fast')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'fast' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Fast
            </button>
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'standard' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Standard
            </button>
            <button
              type="button"
              onClick={() => setMode('thinking')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'thinking' ? 'bg-[#4A1525] text-white' : 'text-[#6B5E62]'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Deep Think
            </button>
          </div>
        </div>

        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[440px]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#4A1525] text-white'
                    : 'bg-[#FAF6F0] border border-[#E6DDD4] text-[#1E1618]'
                }`}
              >
                {m.thoughtSummary && (
                  <details className="mb-2 text-xs text-[#6B5E62] border-b border-[#E6DDD4] pb-2">
                    <summary className="cursor-pointer font-medium text-[#4A1525]">
                      Reasoning notes
                    </summary>
                    <p className="mt-1 whitespace-pre-wrap">{m.thoughtSummary}</p>
                  </details>
                )}
                <div>{m.text}</div>
                {m.model && (
                  <div
                    className={`mt-1.5 text-[10px] font-mono ${
                      m.role === 'user' ? 'text-white/70' : 'text-[#6B5E62]'
                    }`}
                  >
                    {m.model}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-[#FAF6F0] border border-[#E6DDD4] rounded-xl px-4 py-3 text-xs text-[#6B5E62]">
                {mode === 'thinking'
                  ? lang === 'si'
                    ? 'ගැඹුරින් විශ්ලේෂණය කරමින් පවතී...'
                    : 'Thinking carefully through your tailoring query...'
                  : lang === 'si'
                    ? 'පිළිතුර සූදානම් කරමින්...'
                    : 'Drafting response...'}
              </div>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#E6DDD4] bg-[#FAF6F0]/60 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendChat(qp)}
                className="text-[11px] px-2.5 py-1 bg-white border border-[#E6DDD4] hover:border-[#C59B5F] rounded-md text-[#6B5E62] hover:text-[#1E1618] transition-colors text-left"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'si'
                  ? 'මිණුම්, රෙදි හෝ ඇණවුම් ගැන ප්‍රශ්නයක් අසන්න...'
                  : 'Ask about measurements, fabrics, pricing, or order status...'
              }
              className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525] focus:ring-1 focus:ring-[#4A1525]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              {lang === 'si' ? 'යවන්න' : 'Send'}
            </button>
          </form>
        </div>
      </section>

      {/* Design & Fabric Photo Analyzer (gemini-4-neon) */}
      <section className="lg:col-span-5 bg-white border border-[#E6DDD4] rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold text-[#1E1618]">
              {lang === 'si' ? 'මෝස්තර ඡායාරූප විශ්ලේෂකය' : 'Design Photo Analyzer'}
            </h2>
            <p className="text-xs text-[#6B5E62]">
              {lang === 'si'
                ? 'රෙදි හෝ ඇඳුම් ඡායාරූපයක් උඩුගත කර මැහුම් උපදෙස් ලබාගන්න'
                : 'Upload a reference dress, jacket, or fabric photo for cutting notes & yardage.'}
            </p>
          </div>
          <Camera className="w-5 h-5 text-[#C59B5F] shrink-0" />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFilePicked(e.target.files?.[0])}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full border border-dashed border-[#C59B5F] bg-[#FAF6F0]/70 hover:bg-[#FAF6F0] rounded-xl p-5 text-center transition-colors"
        >
          {previewDataUrl ? (
            <img
              src={previewDataUrl}
              alt="Uploaded tailoring reference"
              className="mx-auto max-h-56 rounded-lg object-contain"
            />
          ) : (
            <div className="space-y-2 py-6">
              <Upload className="w-6 h-6 text-[#4A1525] mx-auto" />
              <div className="text-sm font-medium text-[#1E1618]">
                {lang === 'si' ? 'ඡායාරූපයක් තෝරන්න' : 'Choose reference photo'}
              </div>
              <div className="text-xs text-[#6B5E62]">JPG, PNG, or WebP (max 8 MB)</div>
            </div>
          )}
        </button>

        <input
          type="text"
          value={photoPrompt}
          onChange={(e) => setPhotoPrompt(e.target.value)}
          placeholder={
            lang === 'si'
              ? 'විකල්ප: විශේෂ ප්‍රශ්නයක් (උදා: ලයිනිං නිර්දේශය)'
              : 'Optional question (e.g., matching sleeve border & lining)'
          }
          className="w-full px-3.5 py-2 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525]"
        />

        <button
          type="button"
          disabled={!previewDataUrl || analyzing}
          onClick={runPhotoAnalysis}
          className="w-full py-2.5 px-4 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
        >
          {analyzing
            ? lang === 'si'
              ? 'ඡායාරූපය විශ්ලේෂණය කරමින්...'
              : 'Analyzing photo...'
            : lang === 'si'
              ? 'ඡායාරූපය විශ්ලේෂණය කරන්න'
              : 'Analyze Reference Photo'}
        </button>

        {analysisError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {analysisError}
          </div>
        )}

        {analysisText && (
          <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E6DDD4] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-[#6B5E62]">gemini-helium</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(analysisText)}
                  className="inline-flex items-center gap-1 text-xs text-[#4A1525] hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
                {onApplyNotesToOrder && (
                  <button
                    type="button"
                    onClick={() => onApplyNotesToOrder(analysisText)}
                    className="px-2.5 py-1 text-xs font-medium text-white bg-[#4A1525] rounded-md"
                  >
                    {lang === 'si' ? 'ඇණවුමට යොදන්න' : 'Use in Order Notes'}
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#1E1618] whitespace-pre-wrap max-h-64 overflow-y-auto">
              {analysisText}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
