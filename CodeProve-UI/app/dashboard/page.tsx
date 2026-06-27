"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppTopNav, AppFooter, Sym } from "@/components/app/AppChrome";
import { getDashboard, getStoredToken, type DashboardOut } from "@/lib/api";
import { getAppCopy, translateAttemptStatus, translateAxis } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";

const radarGrid = "160,40 264,100 264,220 160,280 56,220 56,100";
const radarVertices = [
  [160, 40],
  [264, 100],
  [264, 220],
  [160, 280],
  [56, 220],
  [56, 100],
] as const;
const radarLabels = [
  { name: "Understanding", x: 160, y: 30, anchor: "middle" },
  { name: "Hypothesis", x: 272, y: 100, anchor: "start" },
  { name: "Prompting", x: 272, y: 226, anchor: "start" },
  { name: "Verification", x: 160, y: 298, anchor: "middle" },
  { name: "Testing", x: 48, y: 226, anchor: "end" },
  { name: "Debugging", x: 48, y: 100, anchor: "end" },
] as const;

const TW = 460;
const TH = 150;
const TP = 12;

export default function DashboardPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const copy = getAppCopy(locale);
  const [dashboard, setDashboard] = useState<DashboardOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!getStoredToken()) {
        router.replace("/login");
        return;
      }

      setLoading(true);
      setError("");
      try {
        const data = await getDashboard();
        if (!cancelled) setDashboard(data);
      } catch (err) {
        const status = (err as Error & { status?: number }).status;
        if (status === 401) {
          router.replace("/login");
          return;
        }
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const axes = dashboard?.radar ?? radarLabels.map((item) => ({ name: item.name, value: 0 }));
  const trend = dashboard?.trend.length ? dashboard.trend : [0];
  const trendPoints = useMemo(() => buildTrendPoints(trend), [trend]);
  const trendLine = trendPoints.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const trendArea = `${trendLine} L${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${TH - TP} L${trendPoints[0].x.toFixed(1)} ${TH - TP} Z`;
  const radarValue = buildRadarPolygon(axes.map((item) => item.value));
  const trendDelta = trend.length >= 2 ? Math.round(trend[trend.length - 1] - trend[0]) : 0;

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface">
      <AppTopNav />

      <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-10 md:px-12">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
              <span className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-primary">
              {copy.dashboard.eyebrow}
            </span>
            <h1 className="mt-2 font-headline-xl text-[40px] leading-none tracking-tight sm:text-headline-xl">
              {copy.dashboard.title}
            </h1>
            <p className="mt-3 max-w-md text-on-surface-variant">
              {loading
                ? copy.dashboard.loadingProfile
                : `${copy.dashboard.trendChanged} ${trendDelta >= 0 ? "+" : ""}${trendDelta} ${copy.dashboard.points}.`}
            </p>
          </div>
        </header>

        {error && (
          <div className="mb-6 border border-error/30 bg-error/10 p-4 text-sm text-error">
            {error}
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <KpiCard label={copy.dashboard.completed} value={loading ? "..." : String(dashboard?.kpis.completed ?? 0)} delta={copy.dashboard.completedDelta} icon="task_alt" />
          <KpiCard label={copy.dashboard.streak} value={loading ? "..." : String(dashboard?.kpis.streak ?? 0)} delta={copy.dashboard.streakDelta} icon="local_fire_department" />
          <KpiCard label={copy.dashboard.avgScore} value={loading ? "..." : (dashboard?.kpis.avg_score ?? 0).toFixed(1)} delta={copy.common.outOf100} icon="neurology" />
        </div>

        <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section className="ice-card p-6 xl:col-span-7">
            <div className="mb-6 flex items-center justify-between border-b border-outline-variant/50 pb-4">
              <div>
                <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.dashboard.matrix}</h2>
                <p className="mt-1 font-label-mono text-label-mono text-on-surface-variant/70">
                  {copy.dashboard.matrixHint}
                </p>
              </div>
              <Sym name="radar" className="text-primary" />
            </div>
            <div className="flex items-center justify-center py-2">
              <svg viewBox="-44 -6 408 332" className="h-auto w-full max-w-[380px]">
                {[1, 0.66, 0.33].map((s) => (
                  <polygon
                    key={s}
                    points={radarGrid
                      .split(" ")
                      .map((pt) => {
                        const [x, y] = pt.split(",").map(Number);
                        return `${160 + (x - 160) * s},${160 + (y - 160) * s}`;
                      })
                      .join(" ")}
                    fill="none"
                    stroke="rgb(var(--outline-variant))"
                    strokeWidth="1"
                  />
                ))}
                {radarGrid.split(" ").map((pt, i) => {
                  const [x, y] = pt.split(",").map(Number);
                  return <line key={i} x1="160" y1="160" x2={x} y2={y} stroke="rgb(var(--outline-variant))" strokeWidth="1" />;
                })}
                <polygon points={radarValue} fill="rgb(var(--primary) / 0.18)" stroke="rgb(var(--primary))" strokeWidth="2" />
                {radarValue.split(" ").map((pt, i) => {
                  const [x, y] = pt.split(",").map(Number);
                  return <circle key={i} cx={x} cy={y} r="3.5" fill="rgb(var(--primary))" />;
                })}
                {radarLabels.map((l) => (
                  <text key={l.name} x={l.x} y={l.y} textAnchor={l.anchor} className="fill-on-surface-variant font-label-mono" fontSize="10">
                    {translateAxis(locale, l.name)}
                  </text>
                ))}
              </svg>
            </div>
          </section>

          <section className="ice-card flex flex-col p-6 xl:col-span-5">
            <div className="mb-4 flex items-center justify-between border-b border-outline-variant/50 pb-4">
              <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.dashboard.recentAttempts}</h2>
              <span className="font-label-mono text-label-mono text-on-surface-variant/60">{copy.common.database}</span>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant/40">
              {dashboard?.recent.length ? (
                dashboard.recent.map((a) => (
                  <div key={`${a.title}-${a.score}`} className="group flex items-center justify-between py-3.5">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-8 w-8 items-center justify-center ${a.ok ? "bg-primary/10 text-primary" : "bg-error/10 text-error"}`}>
                        <Sym name={a.ok ? "check" : "close"} className="text-[18px]" />
                      </span>
                      <div>
                        <div className="font-medium text-on-surface">{a.title}</div>
                        <div className="font-label-mono text-label-mono text-on-surface-variant/70">{a.meta}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-label-mono text-label-mono ${a.ok ? "text-primary" : "text-error"}`}>{translateAttemptStatus(locale, a.status)}</div>
                      <div className="font-label-mono text-label-mono text-on-surface-variant/60">{a.score ?? 0}/100</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-sm text-on-surface-variant">
                  {copy.common.noScoredAttempts}
                </div>
              )}
            </div>
            <Link
              href="/workspace"
              className="mt-auto flex items-center justify-center gap-2 border border-outline-variant/60 py-2.5 font-label-mono text-label-mono uppercase text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
            >
              {copy.common.startExercise} <Sym name="arrow_forward" className="text-[16px]" />
            </Link>
          </section>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <section className="ice-card p-6 xl:col-span-7">
            <div className="mb-6 flex items-center justify-between border-b border-outline-variant/50 pb-4">
              <div>
                <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.dashboard.fluencyTrend}</h2>
                <p className="mt-1 font-label-mono text-label-mono text-on-surface-variant/70">{copy.dashboard.trendHint}</p>
              </div>
              <span className="font-headline-lg-mobile text-headline-lg-mobile text-primary">
                {trendDelta >= 0 ? "+" : ""}{trendDelta}
              </span>
            </div>
            <svg viewBox={`0 0 ${TW} ${TH}`} className="h-auto w-full">
              <defs>
                <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(var(--primary))" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="rgb(var(--primary))" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((g) => (
                <line key={g} x1={TP} x2={TW - TP} y1={TP + g * (TH - 2 * TP)} y2={TP + g * (TH - 2 * TP)} stroke="rgb(var(--outline-variant))" strokeWidth="1" strokeOpacity="0.4" />
              ))}
              <path d={trendArea} fill="url(#trendFill)" />
              <path d={trendLine} fill="none" stroke="rgb(var(--primary))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {trendPoints.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill="rgb(var(--background))" stroke="rgb(var(--primary))" strokeWidth="2" />
              ))}
            </svg>
          </section>

          <section className="ice-card p-6 xl:col-span-5">
            <div className="mb-6 flex items-center justify-between border-b border-outline-variant/50 pb-4">
              <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.dashboard.performanceByAxis}</h2>
              <Sym name="bar_chart" className="text-primary" />
            </div>
            <div className="space-y-4">
              {axes.map((a) => (
                <div key={a.name}>
                  <div className="mb-1.5 flex justify-between font-label-mono text-label-mono">
                    <span className="text-on-surface-variant">{translateAxis(locale, a.name)}</span>
                    <span className="text-primary">{a.value}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden bg-surface-container-highest">
                    <div className="animate-progress h-full bg-primary" style={{ ["--final-width" as string]: `${a.value}%`, width: `${a.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}

function KpiCard({ label, value, delta, icon }: { label: string; value: string; delta: string; icon: string }) {
  return (
    <div className="ice-card p-6">
      <div className="flex items-start justify-between">
        <span className="font-label-mono text-label-mono uppercase text-on-surface-variant">{label}</span>
        <Sym name={icon} className="text-[22px] text-primary" />
      </div>
      <div className="mt-4 font-headline-xl text-[44px] leading-none">{value}</div>
      <div className="mt-2 font-label-mono text-label-mono text-on-surface-variant/70">{delta}</div>
    </div>
  );
}

function buildRadarPolygon(values: number[]) {
  return radarVertices
    .map(([x, y], index) => {
      const scale = Math.max(0, Math.min(100, values[index] ?? 0)) / 100;
      return `${160 + (x - 160) * scale},${160 + (y - 160) * scale}`;
    })
    .join(" ");
}

function buildTrendPoints(values: number[]) {
  const series = values.length >= 2 ? values : [values[0] ?? 0, values[0] ?? 0];
  return series.map((v, i) => ({
    x: TP + (i / (series.length - 1)) * (TW - 2 * TP),
    y: TH - TP - (Math.max(0, Math.min(100, v)) / 100) * (TH - 2 * TP),
  }));
}
