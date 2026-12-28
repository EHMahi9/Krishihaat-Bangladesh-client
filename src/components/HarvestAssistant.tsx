"use client";

import Markdown from "react-markdown";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { authClient, clearStoredToken, type AppUser } from "@/lib/auth-client";
import { useLanguage } from "./LanguageProvider";

interface Message {
  role: "user" | "bot";
  text: string;
  listings?: { _id: string; title: string; district: string; pricePerKg: number; availableKg: number }[];
}

function MarkdownText({ text }: { text: string }) {
  return (
    <div className="space-y-2 break-words [overflow-wrap:anywhere] [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li]:my-1 [&_pre]:whitespace-pre-wrap [&_strong]:font-bold [&_h3]:font-bold">
      <Markdown skipHtml allowedElements={["p", "ul", "ol", "li", "strong", "em", "br", "code", "pre", "blockquote", "h1", "h2", "h3", "h4"]} unwrapDisallowed>
        {text}
      </Markdown>
    </div>
  );
}

export function HarvestAssistant() {
  const { data: session } = authClient.useSession();
  return <Chat key={session?.user.id || "guest"} user={session?.user as AppUser | undefined} />;
}

function Chat({ user }: { user?: AppUser }) {
  const { lang } = useLanguage();
  const bn = lang === "bn";
  const conversation = useRef<Message[]>([]);
  const [preference, setPreference] = useState<{ site: string; reply: string }>();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const greeting = bn ? "আসসালামু আলাইকুম! মৌসুমি ফসল, দাম বা সংরক্ষণ নিয়ে প্রশ্ন করুন।"
    : "Assalamu Alaikum! Ask me about seasonal harvests, prices, or storage tips.";

  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages, loading, open]);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    const clean = prompt.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: clean }]);
    setPrompt("");
    setLoading(true);

    try {
      if (!user) {
        clearStoredToken();
        setMessages((prev) => [
          ...prev,
          { role: "bot", text: bn ? "চ্যাট করতে আগে লগইন করুন।" : "Please sign in to chat with KrishiHaat AI." },
        ]);
        return;
      }

      const role = user.role;
      if (role && role !== "user") {
        setMessages((prev) => [...prev, {
          role: "bot",
          text: bn ? "চ্যাট করতে ক্রেতা অ্যাকাউন্ট ব্যবহার করুন।" : role === "operator"
            ? "Buyer chat is for buyers. You can find your AI tools on the Add Batch page."
            : "Please sign in with a buyer account to use the harvest assistant.",
        }]);
        return;
      }

      const history = conversation.current;
      const language = preference?.site === lang ? preference.reply : lang;
      const res = await apiFetch<{ reply: string; language?: "en" | "bn"; listings: Message["listings"] }>("/api/ai/assist", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ message: clean, history, language }),
      });
      conversation.current = [...history.slice(-6), { role: "user", text: clean }, { role: "bot", text: res.reply }];
      if (res.language) setPreference({ site: lang, reply: res.language });
      setMessages((prev) => [...prev, { role: "bot", text: res.reply, listings: res.listings }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text:
            bn ? "এখন উত্তর দেওয়া যাচ্ছে না। আবার চেষ্টা করুন।" : err instanceof Error
              ? err.message
              : "AI assistant is busy right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="flex w-80 max-w-[calc(100vw-2.5rem)] max-h-[85dvh] flex-col overflow-hidden rounded-2xl border border-emerald-950/15 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:w-96">
          <div className="flex items-center justify-between bg-emerald-800 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span className="text-sm font-semibold">KrishiHaat AI</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close AI Assistant">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scroll} role="log" aria-label="Harvest assistant replies" className="max-h-72 space-y-2.5 overflow-y-auto bg-slate-50 p-3.5 text-sm dark:bg-slate-950">
            <p className="mr-8 rounded-xl border bg-white px-3.5 py-2.5 dark:bg-slate-900">{greeting}</p>
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl px-3.5 py-2.5 leading-relaxed ${
                  m.role === "user"
                    ? "ml-8 bg-emerald-700 text-white"
                    : "mr-8 border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                }`}
              >
                {m.role === "bot" ? <MarkdownText text={m.text} /> : <p className="break-words">{m.text}</p>}
                {m.listings?.map((item) => (
                  <Link key={item._id} href={"/batches/" + item._id} onClick={() => setOpen(false)}
                    className="mt-2 block rounded-lg border border-emerald-600/30 p-2 text-xs hover:bg-emerald-500/10">
                    <strong className="block">{item.title} →</strong>
                    {item.district} · ৳{item.pricePerKg}/{bn ? "কেজি" : "kg"} · {item.availableKg} {bn ? "কেজি বাকি" : "kg left"}
                  </Link>
                ))}
              </div>
            ))}
            {loading && (
              <div className="mr-8 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                {bn ? "ফসলের তথ্য দেখছি…" : "Checking current harvests…"}
              </div>
            )}
          </div>

          <form onSubmit={handleAsk} className="flex gap-2 border-t bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={2000} aria-label={bn ? "আপনার প্রশ্ন" : "Your question"}
              placeholder={bn ? "যেমন, আমের দাম কত?" : "e.g. How much are mangoes?"}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit" aria-label="Ask about harvests"
              disabled={loading}
              className="flex items-center justify-center rounded-lg bg-emerald-700 px-3 text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            Powered by Google Gemini
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105 hover:bg-emerald-800"
        >
          <Bot className="h-5 w-5" />
          <span>KrishiHaat AI</span>
        </button>
      )}
    </div>
  );
}
