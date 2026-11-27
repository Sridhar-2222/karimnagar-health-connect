import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Lock, RefreshCw } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { AdminExtras } from "@/components/AdminExtras";
import { VoiceInput } from "@/components/VoiceInput";
import { useApp } from "@/lib/app-context";
import { getJobRole, getRoleLabel, type AdminDashboardData } from "@/lib/domain";
import { statusLabel } from "@/lib/i18n";
import { getAdminDashboard } from "@/lib/bharosearch.functions";
import { setWhatsAppProofOverride } from "@/lib/whatsapp-proof.functions";
import { WhatsAppProofBadge } from "@/components/WhatsAppProofBadge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — BharoSearch Health Jobs" },
      { name: "description", content: "PIN-protected administration dashboard for BharoSearch Health Jobs." },
      { property: "og:title", content: "Admin — BharoSearch Health Jobs" },
      { property: "og:description", content: "BharoSearch Health Jobs Karimnagar admin counts, jobs, and members." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { lang } = useApp();
  const adminFn = useServerFn(getAdminDashboard);
  const overrideFn = useServerFn(setWhatsAppProofOverride);
  const [savingProof, setSavingProof] = React.useState<string | null>(null);

  const [pin, setPin] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [notConfigured, setNotConfigured] = React.useState(false);
  const [dashboard, setDashboard] = React.useState<AdminDashboardData | null>(null);

  const loadAdmin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pin.trim()) {
      toast.error(lang === "te" ? "అడ్మిన్ PIN నమోదు చేయండి" : "Enter the admin PIN.");
      return;
    }
    setLoading(true);
    setNotConfigured(false);
    try {
      const res = await adminFn({ data: { pin: pin.trim() } });
      if (!res.configured) {
        setNotConfigured(true);
        return;
      }
      if (!res.authorized || !res.data) {
        toast.error(lang === "te" ? "తప్పు PIN" : "Incorrect admin PIN.");
        return;
      }
      setDashboard(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load admin dashboard.");
    } finally {
      setLoading(false);
    }
  };

  const overrideProof = async (memberId: string, approved: boolean) => {
    setSavingProof(memberId);
    try {
      await overrideFn({ data: { pin: pin.trim(), memberId, approved } });
      await loadAdmin();
      toast.success(lang === "te" ? "రుజువు అనుమతి మార్చబడింది" : "Proof approval updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update proof approval.");
    } finally { setSavingProof(null); }
  };

  return (
    <>
      <AppHeader pageKey="admin" />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            {lang === "te" ? "🔐 అడ్మిన్ డాష్‌బోర్డ్" : "🔐 Admin Dashboard"}
          </h1>
          {dashboard && (
            <button
              type="button"
              onClick={() => void loadAdmin()}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-border bg-card px-4 text-sm font-bold text-foreground"
            >
              <RefreshCw className="size-4" />
              <span>{lang === "te" ? "రిఫ్రెష్" : "Refresh"}</span>
            </button>
          )}
        </div>

        {!dashboard ? (
          <form onSubmit={loadAdmin} className="surface-card mx-auto max-w-md space-y-4 rounded-3xl p-6">
            <div className="flex items-center gap-2 text-primary">
              <Lock className="size-5" />
              <span className="text-base font-extrabold">
                {lang === "te" ? "అడ్మిన్ PIN నమోదు చేయండి" : "Enter Admin PIN"}
              </span>
            </div>
            <VoiceInput
              value={pin}
              onChange={setPin}
              placeholder={lang === "te" ? "అడ్మిన్ PIN" : "Admin PIN"}
              ariaLabel="Admin PIN"
              required
            />
            {notConfigured && (
              <p className="rounded-xl border border-employer-border bg-employer-soft p-3 text-sm font-bold text-foreground">
                ADMIN_PIN is not configured yet. Add <code className="font-mono">ADMIN_PIN</code> in Project Settings → Secrets to unlock /admin.
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="tap-target w-full rounded-2xl bg-primary px-6 text-lg font-extrabold text-primary-foreground disabled:opacity-60"
            >
              {loading ? "..." : lang === "te" ? "ఓపెన్ చేయండి" : "Unlock Admin"}
            </button>
          </form>
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [lang === "te" ? "మొత్తం సభ్యులు" : "Total Members", dashboard.counts.totalMembers],
                [lang === "te" ? "ఆసుపత్రులు" : "Employers", dashboard.counts.employers],
                [lang === "te" ? "ఉద్యోగార్థులు" : "Job Seekers", dashboard.counts.seekers],
                [lang === "te" ? "సిద్ధంగా ఉన్నవారు" : "Available Seekers", dashboard.counts.availableSeekers],
                [lang === "te" ? "ఓపెన్ ఉద్యోగాలు" : "Open Jobs", dashboard.counts.openJobs],
                [lang === "te" ? "నిండిన/మూసినవి" : "Filled / Closed", dashboard.counts.closedJobs],
                [lang === "te" ? "దరఖాస్తులు" : "Applications", dashboard.counts.applications],
                [lang === "te" ? "పుష్ అలర్ట్‌లు" : "Push Alerts", dashboard.counts.pushSubscribers],
              ].map(([label, value]) => (
                <div key={String(label)} className="surface-card rounded-2xl p-4">
                  <p className="text-xs font-bold text-muted-foreground">{label}</p>
                  <p className="mt-1 font-display text-3xl font-extrabold text-primary">{value}</p>
                </div>
              ))}
            </section>

            <section className="surface-card space-y-3 rounded-3xl p-5">
              <h2 className="text-lg font-extrabold text-foreground">
                {lang === "te" ? "అన్ని ఉద్యోగాలు" : "All Jobs"} ({dashboard.jobs.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Hospital / Clinic</th>
                      <th className="py-2 pr-3">Place</th>
                      <th className="py-2 pr-3">Salary</th>
                      <th className="py-2 pr-3">Apps</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-medium">
                    {dashboard.jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="py-2.5 pr-3 font-bold">
                          <span className="block text-xs text-muted-foreground">{j.jobCode}</span>
                          {getJobRole(j.roleId).icon} {j.customTitle || getRoleLabel(j.roleId, lang)}
                        </td>
                        <td className="py-2.5 pr-3">{j.employerName}</td>
                        <td className="py-2.5 pr-3">{j.place}</td>
                        <td className="py-2.5 pr-3">
                          ₹{j.salaryMin.toLocaleString("en-IN")}–₹{j.salaryMax.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 pr-3 font-bold">{j.applicantCount}</td>
                        <td className="py-2.5">{statusLabel(j.status, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="surface-card space-y-3 rounded-3xl p-5">
              <h2 className="text-lg font-extrabold text-foreground">
                {lang === "te" ? "అన్ని సభ్యులు" : "All Members"} ({dashboard.members.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Side</th>
                      <th className="py-2 pr-3">WhatsApp proof</th>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Phone</th>
                      <th className="py-2 pr-3">Place</th>
                      <th className="py-2">Available</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-medium">
                    {dashboard.members.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 pr-3 font-display font-extrabold text-primary">{m.memberCode}</td>
                        <td className="py-2.5 pr-3">{m.role === "employer" ? "🏥 Employer" : "👩‍⚕️ Seeker"}</td>
                        <td className="py-2.5 pr-3">{m.role === "seeker" && m.waCode ? <div className="space-y-2"><WhatsAppProofBadge member={m} lang={lang} /><p className="text-xs text-muted-foreground">{m.waProofStatus}{m.waProofOverride ? " · Admin approved" : ""}</p>{m.waProofStatus !== "verified" && <Button variant="outline" disabled={savingProof === m.id} onClick={() => void overrideProof(m.id, !m.waProofOverride)} className="min-h-12 whitespace-normal">{m.waProofOverride ? (lang === "te" ? "అనుమతి తీసివేయండి" : "Remove override") : (lang === "te" ? "అప్లై చేయడానికి అనుమతించండి" : "Allow Apply / Accept")}</Button>}</div> : "—"}</td>
                        <td className="py-2.5 pr-3 font-bold">{m.name}</td>
                        <td className="py-2.5 pr-3">{m.phone}</td>
                        <td className="py-2.5 pr-3">{m.place}</td>
                        <td className="py-2.5">{m.role === "seeker" ? (m.isAvailable ? "Yes" : "No") : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <AdminExtras pin={pin.trim()} />
          </>
        )}
      </main>
    </>
  );
}
