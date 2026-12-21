'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  RotateCcw,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  ShoppingBag,
  ShieldCheck,
  ExternalLink,
  Gem,
  User as UserIcon
} from 'lucide-react';
import { apiFetch, formatINR, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';

interface RecommendedPiece {
  _id: string;
  name: string;
  slug: string;
  price: number;
  metalType: 'Gold' | 'Diamond' | 'Silver' | 'Platinum' | 'Rose Gold' | 'White Gold' | 'Mixed';
  purity: '24K' | '22K' | '18K' | '14K' | '925 Sterling' | '950 Platinum' | 'N/A';
  stock: number;
  image: string;
  sellerName: string;
  certificateAuthority?: string;
}

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  recommendations?: RecommendedPiece[];
}

const QUICK_PROMPTS = [
  '22K vs 18K Gold purity?',
  'Show bridal gold necklaces',
  'Diamond rings under ₹1L',
  'Insured delivery & returns'
];

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderFormattedLine(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-current">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-0.5" />;
        const isBullet = /^[-•*]\s+/.test(trimmed);
        if (isBullet) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#C6A15B] shrink-0" />
              <span>{renderFormattedLine(trimmed.replace(/^[-•*]\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={i}>{renderFormattedLine(trimmed)}</p>;
      })}
    </div>
  );
}

export function ConciergeWidget() {
  const { user, addToCart } = useAuth();

  const buildWelcomeMessage = useCallback(
    (): Msg => ({
      id: 'welcome',
      role: 'assistant',
      timestamp: formatTimeNow(),
      content: user
        ? `Welcome back, **${user.name.split(' ')[0]}**. I am your Orynza Private Jewellery Concierge — ask me to curate **22K hallmarked gold**, **GIA solitaire diamonds**, bridal styling, or assist with your order.`
        : 'Welcome to **Orynza**. I am your Private Jewellery Concierge — ask me about **22K gold purity**, **GIA diamond grading**, curated pieces within your budget, or **insured vault delivery**.'
    }),
    [user]
  );

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>(() => [buildWelcomeMessage()]);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Update welcome greeting if user signs in before chatting
  useEffect(() => {
    setMessages(prev => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [buildWelcomeMessage()];
      }
      return prev;
    });
  }, [buildWelcomeMessage]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = setTimeout(() => inputRef.current?.focus(), 180);
      return () => clearTimeout(timer);
    }
  }, [messages, open, loading]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: Msg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: formatTimeNow()
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{
        choices?: Array<{ message?: { content?: string } }>;
        recommendations?: RecommendedPiece[];
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: nextMessages.map(m => ({ role: m.role, content: m.content }))
        })
      });

      const reply =
        res?.choices?.[0]?.message?.content ||
        'Our specialists are delighted to assist with bespoke jewellery guidance and certified curation.';

      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply,
          timestamp: formatTimeNow(),
          recommendations: Array.isArray(res?.recommendations) ? res.recommendations : undefined
        }
      ]);
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          timestamp: formatTimeNow(),
          content:
            'Our private concierge is momentarily unavailable. You can explore our **certified collections** anytime or write to **concierge@orynza.com**.'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendText(input);
  };

  const handleReset = () => {
    setMessages([buildWelcomeMessage()]);
    setInput('');
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\*\*/g, ''));
      setCopiedId(id);
      setTimeout(() => setCopiedId(prev => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleQuickAddRecommendation = async (piece: RecommendedPiece) => {
    setAddingId(piece._id);
    try {
      await addToCart(
        {
          _id: piece._id,
          name: piece.name,
          slug: piece.slug,
          price: piece.price,
          images: piece.image ? [piece.image] : [],
          metalType: piece.metalType,
          purity: piece.purity,
          stock: piece.stock,
          seller: {
            _id: '',
            businessName: piece.sellerName,
            slug: '',
            verificationStatus: 'Approved'
          }
        },
        1
      );
    } finally {
      setAddingId(null);
    }
  };

  const showStarterPrompts = messages.length <= 1 && !loading;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Orynza Private Jewellery Concierge"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed bottom-18 sm:bottom-22 inset-x-3 sm:inset-x-auto sm:right-6 z-50 rounded-2xl oz-card border border-[#C6A15B]/55 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.45)] flex flex-col overflow-hidden transition-[width,height] duration-300 ${
              expanded
                ? 'sm:w-[min(520px,calc(100vw-2rem))] h-[min(680px,calc(100dvh-6.5rem))]'
                : 'sm:w-[min(400px,calc(100vw-2rem))] h-[min(540px,calc(100dvh-6.5rem))]'
            }`}
          >
            {/* Luxury Obsidian & Champagne Header */}
            <div className="relative bg-gradient-to-br from-[#171512] via-[#11100E] to-[#1D1913] text-[#FAF7F0] px-5 py-4 border-b border-[#C6A15B]/35 shrink-0">
              <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#C6A15B]/15 blur-2xl" />
              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-[#C6A15B]/25 to-[#C6A15B]/5 border border-[#C6A15B]/50 flex items-center justify-center shrink-0">
                    <Gem className="w-4.5 h-4.5 text-[#D4AF76]" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#11100E]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-serif text-lg tracking-wide leading-none text-[#FAF7F0] truncate">
                        Orynza Concierge
                      </p>
                      <span className="px-1.5 py-0.5 rounded bg-[#C6A15B]/20 border border-[#C6A15B]/40 text-[9px] uppercase tracking-[0.16em] text-[#D4AF76] font-semibold">
                        AI
                      </span>
                    </div>
                    <p className="text-[10.5px] tracking-[0.14em] uppercase text-[#E8D8B5]/65 mt-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                      Private Gemologist · Online
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleReset}
                    title="New conversation"
                    aria-label="Reset conversation"
                    className="p-2 rounded-lg text-[#E8D8B5]/70 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpanded(v => !v)}
                    title={expanded ? 'Compact view' : 'Expand view'}
                    aria-label={expanded ? 'Compact concierge view' : 'Expand concierge view'}
                    className="hidden sm:inline-flex p-2 rounded-lg text-[#E8D8B5]/70 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    title="Close (Esc)"
                    aria-label="Close concierge"
                    className="p-2 rounded-lg text-[#E8D8B5]/70 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Messages Canvas */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 oz-page">
              {messages.map(m => {
                const isUser = m.role === 'user';
                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22 }}
                    className={`flex items-end gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border text-[10px] font-semibold ${
                        isUser
                          ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border-[#C6A15B]/50'
                          : 'oz-card border-[#C6A15B]/45 text-[#C6A15B]'
                      }`}
                    >
                      {isUser ? (
                        user?.name ? (
                          user.name.charAt(0).toUpperCase()
                        ) : (
                          <UserIcon className="w-3.5 h-3.5" />
                        )
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                    </div>

                    {/* Bubble + Optional Recommendations */}
                    <div className={`max-w-[82%] flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`group relative px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                          isUser
                            ? 'rounded-2xl rounded-br-sm bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F0] dark:text-[#111111]'
                            : 'rounded-2xl rounded-bl-sm oz-card border oz-border oz-text'
                        }`}
                      >
                        <FormattedMessage content={m.content} />

                        <div
                          className={`mt-1.5 flex items-center gap-2 text-[9.5px] ${
                            isUser ? 'justify-end opacity-65' : 'justify-between oz-muted'
                          }`}
                        >
                          <span>{m.timestamp}</span>
                          {!isUser && m.id !== 'welcome' && (
                            <button
                              type="button"
                              onClick={() => handleCopy(m.id, m.content)}
                              className="inline-flex items-center gap-1 opacity-70 hover:opacity-100 hover:text-[#C6A15B] transition-opacity"
                              aria-label="Copy response"
                            >
                              {copiedId === m.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" /> Copy
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Inline Curated Jewellery Recommendations */}
                      {!isUser && m.recommendations && m.recommendations.length > 0 && (
                        <div className="w-full space-y-2 pt-0.5">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-[#C6A15B] font-semibold px-0.5">
                            Curated from Orynza Vault
                          </p>
                          {m.recommendations.map(piece => (
                            <div
                              key={piece._id}
                              className="oz-card border border-[#C6A15B]/35 hover:border-[#C6A15B] rounded-xl p-2.5 flex items-center gap-3 transition-colors shadow-xs"
                            >
                              <Link
                                href={`/products/${piece.slug || piece._id}`}
                                onClick={() => setOpen(false)}
                                className="w-14 h-14 rounded-lg overflow-hidden oz-card-alt border oz-border shrink-0"
                              >
                                <img
                                  src={getAssetUrl(piece.image)}
                                  alt={piece.name}
                                  className="w-full h-full object-cover"
                                  onError={e => {
                                    e.currentTarget.src = PLACEHOLDER_JEWEL;
                                  }}
                                />
                              </Link>
                              <div className="flex-1 min-w-0">
                                <Link
                                  href={`/products/${piece.slug || piece._id}`}
                                  onClick={() => setOpen(false)}
                                  className="text-xs font-serif font-semibold oz-text hover:text-[#C6A15B] line-clamp-1 flex items-center gap-1"
                                >
                                  <span className="truncate">{piece.name}</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-60" />
                                </Link>
                                <p className="text-[10px] oz-muted truncate">
                                  {piece.metalType}
                                  {piece.purity && piece.purity !== 'N/A' ? ` · ${piece.purity}` : ''} ·{' '}
                                  {piece.sellerName}
                                </p>
                                <div className="mt-1.5 flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#C6A15B]">
                                    {formatINR(piece.price)}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={addingId === piece._id || piece.stock <= 0}
                                    onClick={() => handleQuickAddRecommendation(piece)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] hover:opacity-90 text-[10px] uppercase tracking-[0.14em] font-semibold disabled:opacity-40 transition-opacity"
                                  >
                                    <ShoppingBag className="w-2.5 h-2.5" />
                                    {addingId === piece._id ? 'Adding...' : 'Add'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Suggested Quick Prompts */}
              {showStarterPrompts && (
                <div className="pt-1 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] oz-muted px-1">
                    Popular Inquiries
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map(prompt => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendText(prompt)}
                        className="px-3 py-1.5 rounded-full oz-card border border-[#C6A15B]/40 hover:border-[#C6A15B] hover:bg-[#C6A15B]/10 text-[11px] oz-text transition-colors text-left"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Animated Gemologist Typing Indicator */}
              {loading && (
                <div className="flex items-end gap-2.5">
                  <div className="w-7 h-7 rounded-full oz-card border border-[#C6A15B]/45 text-[#C6A15B] flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  </div>
                  <div className="rounded-2xl rounded-bl-sm oz-card border oz-border px-4 py-3 flex items-center gap-2">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C6A15B] animate-bounce [animation-delay:-0.25s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C6A15B] animate-bounce [animation-delay:-0.12s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C6A15B] animate-bounce" />
                    </span>
                    <span className="text-[11px] oz-muted italic">Consulting our gemologist...</span>
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Composer Bar */}
            <div className="p-3 oz-card border-t oz-border shrink-0 space-y-2">
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Ask about 22K gold, solitaires, bridal styling..."
                  className="flex-1 text-base sm:text-xs px-3.5 py-2.5 rounded-xl oz-input border focus:border-[#C6A15B] min-w-0"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="h-9.5 w-9.5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] hover:opacity-90 disabled:opacity-40 flex items-center justify-center shrink-0 transition-opacity"
                  aria-label="Send message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
              <div className="flex items-center justify-between px-1 text-[10px] oz-muted">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#C6A15B]" />
                  BIS Hallmarked &amp; GIA Advice
                </span>
                <div className="flex items-center gap-3">
                  <Link
                    href="/contact"
                    onClick={() => setOpen(false)}
                    className="hover:text-[#C6A15B] transition-colors"
                  >
                    Support Ticket
                  </Link>
                  <Link
                    href="/cart"
                    onClick={() => setOpen(false)}
                    className="hover:text-[#C6A15B] transition-colors"
                  >
                    Bag →
                  </Link>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Luxury Floating Launcher Pill */}
      <motion.button
        type="button"
        whileHover={{ y: -2, scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => setOpen(v => !v)}
        aria-label={open ? 'Close Orynza Private Concierge' : 'Open Orynza Private Concierge'}
        className="fixed bottom-4 right-3 sm:bottom-5 sm:right-6 z-50 h-11 sm:h-12 px-3.5 sm:px-5 rounded-full bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border border-[#C6A15B]/70 shadow-[0_12px_32px_rgba(0,0,0,0.35)] hover:shadow-[0_16px_38px_rgba(198,161,91,0.35)] transition-shadow flex items-center gap-2.5"
      >
        <span className="relative flex items-center justify-center">
          {open ? <X className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          {!open && (
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#111111] dark:ring-[#C6A15B]" />
          )}
        </span>
        <span className="hidden sm:inline text-[11px] uppercase tracking-[0.2em] font-semibold">
          {open ? 'Close' : 'AI Concierge'}
        </span>
      </motion.button>
    </>
  );
}
