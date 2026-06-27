"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppFooter, AppTopNav, Sym } from "@/components/app/AppChrome";
import { getDashboard, getStoredToken, type DashboardOut } from "@/lib/api";
import { getAppCopy, translateAttemptStatus, translateAxis, translateAxisAction } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";

type Axis = { name: string; value: number };

const DEFAULT_AXES = ["Understanding", "Hypothesis", "Prompting", "Verification", "Testing", "Debugging"].map(
  (name) => ({ name, value: 0 }),
);

export default function InsightsPage() {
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
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load insights.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const axes = dashboard?.radar.length ? dashboard.radar : DEFAULT_AXES;
  const sortedAxes = useMemo(() => [...axes].sort((a, b) => a.value - b.value), [axes]);
  const weakest = sortedAxes[0] ?? DEFAULT_AXES[0];
  const strongest = sortedAxes[sortedAxes.length - 1] ?? DEFAULT_AXES[0];
  const recent = dashboard?.recent ?? [];
  const hasData = Boolean(dashboard && dashboard.kpis.completed > 0);

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface">
      <AppTopNav />

      <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-10 md:px-12">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-primary">
              {copy.insights.eyebrow}
            </span>
            <h1 className="mt-2 font-headline-xl text-[40px] leading-none tracking-tight sm:text-headline-xl">
              {copy.insights.title}
            </h1>
            <p className="mt-3 max-w-2xl text-on-surface-variant">
              {copy.insights.desc}
            </p>
          </div>
          <Link
            href="/workspace"
            className="flex items-center gap-2 border border-outline-variant/70 px-4 py-2.5 font-label-mono text-label-mono uppercase text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            {copy.insights.practiceNow} <Sym name="arrow_forward" className="text-[16px]" />
          </Link>
        </header>

        {error && (
          <div className="mb-6 border border-error/30 bg-error/10 p-4 text-sm text-error">
            {error}
          </div>
        )}

        {!loading && !hasData && (
          <section className="ice-card mb-6 p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.insights.noEvidence}</h2>
                <p className="mt-2 max-w-xl text-on-surface-variant">
                  {copy.insights.noEvidenceDesc}
                </p>
              </div>
              <Link
                href="/workspace"
                className="flex items-center justify-center gap-2 bg-primary px-5 py-2.5 font-label-mono text-label-mono uppercase text-on-primary"
              >
                {copy.common.startExercise} <Sym name="arrow_forward" className="text-[16px]" />
              </Link>
            </div>
          </section>
        )}

        <section className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
          <FocusCard
            className="xl:col-span-7"
            eyebrow={copy.insights.priority}
            title={loading ? copy.common.loading : translateAxis(locale, weakest.name)}
            score={loading ? null : weakest.value}
            icon="flag"
            body={loading ? copy.insights.readingReports : translateAxisAction(locale, weakest.name)}
          />
          <FocusCard
            className="xl:col-span-5"
            eyebrow={copy.insights.strength}
            title={loading ? copy.common.loading : translateAxis(locale, strongest.name)}
            score={loading ? null : strongest.value}
            icon="workspace_premium"
            body={
              loading
                ? copy.insights.readingReports
                : copy.insights.keepHabit
            }
          />
        </section>

        <section className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="ice-card p-6 xl:col-span-7">
            <div className="mb-6 flex items-center justify-between border-b border-outline-variant/50 pb-4">
              <div>
                <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.insights.axisPlan}</h2>
                <p className="mt-1 font-label-mono text-label-mono text-on-surface-variant/70">
                  {copy.insights.ordered}
                </p>
              </div>
              <Sym name="route" className="text-primary" />
            </div>
            <div className="space-y-4">
              {sortedAxes.map((axis) => (
                <AxisPlan key={axis.name} axis={axis} />
              ))}
            </div>
          </div>

          <div className="ice-card p-6 xl:col-span-5">
            <div className="mb-6 flex items-center justify-between border-b border-outline-variant/50 pb-4">
              <div>
                <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.insights.checklist}</h2>
                <p className="mt-1 font-label-mono text-label-mono text-on-surface-variant/70">
                  {copy.insights.checklistHint}
                </p>
              </div>
              <Sym name="checklist" className="text-primary" />
            </div>
            <div className="space-y-3">
              {copy.insights.checklistItems.map((item) => (
                <div key={item} className="flex gap-3 border border-outline-variant/50 p-3">
                  <Sym name="check_circle" fill className="mt-0.5 text-[18px] text-primary" />
                  <span className="text-sm leading-relaxed text-on-surface-variant">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="ice-card p-6">
          <div className="mb-6 flex items-center justify-between border-b border-outline-variant/50 pb-4">
            <div>
              <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.insights.evidenceTrail}</h2>
              <p className="mt-1 font-label-mono text-label-mono text-on-surface-variant/70">
                {copy.insights.evidenceHint}
              </p>
            </div>
            <span className="font-label-mono text-label-mono text-on-surface-variant/60">{copy.common.database}</span>
          </div>
          {recent.length ? (
            <div className="divide-y divide-outline-variant/40">
              {recent.map((attempt) => (
                <div key={`${attempt.title}-${attempt.score}`} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-on-surface">{attempt.title}</div>
                    <div className="font-label-mono text-label-mono text-on-surface-variant/70">{attempt.meta}</div>
                  </div>
                  <div className="text-right">
                    <div className={`font-label-mono text-label-mono ${attempt.ok ? "text-primary" : "text-error"}`}>
                      {translateAttemptStatus(locale, attempt.status)}
                    </div>
                    <div className="font-label-mono text-label-mono text-on-surface-variant/60">
                      {attempt.score ?? 0}/100
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-on-surface-variant">{copy.common.noScoredAttempts}</div>
          )}
        </section>
      </main>

      <AppFooter />
    </div>
  );
}

function FocusCard({
  className,
  eyebrow,
  title,
  score,
  icon,
  body,
}: {
  className: string;
  eyebrow: string;
  title: string;
  score: number | null;
  icon: string;
  body: string;
}) {
  return (
    <div className={`ice-card p-6 ${className}`}>
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <div className="font-label-mono text-label-mono uppercase text-on-surface-variant/70">{eyebrow}</div>
          <h2 className="mt-2 font-headline-xl text-[36px] leading-none">{title}</h2>
        </div>
        <Sym name={icon} className="text-[28px] text-primary" />
      </div>
      <div className="mb-4 flex items-end justify-between gap-3">
        <p className="max-w-xl text-on-surface-variant">{body}</p>
        <span className="font-headline-lg-mobile text-headline-lg-mobile text-primary">
          {score === null ? "--" : `${score.toFixed(0)}%`}
        </span>
      </div>
      <div className="h-2 overflow-hidden bg-surface-container-highest">
        <div className="h-full bg-primary" style={{ width: `${score ?? 0}%` }} />
      </div>
    </div>
  );
}

function AxisPlan({ axis }: { axis: Axis }) {
  const { locale } = useI18n();

  return (
    <div className="border border-outline-variant/50 p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="font-medium text-on-surface">{translateAxis(locale, axis.name)}</div>
        <div className="font-label-mono text-label-mono text-primary">{axis.value}%</div>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden bg-surface-container-highest">
        <div className="h-full bg-primary" style={{ width: `${axis.value}%` }} />
      </div>
      <p className="text-sm leading-relaxed text-on-surface-variant">
        {translateAxisAction(locale, axis.name)}
      </p>
    </div>
  );
}
