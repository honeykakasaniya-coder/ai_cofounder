'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import MorningBriefingCard from '@/components/MorningBriefingCard';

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
  plan: string;
  aiMessagesUsed: number;
  aiMessagesLimit: number;
  onAiMessagesUsedChange?: (used: number) => void;
  externalPrompt?: string | null;
  onClearExternalPrompt?: () => void;
}

export default function FloatingCofounderDock({
  storeContext = {},
  plan,
  aiMessagesUsed,
  aiMessagesLimit,
  onAiMessagesUsedChange,
  externalPrompt = null,
  onClearExternalPrompt,
}: FloatingCofounderDockProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentAiMessagesUsed, setCurrentAiMessagesUsed] =
    useState(aiMessagesUsed);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        "Hey! I'm your AI Co-Founder. Click any diagnostic card to inspect leaks or ask me about margins, ad spend, stockouts, or returns.",
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isAiLimitReached =
    plan === 'starter' &&
    aiMessagesLimit >= 0 &&
    currentAiMessagesUsed >= aiMessagesLimit;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    setCurrentAiMessagesUsed(aiMessagesUsed);
  }, [aiMessagesUsed]);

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

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    if (isAiLimitReached) {
      setIsOpen(true);
      return;
    }

    setIsOpen(true);
    setInput('');
    const updatedHistory: ChatMessage[] = [
      ...messages,
      { role: 'user', content: trimmed },
    ];
    setMessages(updatedHistory);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      if (plan === 'starter') {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error('Please sign in again to continue chatting.');

        const nextAiMessagesUsed = currentAiMessagesUsed + 1;
        const { data: usage, error: usageError } = await supabase
          .from('user_subscriptions')
          .update({ ai_messages_used: nextAiMessagesUsed })
          .eq('user_id', user.id)
          .eq('ai_messages_used', currentAiMessagesUsed)
          .select('ai_messages_used')
          .maybeSingle();
        if (usageError) throw usageError;
        if (!usage) {
          throw new Error(
            'Your AI credit count changed in another session. Refresh the dashboard and try again.',
          );
        }
        setCurrentAiMessagesUsed(usage.ai_messages_used);
        onAiMessagesUsedChange?.(usage.ai_messages_used);
      }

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
        'Could not reach AI Co-Founder right now.';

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

  // Automatically open & send when user clicks "Ask AI to Fix" inside a diagnostic drawer
  useEffect(() => {
    if (externalPrompt) {
      setIsOpen(true);
      sendMessage(externalPrompt);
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
        sendMessage(transcript);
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
            <span className="text-xs font-semibold text-white">AI Co-Founder</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setVoiceMode(true);
              toggleListening();
            }}
            disabled={isAiLimitReached}
            title="Speak to AI Co-Founder"
            className={`flex h-8 w-8 items-center justify-center rounded-full text-xs transition ${
              isListening
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-indigo-600 text-white hover:bg-indigo-500'
            } disabled:cursor-not-allowed disabled:opacity-40`}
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
              <span className="text-xs font-semibold text-white">AI Co-Founder</span>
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
                  Voice + Text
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
            />
          </div>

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
              disabled={isAiLimitReached}
              placeholder={
                isAiLimitReached
                  ? 'Monthly AI chat credits used'
                  : isListening
                  ? 'Listening...'
                  : 'Ask about margins, ad leaks, stockouts...'
              }
              className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />

            {isAiLimitReached ? (
              <Link
                href="/#pricing"
                className="w-full rounded-xl bg-indigo-600 px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-indigo-500"
              >
                Upgrade for Unlimited AI Chat
              </Link>
            ) : (
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
              >
                Send
              </button>
            )}
          </form>
        </div>
      )}
    </div>
  );
}