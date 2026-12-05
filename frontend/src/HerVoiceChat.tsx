import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, BookOpen, Bot, CalendarDays, CircleHelp, RotateCcw, Shield, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { ApiError, api } from "./api";

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: { id: string; title: string; kind: string; href: string }[];
};

const welcome: Message = {
  role: "assistant",
  content: "Hi, I’m HerVoice, your SafeCircle learning guide. Ask me about a lesson, a campaign, Coffee Talk, or how to find an approved support service. I can’t provide emergency, legal, or clinical help.",
};

const prompts = [
  { label: "Find a video lesson", icon: <BookOpen size={14} />, text: "Show me a video lesson in the learning centre." },
  { label: "Coffee Talk", icon: <CalendarDays size={14} />, text: "What is Coffee Talk, and how can I join?" },
  { label: "Healthy boundaries", icon: <CircleHelp size={14} />, text: "Can you show me learning about healthy boundaries?" },
  { label: "Find support", icon: <Shield size={14} />, text: "Help me find an approved support service." },
];

function pageContext(path: string) {
  if (path.startsWith("/learn/")) return "learning";
  if (path.startsWith("/stories/")) return "stories";
  if (path.startsWith("/scenarios/")) return "scenarios";
  if (path.startsWith("/campaigns")) return "campaigns";
  if (path.startsWith("/support")) return "support";
  if (path.startsWith("/events")) return "events";
  if (path.startsWith("/earlyshield")) return "earlyshield";
  if (path.startsWith("/dashboard")) return "dashboard";
  return "home";
}

export function HerVoiceChat() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    const next = [...messages, { role: "user" as const, content: clean }].slice(-9);
    setMessages(next);
    setDraft("");
    setBusy(true);
    try {
      const result = await api.herVoice({
        messages: next.slice(-8).map(({ role, content }) => ({ role, content })),
        page: pageContext(location.pathname),
      });
      const responseMessage: Message = { role: "assistant", content: result.answer, sources: result.sources };
      setMessages((previous) => [...previous, responseMessage].slice(-10));
    } catch (error) {
      const message = error instanceof ApiError && error.status === 503
        ? error.message
        : "HerVoice couldn’t reply just now. Please try again in a moment.";
      const errorMessage: Message = { role: "assistant", content: message };
      setMessages((previous) => [...previous, errorMessage].slice(-10));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  return <div className={`her-voice ${open ? "her-voice-open" : ""}`}>
    {open ? <section className="her-voice-panel" aria-label="HerVoice AI assistant">
      <header className="her-voice-header"><div className="her-voice-avatar"><Bot size={19} /></div><div><strong>HerVoice</strong><span>SafeCircle AI learning guide</span></div><button className="her-voice-icon-button" type="button" aria-label="Clear chat" title="Clear chat" onClick={() => setMessages([welcome])}><RotateCcw size={16} /></button><button className="her-voice-icon-button" type="button" aria-label="Close HerVoice" onClick={() => setOpen(false)}><X size={18} /></button></header>
      <div className="her-voice-privacy"><Shield size={15} /><p>Educational only. Avoid names and identifying details. Messages are sent to the AI provider and aren’t saved by SafeCircle.</p></div>
      <div className="her-voice-messages" ref={scrollRef} aria-live="polite">
        {messages.map((message, index) => <div className={`her-voice-message message-${message.role}`} key={`${index}-${message.role}`}><div className="message-bubble">{message.content}</div>{message.sources?.length ? <div className="her-voice-sources"><span>SafeCircle sources</span>{message.sources.map((source) => <Link key={source.id} to={source.href} onClick={() => setOpen(false)}>{source.title}<span>{source.kind}</span></Link>)}</div> : null}</div>)}
        {messages.length === 1 && <div className="her-voice-prompts">{prompts.map((prompt) => <button key={prompt.label} type="button" disabled={busy} onClick={() => void send(prompt.text)}>{prompt.icon}{prompt.label}</button>)}</div>}
        {busy && <div className="message-bubble message-typing" role="status">HerVoice is finding relevant SafeCircle content…</div>}
      </div>
      <div className="her-voice-language">Currently enabled: English and Amharic</div>
      <form className="her-voice-form" onSubmit={submit}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask a learning question…" maxLength={1000} aria-label="Message HerVoice" /><button type="submit" disabled={busy || !draft.trim()} aria-label="Send message"><ArrowUp size={18} /></button></form>
      <small className="her-voice-footnote">Not emergency, legal, or clinical support. <Link to="/support" onClick={() => setOpen(false)}>Browse verified services</Link></small>
    </section> : <button className="her-voice-launcher" type="button" onClick={() => setOpen(true)} aria-label="Open HerVoice AI assistant"><span className="her-voice-launcher-icon"><Bot size={20} /></span><span>Ask HerVoice</span></button>}
  </div>;
}
