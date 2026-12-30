'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import MorningBriefingCard from '@/components/MorningBriefingCard';
import BrandLogo from '@/components/BrandLogo';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  stop: () => void;
  start: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

interface FloatingCofounderDockProps {
  storeContext?: Record<string, unknown>;
  aiMessagesUsed: number;
  aiMessagesLimit: number;
  bonusCredits: number;
  onConsumeCredits: (cost: number, actionName: string) => Promise<boolean>;
  externalPrompt?: string | null;
  onClearExternalPrompt?: () => void;
}

type ListingSeoResult = {
  title: string;
  bullets: string[];
  keywords: string;
};

export default function FloatingCofounderDock({
  storeContext = {},
  aiMessagesUsed,
  aiMessagesLimit,
  bonusCredits,
  onConsumeCredits,
  externalPrompt = null,
  onClearExternalPrompt,
}: FloatingCofounderDockProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [quickTool, setQuickTool] = useState<'reply' | 'seo' | null>(null);
  const [toolInput, setToolInput] = useState('');
  const [toolLoading, setToolLoading] = useState(false);
  const [toolError, setToolError] = useState<string | null>(null);
  const [toolResult, setToolResult] = useState<string | ListingSeoResult | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        "Hey! I'm your Margin.os assistant. Click any diagnostic card to inspect leaks or ask me about margins, ad spend, stockouts, or returns.",
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // Stop speech when switching to Text Only
  useEffect(() => {
    if (!voiceMode && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [voiceMode]);

  const speakReply = (text: string) => {
    if (!voiceMode || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#`]/g, ''));
    utterance.rate = 1.03;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (
    textToSend: string,
    creditCost = voiceMode ? 2 : 1,
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setIsOpen(true);
    setLoading(true);

    try {
      if (!(await onConsumeCredits(creditCost, 'Margin.os assistant chat'))) {
        return;
      }

      setInput('');
      const updatedHistory: ChatMessage[] = [
        ...messages,
        { role: 'user', content: trimmed },
      ];
      setMessages(updatedHistory);

      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      const res = await fetch('/api/cofounder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({
          mode: 'chat',
          store: storeContext,
          messages: updatedHistory.slice(-10),
        }),
      });

      const data = await res.json();
      const replyText =
        data.reply ||
        data.message ||
        data.error ||
        'Could not reach Margin.os right now.';

      setMessages((prev) => [...prev, { role: 'assistant', content: replyText }]);
      speakReply(replyText);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Connection error: ${
            err instanceof Error ? err.message : 'Please try again.'
          }`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const runQuickTool = async () => {
    if (!quickTool || !toolInput.trim() || toolLoading) return;
    const mode = quickTool === 'reply' ? 'review-reply' : 'listing-seo';
    const actionName =
      quickTool === 'reply'
        ? 'AI Review & Customer Reply Drafter'
        : 'AI Listing & SEO Optimizer';
    const cost = quickTool === 'reply' ? 1 : 2;
    setToolLoading(true);
    setToolError(null);
    setToolResult(null);
    setCopied(false);

    try {
      if (!(await onConsumeCredits(cost, actionName))) return;
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      const response = await fetch('/api/cofounder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({
          mode,
          store: storeContext,
          productDetails: toolInput.trim(),
        }),
      });
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid AI response.');
      }
      if (!response.ok) {
        throw new Error(
          'error' in data && typeof data.error === 'string'
            ? data.error
            : 'Could not generate content.',
        );
      }
      if (quickTool === 'reply') {
        if (!('result' in data) || typeof data.result !== 'string') {
          throw new Error('The reply draft was empty.');
        }
        setToolResult(data.result);
        return;
      }

      const result = 'result' in data ? data.result : null;
      if (
        !result ||
        typeof result !== 'object' ||
        !('title' in result) ||
        typeof result.title !== 'string' ||
        !('bullets' in result) ||
        !Array.isArray(result.bullets) ||
        !result.bullets.every((bullet) => typeof bullet === 'string') ||
        result.bullets.length !== 5 ||
        !('keywords' in result) ||
        typeof result.keywords !== 'string'
      ) {
        throw new Error('The SEO listing output was incomplete.');
      }
      setToolResult({
        title: result.title,
        bullets: result.bullets,
        keywords: result.keywords,
      });
    } catch (error) {
      setToolError(
        error instanceof Error ? error.message : 'Could not generate content.',
      );
    } finally {
      setToolLoading(false);
    }
  };

  const copyToolResult = async () => {
    if (!toolResult) return;
    const text =
      typeof toolResult === 'string'
        ? toolResult
        : `SEO Title: ${toolResult.title}\n\nBullet Points:\n${toolResult.bullets
            .map((bullet) => `- ${bullet}`)
            .join('\n')}\n\nBackend Keywords: ${toolResult.keywords}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch (error) {
      setToolError(
        error instanceof Error ? error.message : 'Could not copy the generated content.',
      );
    }
  };

  // Automatically open & send when user clicks "Ask AI to Fix" inside a diagnostic drawer
  useEffect(() => {
    if (externalPrompt) {
      setIsOpen(true);
      sendMessage(externalPrompt, 1);
      if (onClearExternalPrompt) onClearExternalPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  const toggleListening = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Voice recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setIsOpen(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        sendMessage(transcript, 2);
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'audio-capture') {
        alert('No microphone detected. Please plug in a mic or enable your input device in Windows Sound Settings.');
      } else if (event.error === 'not-allowed') {
        alert('Microphone access was blocked. Click the lock icon in your browser address bar and allow Microphone.');
      }
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {/* Collapsed Floating Pill */}
      {!isOpen && (
        <div className="flex items-center gap-2 rounded-full border border-zinc-700/80 bg-[#121215]/95 p-1.5 pl-4 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo-500" />
            </span>
            <BrandLogo className="text-xs" iconClassName="h-6 w-6 rounded-lg" />
          </button>

          <button
            type="button"
            onClick={() => {
              setVoiceMode(true);
              toggleListening();
            }}
            title="Speak to Margin.os (2 credits)"
            className={`flex h-8 w-8 items-center justify-center rounded-full text-xs transition ${
              isListening
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-indigo-600 text-white hover:bg-indigo-500'
            }`}
          >
            🎙️
          </button>
        </div>
      )}

      {/* Expanded Premium Glassmorphic Chat & Voice Drawer */}
      {isOpen && (
        <div className="flex h-[540px] max-h-[82vh] w-[400px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#0D0D10]/95 shadow-2xl backdrop-blur-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <BrandLogo className="text-xs" iconClassName="h-6 w-6 rounded-lg" />
              <span className="text-[10px] text-zinc-500">
                {aiMessagesLimit < 0
                  ? 'Unlimited'
                  : `${Math.max(0, aiMessagesLimit - aiMessagesUsed)} daily`}{' '}
                · {bonusCredits} bonus
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Text Only / Voice + Text Toggle */}
              <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setVoiceMode(false)}
                  className={`rounded-md px-2 py-0.5 font-medium transition ${
                    !voiceMode
                      ? 'bg-zinc-700 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Text Only
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceMode(true)}
                  className={`rounded-md px-2 py-0.5 font-medium transition ${
                    voiceMode
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>Voice + Text</span>
                  <span className="ml-1 rounded-full bg-white/10 px-1 text-[9px]">
                    2 credits
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                —
              </button>
            </div>
          </div>

          <div className="px-4 pt-3">
            <MorningBriefingCard
              storeId={String(storeContext.id || 'arkavio')}
              storeName={String(storeContext.name || 'arkavio')}
              onConsumeCredits={onConsumeCredits}
            />
          </div>

          <div className="flex gap-2 px-4 pb-2">
            <button
              type="button"
              onClick={() => {
                setQuickTool('reply');
                setToolResult(null);
                setToolError(null);
              }}
              className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-zinc-900"
            >
              Review Reply <span className="text-zinc-500">(1 credit)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickTool('seo');
                setToolResult(null);
                setToolError(null);
              }}
              className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-zinc-900"
            >
              Listing SEO <span className="text-zinc-500">(2 credits)</span>
            </button>
          </div>

          {quickTool && (
            <section className="mx-4 mb-2 space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">
                  {quickTool === 'reply'
                    ? 'AI Review & Customer Reply Drafter'
                    : 'AI Listing & SEO Optimizer'}
                </h3>
                <button
                  type="button"
                  onClick={() => setQuickTool(null)}
                  className="text-xs text-zinc-500 hover:text-white"
                >
                  Close
                </button>
              </div>
              <textarea
                value={toolInput}
                onChange={(event) => setToolInput(event.target.value)}
                placeholder={
                  quickTool === 'reply'
                    ? 'Paste the customer review and relevant product details...'
                    : 'Describe the product, audience, features, and search terms...'
                }
                rows={3}
                className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void runQuickTool()}
                disabled={toolLoading || !toolInput.trim()}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {toolLoading
                  ? 'Generating...'
                  : `Generate (${quickTool === 'reply' ? '1 credit' : '2 credits'})`}
              </button>
              {toolError && (
                <p className="text-[11px] text-rose-300">{toolError}</p>
              )}
              {toolResult && (
                <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
                  {typeof toolResult === 'string' ? (
                    <p className="whitespace-pre-wrap">{toolResult}</p>
                  ) : (
                    <>
                      <p>
                        <strong className="text-white">SEO Title:</strong>{' '}
                        {toolResult.title}
                      </p>
                      <div>
                        <strong className="text-white">5 Bullet Points:</strong>
                        <ol className="mt-1 list-decimal space-y-1 pl-4">
                          {toolResult.bullets.map((bullet, index) => (
                            <li key={index}>{bullet}</li>
                          ))}
                        </ol>
                      </div>
                      <p>
                        <strong className="text-white">Backend Keywords:</strong>{' '}
                        {toolResult.keywords}
                      </p>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void copyToolResult()}
                    className="rounded-md border border-zinc-700 px-2.5 py-1 text-[10px] text-zinc-300 hover:bg-zinc-900"
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-zinc-800 bg-zinc-900/90 text-zinc-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
  <div className="flex justify-start">
    <div className="inline-flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-xs text-zinc-400">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-400" />
      <span>Thinking...</span>
    </div>
  </div>
)}
            <div ref={bottomRef} />
          </div>

          {/* Input & Mic Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex flex-wrap items-center gap-2 border-t border-zinc-800 bg-[#111114] p-3"
          >
            {voiceMode && (
              <button
                type="button"
                onClick={toggleListening}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs transition ${
                  isListening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'border border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-indigo-500'
                }`}
                title={isListening ? 'Stop listening' : 'Speak'}
              >
                🎙️
              </button>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening
                  ? 'Listening...'
                  : 'Ask about margins, ad leaks, stockouts...'
              }
              className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
            >
              Send{' '}
              <span className="text-[10px] text-indigo-200">
                {voiceMode ? '2 credits' : '1 credit'}
              </span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}