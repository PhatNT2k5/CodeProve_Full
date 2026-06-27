"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppTopNav, Sym } from "@/components/app/AppChrome";
import {
  askMentor,
  createAttempt,
  explainBack,
  getExercise,
  getStoredToken,
  judgeHypothesis,
  runAttempt,
  saveLastAttemptId,
  sendEvents,
  submitAttempt,
  type ExerciseDetail,
  type RunResult,
} from "@/lib/api";
import { getAppCopy, translateTopic } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";

type SearchParams = { id?: string; level?: string };

type ChatMessage = {
  role: "user" | "mentor";
  text: string;
  injected?: boolean;
};

const FALLBACK_EXERCISE = "CP-001";

export default function SolvePage({ searchParams }: { searchParams: SearchParams }) {
  const router = useRouter();
  const { locale } = useI18n();
  const copy = getAppCopy(locale);
  const exerciseCode = searchParams.id?.toUpperCase() ?? FALLBACK_EXERCISE;
  const backSlug = searchParams.level ?? "fresher";

  const [exercise, setExercise] = useState<ExerciseDetail | null>(null);
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [hypothesis, setHypothesis] = useState("");
  const [hypothesisNote, setHypothesisNote] = useState("");
  const [hypothesisOk, setHypothesisOk] = useState<boolean | null>(null);
  const [hypothesisLoading, setHypothesisLoading] = useState(false);

  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [terminalError, setTerminalError] = useState("");
  const [telemetryError, setTelemetryError] = useState("");

  const [mentorInput, setMentorInput] = useState("");
  const [mentorMessages, setMentorMessages] = useState<ChatMessage[]>([]);
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorError, setMentorError] = useState("");

  const [submitQuestions, setSubmitQuestions] = useState<string[] | null>(null);
  const [explainAnswers, setExplainAnswers] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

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
        const detail = await getExercise(exerciseCode);
        const attempt = await createAttempt(detail.code);
        saveLastAttemptId(attempt.attempt_id);
        if (!cancelled) {
          setExercise(detail);
          setAttemptId(attempt.attempt_id);
          setCode(detail.starter);
          setMentorMessages([{ role: "mentor", text: detail.hint }]);
        }
      } catch (err) {
        const status = (err as Error & { status?: number }).status;
        if (status === 401) {
          router.replace("/login");
          return;
        }
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to open exercise.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [exerciseCode, router]);

  const codeLines = useMemo(() => code.split("\n"), [code]);

  async function recordEvent(type: string, payload: Record<string, unknown> = {}, integrityFlags: string[] = []) {
    if (!attemptId) return;
    try {
      await sendEvents(attemptId, [
        {
          type,
          ts: Date.now(),
          payload,
          integrity_flags: integrityFlags,
        },
      ]);
      setTelemetryError("");
    } catch (err) {
      setTelemetryError(err instanceof Error ? err.message : "Telemetry failed.");
    }
  }

  function handleCodeChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const next = e.target.value;
    const charsAdded = Math.max(0, next.length - code.length);
    const charsRemoved = Math.max(0, code.length - next.length);
    setCode(next);
    void recordEvent("CODE_EDIT", { charsAdded, charsRemoved });
  }

  function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const text = e.clipboardData.getData("text");
    const flags = text.length >= 120 ? ["BURST_PASTE"] : [];
    void recordEvent("PASTE", { length: text.length }, flags);
  }

  async function handleRun() {
    if (!attemptId) return;
    setRunning(true);
    setTerminalError("");
    try {
      const result = await runAttempt(attemptId, code);
      setRunResult(result);
    } catch (err) {
      setTerminalError(err instanceof Error ? err.message : "Run failed.");
    } finally {
      setRunning(false);
    }
  }

  async function handleHypothesis() {
    if (!attemptId || !hypothesis.trim()) return;
    setHypothesisLoading(true);
    setHypothesisNote("");
    try {
      const result = await judgeHypothesis(attemptId, hypothesis.trim());
      setHypothesisOk(result.correct);
      setHypothesisNote(result.note);
    } catch (err) {
      setHypothesisOk(false);
      setHypothesisNote(err instanceof Error ? err.message : "Hypothesis check failed.");
    } finally {
      setHypothesisLoading(false);
    }
  }

  async function handleMentorSend() {
    if (!attemptId || !mentorInput.trim()) return;
    const message = mentorInput.trim();
    setMentorInput("");
    setMentorError("");
    setMentorMessages((items) => [...items, { role: "user", text: message }]);
    setMentorLoading(true);
    try {
      const response = await askMentor(attemptId, message);
      setMentorMessages((items) => [
        ...items,
        { role: "mentor", text: response.reply, injected: response.injected_error },
      ]);
    } catch (err) {
      setMentorError(err instanceof Error ? err.message : "Mentor request failed.");
    } finally {
      setMentorLoading(false);
    }
  }

  function handleMentorKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleMentorSend();
    }
  }

  async function handleSubmit() {
    if (!attemptId) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      await runAttempt(attemptId, code);
      const response = await submitAttempt(attemptId);
      const questions = response.questions.length
        ? response.questions
        : [copy.solve.fallbackQuestion];
      setSubmitQuestions(questions);
      setExplainAnswers(questions.map(() => ""));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Submit failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExplainBack() {
    if (!attemptId || !submitQuestions) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const answers = submitQuestions.map((question, index) => ({
        question,
        answer: explainAnswers[index]?.trim() || copy.solve.noAnswer,
      }));
      await explainBack(attemptId, answers);
      saveLastAttemptId(attemptId);
      router.push(`/feedback?attemptId=${attemptId}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Explain-back failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen flex-col overflow-hidden bg-background font-body-md text-on-surface">
        <AppTopNav />
        <main className="grid flex-1 place-items-center font-label-mono text-label-mono text-on-surface-variant">
          {copy.solve.loadingExercise}
        </main>
      </div>
    );
  }

  if (error || !exercise) {
    return (
      <div className="flex h-screen flex-col overflow-hidden bg-background font-body-md text-on-surface">
        <AppTopNav />
        <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-10 md:px-12">
          <p className="text-error">{error || copy.solve.exerciseNotFound}</p>
          <Link href="/workspace" className="mt-4 inline-flex text-primary">
            {copy.solve.backToWorkspace}
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background font-body-md text-on-surface">
      <AppTopNav />

      <main className="flex flex-1 overflow-hidden">
        <aside className="hidden w-80 flex-none flex-col border-r border-outline-variant/60 bg-surface-container-low lg:flex">
          <div className="border-b border-outline-variant/60 p-5">
            <Link
              href={`/workspace/${backSlug}`}
              className="mb-3 inline-flex items-center gap-1 font-label-mono text-label-mono text-on-surface-variant/70 transition-colors hover:text-primary"
            >
              <Sym name="arrow_back" className="text-[15px]" /> {backSlug} {copy.level.exercises}
            </Link>
            <span className="inline-block bg-primary px-2 py-0.5 font-label-mono text-label-mono text-on-primary">
              {exercise.code} / {exercise.difficulty.toUpperCase()}
            </span>
            <h2 className="mt-2 font-headline-lg-mobile text-headline-lg-mobile">{exercise.title}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {exercise.topics.slice(0, 5).map((t) => (
                <span
                  key={t}
                  className="rounded-pill bg-surface-container-highest px-2 py-0.5 font-label-mono text-[11px] text-on-surface-variant/70"
                >
                  {translateTopic(locale, t)}
                </span>
              ))}
            </div>
          </div>
          <div className="ice-scroll flex-1 space-y-6 overflow-y-auto p-5">
            <section>
              <h3 className="mb-2 flex items-center gap-2 font-label-caps text-label-caps uppercase tracking-widest text-primary">
                <Sym name="description" className="text-[16px]" /> {copy.solve.problem}
              </h3>
              <p className="text-sm leading-relaxed text-on-surface-variant">{exercise.summary}</p>
            </section>
            <section>
              <h3 className="mb-3 flex items-center gap-2 font-label-caps text-label-caps uppercase tracking-widest text-primary">
                <Sym name="analytics" className="text-[16px]" /> {copy.solve.scoringRubric}
              </h3>
              <div className="space-y-2 font-label-mono text-label-mono">
                {exercise.rubric.map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-outline-variant/40 pb-1.5">
                    <span className="text-on-surface-variant">{k}</span>
                    <span className="text-primary">{v}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="ice-card p-4">
              <h3 className="mb-2 font-label-caps text-label-caps uppercase tracking-widest">{copy.solve.initialHypothesis}</h3>
              <textarea
                value={hypothesis}
                onChange={(e) => setHypothesis(e.target.value)}
                className="h-28 w-full resize-none border border-outline-variant/60 bg-surface-container-lowest/50 p-2.5 font-label-mono text-label-mono text-on-surface outline-none focus:border-primary"
                placeholder={copy.solve.hypothesisPlaceholder}
              />
              <button
                onClick={handleHypothesis}
                disabled={hypothesisLoading || !attemptId || !hypothesis.trim()}
                className="mt-2 w-full cursor-pointer bg-primary py-2 font-label-mono text-label-mono uppercase text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {hypothesisLoading ? copy.solve.checking : copy.solve.logHypothesis}
              </button>
              {hypothesisNote && (
                <p className={`mt-2 text-xs ${hypothesisOk ? "text-primary" : "text-error"}`}>
                  {hypothesisOk ? "OK" : copy.solve.review}: {hypothesisNote}
                </p>
              )}
            </section>
          </div>
        </aside>

        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex flex-none items-center justify-between border-b border-outline-variant/60 bg-surface-container-low pr-4">
            <div className="flex">
              <div className="flex items-center gap-2 border-r border-outline-variant/60 bg-background px-5 py-2.5">
                <Sym name="code" className="text-[16px] text-primary" />
                <span className="font-label-mono text-label-mono">solution.py</span>
              </div>
            </div>
            <button
              onClick={handleSubmit}
              disabled={submitting || !attemptId}
              className="flex cursor-pointer items-center gap-2 bg-primary px-4 py-2 font-label-mono text-label-mono uppercase text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? copy.solve.submitting : copy.solve.submit} <Sym name="send" className="text-[16px]" />
            </button>
          </div>

          <div className="relative flex-1 overflow-hidden bg-surface-container-lowest/60 p-6 font-label-mono text-label-mono">
            <div className="scanline" />
            <div className="flex h-full gap-5">
              <div className="ice-scroll select-none space-y-1 overflow-hidden text-right leading-6 text-on-surface-variant/40">
                {codeLines.map((_, i) => (
                  <div key={i}>{String(i + 1).padStart(2, "0")}</div>
                ))}
              </div>
              <textarea
                value={code}
                onChange={handleCodeChange}
                onPaste={handlePaste}
                onBlur={() => void recordEvent("FOCUS_LOST", { target: "editor" })}
                spellCheck={false}
                className="ice-scroll h-full flex-1 resize-none bg-transparent font-label-mono text-label-mono leading-6 text-on-surface outline-none"
                aria-label="Code editor"
              />
            </div>
          </div>

          <div className="flex h-56 flex-none flex-col border-t border-outline-variant/60 bg-surface-container-lowest">
            <div className="flex items-center justify-between border-b border-outline-variant/60 bg-surface-container-low px-4 py-2">
              <div className="flex items-center gap-2">
                <Sym name="terminal" className="text-[16px]" />
                <span className="font-label-mono text-label-mono uppercase">{copy.solve.testRunner}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleRun}
                  disabled={running || !attemptId}
                  className="cursor-pointer bg-primary px-3 py-1 font-label-mono text-label-mono uppercase text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {running ? copy.solve.running : copy.solve.runTests}
                </button>
                <button
                  onClick={() => {
                    setRunResult(null);
                    setTerminalError("");
                  }}
                  className="cursor-pointer border border-outline-variant/60 px-3 py-1 font-label-mono text-label-mono uppercase text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
                >
                  {copy.common.clear}
                </button>
              </div>
            </div>
            <div className="ice-scroll flex-1 space-y-1.5 overflow-y-auto p-4 font-label-mono text-label-mono">
              <div className="text-on-surface-variant/70">{copy.solve.runnerReady}</div>
              {terminalError && <div className="text-error">[ERROR] {terminalError}</div>}
              {telemetryError && <div className="text-amber-500">[TELEMETRY] {telemetryError}</div>}
              {!runResult ? (
                <>
                  <div className="text-on-surface-variant/70">{copy.solve.collectingTests} {exercise.tests.length} {copy.solve.found}</div>
                  {exercise.tests.map((t) => (
                    <div key={t} className="text-on-surface-variant/50">
                      - {t} ({copy.solve.ready})
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div className={runResult.passed === runResult.total ? "text-primary" : "text-amber-500"}>
                    {copy.solve.result}: {runResult.passed}/{runResult.total} {copy.solve.passed} / {copy.solve.coverage} {Math.round(runResult.coverage * 100)}%
                  </div>
                  {runResult.runtime_error && <div className="text-error">{copy.solve.runtime}: {runResult.runtime_error}</div>}
                  {runResult.cases.map((item) => (
                    <div key={item.name} className={item.passed ? "text-primary" : "text-error"}>
                      [{item.passed ? "PASS" : "FAIL"}] {item.name}
                      {item.error ? ` - ${item.error}` : ""}
                    </div>
                  ))}
                </>
              )}
              <div className="text-on-surface-variant/70">&gt; _</div>
            </div>
          </div>
        </div>

        <aside className="hidden w-80 flex-none flex-col border-l border-outline-variant/60 bg-surface-container-low xl:flex">
          <div className="flex flex-1 flex-col overflow-hidden border-b border-outline-variant/60">
            <div className="flex items-center justify-between border-b border-outline-variant/60 p-4">
              <div className="flex items-center gap-2">
                <Sym name="smart_toy" className="text-primary" />
                <span className="font-label-mono text-label-mono uppercase">Ciel</span>
              </div>
              <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            </div>
            <div className="ice-scroll flex-1 space-y-4 overflow-y-auto p-4">
              {mentorMessages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`border-l-2 p-3 ${
                    message.role === "mentor"
                      ? "border-primary bg-primary/5"
                      : "border-outline-variant/60 bg-surface-container-high/50"
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-on-surface">{message.text}</p>
                  {message.injected && (
                    <p className="mt-2 font-label-mono text-[11px] uppercase text-amber-500">
                      {copy.solve.verificationTrap}
                    </p>
                  )}
                </div>
              ))}
              {mentorError && <div className="text-sm text-error">{mentorError}</div>}
              {mentorLoading && <div className="font-label-mono text-label-mono text-on-surface-variant">{copy.solve.cielThinking}</div>}
            </div>
            <div className="border-t border-outline-variant/60 p-4">
              <div className="relative">
                <input
                  value={mentorInput}
                  onChange={(e) => setMentorInput(e.target.value)}
                  onKeyDown={handleMentorKeyDown}
                  className="w-full border border-outline-variant/60 bg-surface-container-lowest/50 p-2.5 pr-10 font-label-mono text-label-mono outline-none focus:border-primary"
                  placeholder={copy.solve.askCiel}
                  type="text"
                />
                <button
                  aria-label={copy.solve.send}
                  onClick={() => void handleMentorSend()}
                  disabled={mentorLoading || !mentorInput.trim()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Sym name="send" className="text-[18px]" />
                </button>
              </div>
            </div>
          </div>
          <div className="flex h-1/3 flex-col">
            <div className="border-b border-outline-variant/60 p-4">
              <h3 className="font-label-mono text-label-mono uppercase">{copy.solve.promptSuggestions}</h3>
            </div>
            <div className="ice-scroll flex-1 space-y-2 overflow-y-auto p-3">
              {copy.solve.promptItems.map((p) => (
                <button
                  key={p}
                  onClick={() => setMentorInput(p)}
                  className="w-full cursor-pointer border border-outline-variant/50 p-2 text-left font-label-mono text-label-mono text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </main>

      {submitQuestions && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-background/70 px-4 backdrop-blur-sm">
          <div className="ice-card w-full max-w-2xl p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <span className="font-label-caps text-label-caps uppercase tracking-widest text-primary">
                  {copy.solve.explainBack}
                </span>
                <h2 className="mt-1 font-headline-lg-mobile text-headline-lg-mobile">
                  {copy.solve.answerBeforeFeedback}
                </h2>
              </div>
              <button
                onClick={() => setSubmitQuestions(null)}
                className="cursor-pointer text-on-surface-variant transition-colors hover:text-on-surface"
                aria-label={copy.solve.closeExplainBack}
              >
                <Sym name="close" />
              </button>
            </div>
            <div className="space-y-4">
              {submitQuestions.map((question, index) => (
                <label key={question} className="block">
                  <span className="mb-1.5 block text-sm font-medium text-on-surface">{question}</span>
                  <textarea
                    value={explainAnswers[index] ?? ""}
                    onChange={(e) =>
                      setExplainAnswers((items) => items.map((item, i) => (i === index ? e.target.value : item)))
                    }
                    className="h-24 w-full resize-none border border-outline-variant/60 bg-surface-container-lowest/70 p-3 text-sm text-on-surface outline-none focus:border-primary"
                  />
                </label>
              ))}
            </div>
            {submitError && <p className="mt-4 text-sm text-error">{submitError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setSubmitQuestions(null)}
                className="cursor-pointer border border-outline-variant/60 px-4 py-2 font-label-mono text-label-mono uppercase text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
              >
                {copy.solve.cancel}
              </button>
              <button
                onClick={handleExplainBack}
                disabled={submitting}
                className="cursor-pointer bg-primary px-4 py-2 font-label-mono text-label-mono uppercase text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? copy.solve.scoring : copy.solve.generateFeedback}
              </button>
            </div>
          </div>
        </div>
      )}

      {submitError && !submitQuestions && (
        <div className="fixed bottom-4 right-4 z-[70] max-w-md border border-error/30 bg-error/10 p-4 text-sm text-error">
          {submitError}
        </div>
      )}
    </div>
  );
}
