import { useApp } from "@/lib/app-context";

export function DemoBar() {
  const { isPreview, demoMode, setDemoMode, demoRole, setDemoRole, lang } = useApp();
  if (!isPreview) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-demo/30 bg-card/95 px-3 py-2 backdrop-blur">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-demo px-2 py-0.5 font-extrabold text-demo-foreground">
            PREVIEW DEMO
          </span>
          <span className="font-medium text-muted-foreground">
            {demoMode
              ? lang === "te"
                ? "నమూనా డేటా (లైవ్‌లో కనిపించదు)"
                : "Sample data only (hidden in production)"
              : lang === "te"
                ? "లైవ్ డేటాబేస్"
                : "Live database"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {demoMode && (
            <div className="flex overflow-hidden rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setDemoRole("seeker")}
                className={`px-2.5 py-1 font-bold ${
                  demoRole === "seeker"
                    ? "bg-seeker text-seeker-foreground"
                    : "bg-card text-foreground"
                }`}
              >
                👩‍⚕️ NU-RAJ
              </button>
              <button
                type="button"
                onClick={() => setDemoRole("employer")}
                className={`px-2.5 py-1 font-bold ${
                  demoRole === "employer"
                    ? "bg-employer text-employer-foreground"
                    : "bg-card text-foreground"
                }`}
              >
                🏥 EM-SAI
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setDemoMode(!demoMode)}
            className={`rounded-lg border px-3 py-1 font-extrabold transition-colors ${
              demoMode
                ? "border-demo bg-demo text-demo-foreground"
                : "border-border bg-secondary text-secondary-foreground"
            }`}
          >
            {demoMode ? "DEMO: ON" : "DEMO: OFF"}
          </button>
        </div>
      </div>
    </div>
  );
}
