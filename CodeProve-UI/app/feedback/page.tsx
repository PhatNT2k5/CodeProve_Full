"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppTopNav, AppFooter, Sym } from "@/components/app/AppChrome";
import { getLastAttemptId, getReport, getStoredToken, type Report } from "@/lib/api";
import { getAppCopy, translateAxis } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";

type SearchParams = { attemptId?: string };

const axisLabels: Record<string, string> = {
  understanding: "Understanding",
  hypothesis: "Hypothesis",
  prompting: "Prompting",
  verification: "Verification",
  testing: "Testing",
  debugging: "Debugging",
};

const R = 44;
const CIRC = 2 * Math.PI * R;

export default function FeedbackPage({ searchParams }: { searchParams: SearchParams }) {
  const router = useRouter();
  const { locale } = useI18n();
  const copy = getAppCopy(locale);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const queryAttemptId = Number(searchParams.attemptId);
  const attemptId = Number.isFinite(queryAttemptId) && queryAttemptId > 0 ? queryAttemptId : null;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!getStoredToken()) {
        router.replace("/login");
        return;
      }

      const id = attemptId ?? getLastAttemptId();
      if (!id) {
        setError(copy.feedback.noSubmitted);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const data = await getReport(id);
        if (!cancelled) setReport(data);
      } catch (err) {
        const status = (err as Error & { status?: number }).status;
        if (status === 401) {
          router.replace("/login");
          return;
        }
        if (!cancelled) setError(err instanceof Error ? err.message : copy.feedback.loadError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [attemptId, copy.feedback.loadError, copy.feedback.noSubmitted, router]);

  const axes = useMemo(() => {
    const data = report?.axes_pct ?? {};
    return Object.entries(axisLabels).map(([key, label]) => ({
      key,
      label: translateAxis(locale, label),
      value: Math.round(data[key] ?? 0),
    }));
  }, [locale, report]);

  const score = Math.round(report?.overall ?? 0);
  const offset = CIRC * (1 - score / 100);
  const integrityClass =
    report?.integrity_status === "red"
      ? "text-error"
      : report?.integrity_status === "yellow"
        ? "text-amber-500"
        : "text-primary";

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface">
      <AppTopNav />

      <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-10 md:px-12">
        <header className="mb-10">
          <span className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-primary">{copy.feedback.assessmentReport}</span>
          <h1 className="mt-2 font-headline-xl text-[40px] leading-none tracking-tight sm:text-headline-xl">{copy.feedback.summary}</h1>
        </header>

        {loading && (
          <div className="mb-10 font-label-mono text-label-mono text-on-surface-variant">
            {copy.feedback.loadingReport}
          </div>
        )}

        {error && (
          <div className="mb-10 border border-error/30 bg-error/10 p-4 text-sm text-error">
            {error}
          </div>
        )}

        {report && (
          <>
            <div className="mb-10 grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="ice-card relative flex flex-col items-center justify-center overflow-hidden p-10 xl:col-span-5">
                <div className="absolute -left-20 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-[90px]" />
                <div className="relative flex h-56 w-56 items-center justify-center">
                  <svg className="ring-glow absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r={R} fill="transparent" stroke="rgb(var(--surface-container-highest))" strokeWidth="10" />
                    <circle
                      cx="50" cy="50" r={R} fill="transparent"
                      stroke="rgb(var(--primary))" strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={CIRC.toFixed(2)} strokeDashoffset={offset.toFixed(2)}
                    />
                  </svg>
                  <div className="text-center">
                    <div className="font-headline-xl text-[60px] leading-none">{score}</div>
                    <div className="font-label-mono text-label-mono text-on-surface-variant/70">{copy.feedback.outOf100}</div>
                  </div>
                </div>
                <p className="mt-6 font-headline-lg-mobile text-headline-lg-mobile text-primary">
                  {copy.feedback.fluencyTier}: {report.tier}
                </p>
                <p className={`mt-2 font-label-mono text-label-mono uppercase ${integrityClass}`}>
                  {copy.feedback.integrity}: {report.integrity_status}
                </p>
              </div>

              <div className="ice-card flex flex-col gap-5 p-8 xl:col-span-7">
                <h3 className="font-label-caps text-label-caps uppercase tracking-widest text-on-surface-variant">{copy.feedback.performanceByAxis}</h3>
                {axes.map((axis) => (
                  <div key={axis.key}>
                    <div className="mb-2 flex justify-between font-label-mono text-label-mono">
                      <span>{axis.label}</span>
                      <span className="text-primary">{axis.value}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-surface-container-highest">
                      <div className="animate-progress h-full bg-primary" style={{ ["--final-width" as string]: `${axis.value}%`, width: `${axis.value}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <section className="mb-10">
              <h3 className="mb-8 font-label-caps text-label-caps uppercase tracking-widest text-on-surface-variant">{copy.feedback.timeline}</h3>
              <div className="relative">
                <div className="absolute bottom-0 left-4 top-0 w-px bg-primary/20" />
                <div className="space-y-8">
                  {report.timeline.map((t) => (
                    <div key={t.title} className="relative pl-12">
                      <div className={`absolute left-0 top-1 flex h-8 w-8 items-center justify-center border-2 bg-background ${t.active ? "border-primary" : "border-outline-variant"}`}>
                        <span className={`h-2 w-2 ${t.active ? "bg-primary" : "bg-outline-variant"}`} />
                      </div>
                      <div className={`ice-card border-l-2 p-5 ${t.active ? "border-l-primary" : "border-l-outline-variant"}`}>
                        <span className="font-label-mono text-label-mono uppercase text-primary">{t.step ?? t.time}</span>
                        <h4 className="mt-1 font-headline-lg-mobile text-headline-lg-mobile">{t.title}</h4>
                        <p className="mt-1 text-sm text-on-surface-variant">{t.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              <FeedbackList
                title={copy.feedback.strengths}
                eyebrow={copy.feedback.strengthsEyebrow}
                tone="primary"
                icon="verified"
                items={report.feedback.strengths ?? []}
                fallback={copy.feedback.noStrengths}
              />
              <FeedbackList
                title={copy.feedback.focusAreas}
                eyebrow={copy.feedback.focusEyebrow}
                tone="error"
                icon="science"
                items={report.feedback.risks ?? []}
                fallback={copy.feedback.noRisks}
              />
            </div>
          </>
        )}

        <div className="flex flex-wrap gap-4">
          <Link href="/workspace" className="flex cursor-pointer items-center gap-2 bg-primary px-6 py-3 font-label-mono text-label-mono uppercase text-on-primary transition-opacity hover:opacity-90">
            {copy.common.nextChallenge} <Sym name="arrow_forward" className="text-[16px]" />
          </Link>
          <Link href="/dashboard" className="flex cursor-pointer items-center gap-2 border border-outline-variant/60 px-6 py-3 font-label-mono text-label-mono uppercase text-on-surface-variant transition-colors hover:border-primary hover:text-primary">
            {copy.common.backToDashboard}
          </Link>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}

function FeedbackList({
  title,
  eyebrow,
  tone,
  icon,
  items,
  fallback,
}: {
  title: string;
  eyebrow: string;
  tone: "primary" | "error";
  icon: string;
  items: Array<{ axis: string; note: string }>;
  fallback: string;
}) {
  const { locale } = useI18n();
  const toneClass = tone === "primary" ? "border-primary/20 bg-primary/5 text-primary" : "border-error/20 bg-error/5 text-error";
  const iconClass = tone === "primary" ? "text-primary" : "text-error";
  return (
    <div className={`border p-7 ${toneClass}`}>
      <span className="font-label-caps text-label-caps uppercase tracking-widest">{eyebrow}</span>
      <h3 className="mb-5 mt-1 font-headline-lg-mobile text-headline-lg-mobile text-on-surface">{title}</h3>
      <ul className="space-y-4">
        {items.length ? (
          items.map((item) => (
            <li key={`${item.axis}-${item.note}`} className="flex items-start gap-3">
              <Sym name={icon} className={`mt-0.5 ${iconClass}`} />
              <div>
                <p className="font-medium text-on-surface">{translateAxis(locale, item.axis)}</p>
                <p className="text-sm text-on-surface-variant">{item.note}</p>
              </div>
            </li>
          ))
        ) : (
          <li className="text-sm text-on-surface-variant">{fallback}</li>
        )}
      </ul>
    </div>
  );
}
