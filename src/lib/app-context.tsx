import * as React from "react";
import { tr } from "@/lib/i18n";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getOrCreateDeviceKey,
  readStoredDemo,
  readStoredLang,
  saveStoredDemo,
  saveStoredLang,
  speakAloud,
  stopSpeaking,
  subscribeBrowserPush,
} from "./client-session";
import { LANGS, isPreviewHostname, type Lang, type MemberProfile, type MemberRole } from "./domain";
import { PAGE_AUDIO_HELP } from "./i18n";
import { getSessionMember, getVapidConfig, savePushSubscription } from "./bharosearch.functions";
import { DEMO_EMPLOYER, DEMO_SEEKER } from "./demo-data";
import { claimWhatsAppLink } from "./whatsapp-login.functions";
import { readOneTap, withoutOneTap } from "./one-tap";

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  deviceKey: string;
  member: MemberProfile | null;
  realMember: MemberProfile | null;
  loadingSession: boolean;
  setRealMember: (m: MemberProfile | null) => void;
  refreshMember: () => Promise<void>;
  isPreview: boolean;
  demoMode: boolean;
  setDemoMode: (on: boolean) => void;
  demoRole: MemberRole;
  setDemoRole: (role: MemberRole) => void;
  speaking: boolean;
  toggleSpeakPage: (pageKey: string) => void;
  vapidPublicKey: string | null;
  pushEnabled: boolean;
  enablePushAlerts: () => Promise<void>;
}

const AppContext = React.createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("te");

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang;
  }, [lang]);
  const [deviceKey, setDeviceKey] = React.useState("");
  const [realMember, setRealMember] = React.useState<MemberProfile | null>(null);
  const [loadingSession, setLoadingSession] = React.useState(true);
  const [isPreview, setIsPreview] = React.useState(false);
  const [demoMode, setDemoModeState] = React.useState(false);
  const [demoRole, setDemoRole] = React.useState<MemberRole>("seeker");
  const [speaking, setSpeaking] = React.useState(false);
  const [vapidPublicKey, setVapidPublicKey] = React.useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = React.useState(false);

  const getSessionFn = useServerFn(getSessionMember);
  const getVapidFn = useServerFn(getVapidConfig);
  const savePushFn = useServerFn(savePushSubscription);
  const claimLinkFn = useServerFn(claimWhatsAppLink);

  const refreshMember = React.useCallback(async () => {
    const key = getOrCreateDeviceKey();
    if (!key) return;
    // One-tap sign-in: a Bharose Health Jobs button in WhatsApp opens the app with ?wl=<secret>. Take it out of the
    // address at once (history, bookmarks, shared links), then exchange it once. Runs in the browser only, so a link
    // preview robot that never runs the page cannot use it up.
    const oneTap = readOneTap(window.location.search);
    if (oneTap) {
      window.history.replaceState(window.history.state, "", withoutOneTap(window.location.href));
      try {
        const res = await claimLinkFn({ data: { deviceKey: key, link: oneTap } });
        if (res.ok) {
          setRealMember(res.member);
          setLoadingSession(false);
          toast.success(tr(readStoredLang(), "✅ వాట్సాప్‌తో లాగిన్ అయ్యారు", "✅ Signed in with WhatsApp"));
          return;
        }
        if (res.reason === "used" || res.reason === "expired") {
          toast.info(
            tr(readStoredLang(), "ఈ లింక్ ఇప్పటికే వాడారు లేదా గడువు ముగిసింది. కొత్త లింక్ కోసం వాట్సాప్ బాట్‌కు hi పంపండి.",
              "This link was already used or has expired. Send hi to the WhatsApp bot for a new link."),
          );
        }
      } catch (err) {
        console.error("[Session] one-tap sign-in failed:", err);
      }
    }
    try {
      const found = await getSessionFn({ data: { deviceKey: key } });
      setRealMember(found);
    } catch (err) {
      console.error("[Session] failed to load member:", err);
    } finally {
      setLoadingSession(false);
    }
  }, [claimLinkFn, getSessionFn]);

  React.useEffect(() => {
    setLangState(readStoredLang());
    const previewHost = isPreviewHostname(window.location.hostname);
    setIsPreview(previewHost);
    if (previewHost) {
      setDemoModeState(readStoredDemo());
    }
    const key = getOrCreateDeviceKey();
    setDeviceKey(key);
    void refreshMember();
    void getVapidFn()
      .then((res) => setVapidPublicKey(res.publicKey))
      .catch(() => setVapidPublicKey(null));

    if ("Notification" in window && Notification.permission === "granted") {
      setPushEnabled(true);
    }
    return () => stopSpeaking();
  }, [getVapidFn, refreshMember]);

  const setLang = React.useCallback((next: Lang) => {
    setLangState(next);
    saveStoredLang(next);
    stopSpeaking();
    setSpeaking(false);
  }, []);

  const toggleLang = React.useCallback(() => {
    const order = LANGS.map((l) => l.code);
    setLang(order[(order.indexOf(lang) + 1) % order.length]!);
  }, [lang, setLang]);

  const setDemoMode = React.useCallback(
    (on: boolean) => {
      if (!isPreview) return;
      setDemoModeState(on);
      saveStoredDemo(on);
    },
    [isPreview],
  );

  const toggleSpeakPage = React.useCallback(
    (pageKey: string) => {
      if (speaking) {
        stopSpeaking();
        setSpeaking(false);
        return;
      }
      const script = PAGE_AUDIO_HELP[pageKey] ?? PAGE_AUDIO_HELP["home"]!;
      setSpeaking(true);
      const started = speakAloud(script.te, script.en, lang, () => setSpeaking(false));
      if (!started) {
        setSpeaking(false);
        toast.error(tr(lang, "ఈ ఫోన్‌లో వాయిస్ అందుబాటులో లేదు", "Audio read-aloud is not supported on this browser."));
      }
    },
    [lang, speaking],
  );

  const enablePushAlerts = React.useCallback(async () => {
    if (demoMode) {
      setPushEnabled(true);
      toast.success(tr(lang, "డెమో అలర్ట్ ఆన్ అయింది", "Demo alerts enabled"));
      return;
    }
    if (!vapidPublicKey) {
      toast.info(
        tr(lang, "పుష్ అలర్ట్‌లు త్వరలో సిద్ధమవుతాయి (VAPID కీస్ అవసరం)", "Push alerts need VAPID keys in Project Settings → Secrets."),
      );
      return;
    }
    if (!deviceKey || !realMember) {
      toast.error(tr(lang, "ముందుగా చేరండి", "Please join first."));
      return;
    }
    try {
      const sub = await subscribeBrowserPush(vapidPublicKey);
      await savePushFn({ data: { deviceKey, ...sub } });
      setPushEnabled(true);
      toast.success(tr(lang, "🔔 ఉచిత అలర్ట్‌లు ఆన్ అయ్యాయి!", "🔔 Free notifications turned on!"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not enable alerts";
      toast.error(msg);
    }
  }, [demoMode, deviceKey, lang, realMember, savePushFn, vapidPublicKey]);

  const activeDemoMember = demoRole === "employer" ? DEMO_EMPLOYER : DEMO_SEEKER;
  const member = demoMode && isPreview ? activeDemoMember : realMember;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        deviceKey,
        member,
        realMember,
        loadingSession,
        setRealMember,
        refreshMember,
        isPreview,
        demoMode: demoMode && isPreview,
        setDemoMode,
        demoRole,
        setDemoRole,
        speaking,
        toggleSpeakPage,
        vapidPublicKey,
        pushEnabled,
        enablePushAlerts,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
