import * as React from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Ban, Camera, MapPin, MessageCircle, Mic, Send, ShieldAlert } from "lucide-react";
import { VoiceInput } from "./VoiceInput";
import { useApp } from "@/lib/app-context";
import type { ChatMessageKind, ChatSourceType, ChatState } from "@/lib/domain";
import { listChat, reportChat, sendChatMessage, setChatBlock } from "@/lib/urgent-chat.functions";

const EMPTY_CHAT: ChatState = { readOnly: false, blockedByMe: false, blockedByOther: false, messages: [] };
const QUICK_REPLIES = [
  { te: "వస్తున్నాను", en: "Coming" },
  { te: "చేరుకున్నాను", en: "Reached" },
  { te: "లొకేషన్ పంపండి", en: "Send location" },
  { te: "డ్యూటీ పూర్తి", en: "Shift done" },
] as const;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(new Error("Could not read media."));
    reader.readAsDataURL(blob);
  });
}

export function ChatPanel({ sourceType, sourceId }: { sourceType: ChatSourceType; sourceId: string }) {
  const { lang, deviceKey, member, demoMode } = useApp();
  const listFn = useServerFn(listChat);
  const sendFn = useServerFn(sendChatMessage);
  const blockFn = useServerFn(setChatBlock);
  const reportFn = useServerFn(reportChat);
  const [open, setOpen] = React.useState(false);
  const [chat, setChat] = React.useState<ChatState>(EMPTY_CHAT);
  const [text, setText] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [recording, setRecording] = React.useState(false);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async (quiet = false) => {
    if (!open || demoMode || !deviceKey) return;
    if (!quiet) setLoading(true);
    try {
      const result = await listFn({ data: { deviceKey, sourceType, sourceId } });
      setChat(result);
    } catch (error) {
      if (!quiet) toast.error(error instanceof Error ? error.message : "Could not open chat.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [demoMode, deviceKey, listFn, open, sourceId, sourceType]);

  React.useEffect(() => {
    if (!open) return;
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [load, open]);

  React.useEffect(() => () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const send = async (kind: ChatMessageKind, body = "", media?: { base64: string; mimeType: string }) => {
    if (demoMode) {
      toast.info(lang === "te" ? "డెమోలో చాట్ సందేశాలు పంపబడవు" : "Demo chat does not send messages");
      return;
    }
    setSending(true);
    try {
      await sendFn({ data: { deviceKey, sourceType, sourceId, kind, body, media } });
      if (kind === "text") setText("");
      await load(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Message not sent.");
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    if (chat.readOnly || recording || sending) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm", "audio/ogg", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type)) ?? "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setRecording(false);
        if (blob.size > 5 * 1024 * 1024) {
          toast.error(lang === "te" ? "వాయిస్ నోట్ 5 MB కంటే చిన్నదిగా ఉండాలి" : "Voice note must be under 5 MB");
          return;
        }
        void blobToBase64(blob).then((base64) => send("voice", "", { base64, mimeType })).catch(() => toast.error("Voice note failed."));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      toast.error(lang === "te" ? "వాయిస్ రికార్డ్ చేయడానికి మైక్ అనుమతి ఇవ్వండి" : "Allow microphone access to record a voice note.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const shareLocation = () => {
    if (!navigator.geolocation) {
      toast.error(lang === "te" ? "ఈ ఫోన్‌లో లొకేషన్ అందుబాటులో లేదు" : "Location is not supported here.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        void send("location", `https://www.google.com/maps?q=${lat},${lng}`);
      },
      () => toast.error(lang === "te" ? "లొకేషన్ అనుమతి ఇవ్వండి" : "Allow location access to share it."),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error(lang === "te" ? "ఫోటో 5 MB కంటే చిన్నదిగా ఉండాలి" : "Photo must be under 5 MB");
      return;
    }
    try {
      const base64 = await blobToBase64(file);
      await send("photo", "", { base64, mimeType: file.type });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const toggleBlock = async () => {
    const block = !chat.blockedByMe;
    if (block && !window.confirm(lang === "te" ? "ఈ వ్యక్తిని బ్లాక్ చేయాలా? చాట్ రీడ్-ఓన్లీ అవుతుంది." : "Block this person? Chat becomes read-only.")) return;
    try {
      const result = await blockFn({ data: { deviceKey, sourceType, sourceId, block } });
      setChat(result);
      toast.success(block ? (lang === "te" ? "బ్లాక్ చేయబడింది" : "Blocked") : (lang === "te" ? "అన్‌బ్లాక్ చేయబడింది" : "Unblocked"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update block.");
    }
  };

  const report = async () => {
    if (!window.confirm(lang === "te" ? "ఈ చాట్‌ని అడ్మిన్‌కు రిపోర్ట్ చేయాలా?" : "Report this chat to admin?")) return;
    try {
      await reportFn({ data: { deviceKey, sourceType, sourceId, reason: "Safety or behaviour report" } });
      toast.success(lang === "te" ? "రిపోర్ట్ అడ్మిన్‌కు వెళ్ళింది" : "Report sent to admin");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send report.");
    }
  };

  if (demoMode) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-seeker-border bg-seeker-soft px-4 text-base font-extrabold text-seeker">
        <MessageCircle className="size-5" />{lang === "te" ? "💬 మ్యాచ్ చాట్ తెరవండి" : "💬 Open matched chat"}
      </button>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border-2 border-seeker-border bg-card p-3" aria-label={lang === "te" ? "మ్యాచ్ చాట్" : "Matched chat"}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-seeker">💬 {lang === "te" ? "ప్రైవేట్ మ్యాచ్ చాట్" : "Private matched chat"}</p>
        <button type="button" onClick={() => setOpen(false)} className="min-h-10 rounded-xl px-3 text-xs font-bold text-muted-foreground">{lang === "te" ? "మూసివేయి" : "Close"}</button>
      </div>
      {chat.readOnly && <p className="rounded-xl bg-muted p-3 text-center text-xs font-extrabold text-muted-foreground">{lang === "te" ? "ఉద్యోగం/షిఫ్ట్ మూసివేయబడింది లేదా బ్లాక్ ఉంది — చాట్ రీడ్-ఓన్లీ" : "Job/shift closed or blocked — chat is read-only"}</p>}
      <div className="max-h-80 space-y-2 overflow-y-auto rounded-xl bg-background p-2">
        {loading ? <p className="py-5 text-center text-sm font-bold text-muted-foreground">...</p> : chat.messages.length === 0 ? (
          <p className="py-5 text-center text-xs font-bold text-muted-foreground">{lang === "te" ? "మొదటి సందేశం పంపండి" : "Send the first message"}</p>
        ) : chat.messages.map((message) => {
          const mine = message.senderId === member?.id;
          return (
            <div key={message.id} className={`max-w-[88%] rounded-2xl p-3 text-sm font-medium ${mine ? "ml-auto bg-seeker text-seeker-foreground" : "bg-muted text-foreground"}`}>
              {message.kind === "photo" && message.mediaUrl && <img src={message.mediaUrl} alt={lang === "te" ? "చాట్ ఫోటో" : "Chat photo"} className="max-h-64 rounded-xl object-cover" />}
              {message.kind === "voice" && message.mediaUrl && <audio controls preload="none" src={message.mediaUrl} className="w-56 max-w-full" />}
              {message.kind === "location" && <a href={message.body} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 font-extrabold underline"><MapPin className="size-4" />{lang === "te" ? "లొకేషన్ తెరవండి" : "Open location"}</a>}
              {message.kind === "text" && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
              <p className={`mt-1 text-[10px] ${mine ? "text-seeker-foreground/80" : "text-muted-foreground"}`}>{new Date(message.createdAt).toLocaleTimeString(lang === "te" ? "te-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" })}</p>
            </div>
          );
        })}
      </div>
      {!chat.readOnly && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {QUICK_REPLIES.map((reply) => <button key={reply.en} type="button" disabled={sending} onClick={() => void send("text", lang === "te" ? `${reply.te} / ${reply.en}` : `${reply.en} / ${reply.te}`)} className="min-h-11 shrink-0 rounded-xl border border-seeker-border bg-seeker-soft px-3 text-xs font-extrabold text-seeker">{lang === "te" ? reply.te : reply.en}</button>)}
          </div>
          <VoiceInput value={text} onChange={setText} ariaLabel={lang === "te" ? "చాట్ సందేశం" : "Chat message"} placeholder={lang === "te" ? "సందేశం రాయండి..." : "Write a message..."} maxLength={2000} />
          <div className="grid grid-cols-4 gap-2">
            <button type="button" disabled={sending || !text.trim()} onClick={() => void send("text", text)} aria-label={lang === "te" ? "సందేశం పంపండి" : "Send message"} className="tap-target flex items-center justify-center rounded-xl bg-seeker text-seeker-foreground disabled:opacity-50"><Send className="size-5" /></button>
            <button type="button" disabled={sending} onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); void startRecording(); }} onPointerUp={(event) => { stopRecording(); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={stopRecording} onLostPointerCapture={stopRecording} aria-label={lang === "te" ? "వాయిస్ నోట్ కోసం నొక్కి పట్టుకోండి" : "Hold to record voice note"} className={`tap-target touch-none flex items-center justify-center rounded-xl border-2 ${recording ? "animate-mic-pulse border-destructive bg-destructive text-destructive-foreground" : "border-seeker-border bg-seeker-soft text-seeker"}`}><Mic className="size-5" /></button>
            <button type="button" disabled={sending} onClick={() => fileRef.current?.click()} aria-label={lang === "te" ? "ఫోటో పంపండి" : "Send photo"} className="tap-target flex items-center justify-center rounded-xl border-2 border-border bg-secondary text-secondary-foreground"><Camera className="size-5" /></button>
            <button type="button" disabled={sending} onClick={shareLocation} aria-label={lang === "te" ? "ప్రస్తుత లొకేషన్ పంపండి" : "Share live location"} className="tap-target flex items-center justify-center rounded-xl border-2 border-border bg-secondary text-secondary-foreground"><MapPin className="size-5" /></button>
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void handlePhoto(event.target.files?.[0])} />
          <p className="text-center text-[11px] font-bold text-muted-foreground">{lang === "te" ? "🎙️ వాయిస్ నోట్ కోసం మైక్ నొక్కి పట్టుకోండి" : "Hold the mic for a voice note"}</p>
        </>
      )}
      <div className="grid grid-cols-2 gap-2 border-t border-border pt-2">
        <button type="button" onClick={() => void toggleBlock()} disabled={chat.blockedByOther && !chat.blockedByMe} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border text-xs font-extrabold text-muted-foreground"><Ban className="size-4" />{chat.blockedByMe ? (lang === "te" ? "అన్‌బ్లాక్" : "Unblock") : (lang === "te" ? "బ్లాక్" : "Block")}</button>
        <button type="button" onClick={() => void report()} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-destructive text-xs font-extrabold text-destructive"><ShieldAlert className="size-4" />{lang === "te" ? "రిపోర్ట్" : "Report"}</button>
      </div>
    </section>
  );
}
