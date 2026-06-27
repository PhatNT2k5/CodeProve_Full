"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppTopNav, AppFooter, Sym } from "@/components/app/AppChrome";
import { getStoredToken, listExercises, type ExerciseSummary, type LevelGroup } from "@/lib/api";
import { getAppCopy, translateDifficulty, translateTopic } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";

const LEVEL_META: Record<string, { name: string; level: "Easy" | "Medium" | "Hard"; filled: number; blurb: { vi: string; en: string } }> = {
  fresher: {
    name: "Fresher",
    level: "Easy",
    filled: 1,
    blurb: {
      vi: "Nền tảng giải quyết vấn đề với AI guidance. Xây thói quen đọc đề, đặt giả thuyết và prompt.",
      en: "Foundational problem-solving with AI guidance. Build core habits: read, hypothesise, prompt.",
    },
  },
  junior: {
    name: "Junior",
    level: "Medium",
    filled: 2,
    blurb: {
      vi: "Logic và debugging mức trung cấp. Kiểm chứng output của AI và giải thích lại lập luận.",
      en: "Intermediate logic and debugging. Verify AI output and explain your reasoning back.",
    },
  },
  senior: {
    name: "Senior",
    level: "Hard",
    filled: 3,
    blurb: {
      vi: "Kiến trúc nâng cao và lập luận edge-case. Tập trung kiểm chứng và testing kỹ.",
      en: "Advanced architecture and edge-case reasoning. High-stakes verification and testing.",
    },
  },
};

const DIFF_STYLE: Record<"Easy" | "Medium" | "Hard", string> = {
  Easy: "text-emerald-500",
  Medium: "text-amber-500",
  Hard: "text-rose-500",
};

const ALL_TOPICS = "All Topics";
const PRIMARY_TAGS = ["Algorithms", "Debugging", "API security", "Concurrency"];

type SortKey = "default" | "acceptance" | "difficulty";

function normalizeTopic(topic: string) {
  return topic.trim().toLowerCase();
}

function hasTopic(exercise: ExerciseSummary, tag: string) {
  return exercise.topics.some((topic) => normalizeTopic(topic) === normalizeTopic(tag));
}

export default function LevelPicker({ params }: { params: { level: string } }) {
  const router = useRouter();
  const { locale } = useI18n();
  const copy = getAppCopy(locale);
  const levelSlug = params.level?.toLowerCase() ?? "";
  const meta = LEVEL_META[levelSlug];

  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState(ALL_TOPICS);
  const [sort, setSort] = useState<SortKey>("default");
  const [group, setGroup] = useState<LevelGroup | null>(null);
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
        const groups = await listExercises(levelSlug);
        const found = groups.find((item) => item.level === levelSlug) ?? null;
        if (!cancelled) setGroup(found);
      } catch (err) {
        const status = (err as Error & { status?: number }).status;
        if (status === 401) {
          router.replace("/login");
          return;
        }
        if (!cancelled) setError(err instanceof Error ? err.message : copy.workspace.loadError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [copy.workspace.loadError, levelSlug, router]);

  const exercises = group?.exercises ?? [];
  const topicOptions = useMemo(() => {
    const visibleTags = PRIMARY_TAGS.filter((tag) => exercises.some((exercise) => hasTopic(exercise, tag)));
    return [ALL_TOPICS, ...visibleTags];
  }, [exercises]);

  const filtered = useMemo(() => {
    const diffRank: Record<"Easy" | "Medium" | "Hard", number> = { Easy: 0, Medium: 1, Hard: 2 };
    let list = exercises.filter((ex) => {
      const matchesQuery =
        ex.title.toLowerCase().includes(query.toLowerCase()) ||
        ex.code.toLowerCase().includes(query.toLowerCase());
      const matchesTopic = topic === ALL_TOPICS || hasTopic(ex, topic);
      return matchesQuery && matchesTopic;
    });
    if (sort === "acceptance") list = [...list].sort((a, b) => b.acceptance - a.acceptance);
    if (sort === "difficulty") list = [...list].sort((a, b) => diffRank[a.difficulty] - diffRank[b.difficulty]);
    return list;
  }, [exercises, query, topic, sort]);

  const total = exercises.length;
  const solvedCount = exercises.filter((exercise) => exercise.solved).length;
  const progress = total ? Math.round((solvedCount / total) * 100) : 0;

  const pickRandom = () => {
    if (filtered.length === 0) return;
    const choice = filtered[Math.floor(Math.random() * filtered.length)];
    const el = document.getElementById(`row-${choice.code}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.animate(
      [{ backgroundColor: "rgb(var(--primary) / 0.18)" }, { backgroundColor: "rgb(var(--primary) / 0)" }],
      { duration: 1200, easing: "ease-out" },
    );
  };

  const cycleSort = () =>
    setSort((s) => (s === "default" ? "acceptance" : s === "acceptance" ? "difficulty" : "default"));

  if (!meta) {
    return (
      <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface">
        <AppTopNav />
        <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-10 md:px-12">
          <p className="text-on-surface-variant">{copy.level.unknown}</p>
        </main>
        <AppFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface">
      <AppTopNav />

      <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-8 md:px-12">
        <nav className="mb-6 flex items-center gap-2 font-label-mono text-label-mono text-on-surface-variant/70">
          <Link href="/workspace" className="flex items-center gap-1 transition-colors hover:text-primary">
            <Sym name="arrow_back" className="text-[16px]" /> {copy.level.trainingLevels}
          </Link>
          <span className="text-on-surface-variant/40">/</span>
          <span className="text-on-surface">{group?.name ?? meta.name}</span>
        </nav>

        <header className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-primary">
                {translateDifficulty(locale, meta.level)} {copy.level.track}
              </span>
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-1.5 w-5 ${i < meta.filled ? "bg-primary" : "bg-outline-variant/50"}`} />
                ))}
              </div>
            </div>
            <h1 className="mt-2 font-headline-xl text-[40px] leading-none tracking-tight sm:text-headline-xl">
              {group?.name ?? meta.name} {copy.level.exercises}
            </h1>
            <p className="mt-3 max-w-xl text-on-surface-variant">{meta.blurb[locale]}</p>
          </div>

          <div className="ice-card flex min-w-[220px] flex-col gap-3 p-5">
            <div className="flex items-baseline justify-between">
              <span className="font-label-mono text-label-mono uppercase text-on-surface-variant/70">{copy.level.progress}</span>
              <span className="font-headline-lg-mobile text-headline-lg-mobile text-primary">
                {solvedCount}
                <span className="text-on-surface-variant/50">/{total}</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-pill bg-surface-container-highest">
              <div
                className="animate-progress h-full rounded-pill bg-primary"
                style={{ ["--final-width" as string]: `${progress}%`, width: `${progress}%` }}
              />
            </div>
            <span className="font-label-mono text-label-mono text-on-surface-variant/60">
              {loading ? copy.level.loadingApi : `${progress}% ${copy.level.solved}`}
            </span>
          </div>
        </header>

        {error && (
          <div className="mb-5 border border-error/30 bg-error/10 p-4 text-sm text-error">
            {error}
          </div>
        )}

        <div className="ice-scroll -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-2">
          {topicOptions.map((t) => {
            const active = topic === t;
            const count =
              t === ALL_TOPICS
                ? exercises.length
                : exercises.filter((e) => hasTopic(e, t)).length;
            return (
              <button
                key={t}
                onClick={() => setTopic(t)}
                className={`flex flex-none cursor-pointer items-center gap-2 rounded-pill border px-3.5 py-1.5 font-label-mono text-label-mono transition-colors ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant/70 text-on-surface-variant hover:border-primary/60 hover:text-on-surface"
                }`}
              >
                {t === ALL_TOPICS ? copy.workspace.allTags : translateTopic(locale, t)}
                <span
                  className={`rounded-pill px-1.5 text-[11px] ${
                    active ? "bg-primary/20 text-primary" : "bg-surface-container-highest text-on-surface-variant/70"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-pill border border-outline-variant/70 bg-surface-container-low px-3 py-2 focus-within:border-primary">
            <Sym name="search" className="text-[20px] text-on-surface-variant" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent font-label-mono text-label-mono text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
              placeholder={copy.workspace.searchPlaceholder}
              type="text"
              aria-label={copy.workspace.searchLabel}
            />
          </div>
          <button
            onClick={cycleSort}
            title={`${copy.level.sort}: ${sort}`}
            aria-label={`${copy.level.sort}: ${sort}`}
            className="flex h-10 cursor-pointer items-center gap-2 rounded-pill border border-outline-variant/70 px-3 font-label-mono text-label-mono text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            <Sym name="swap_vert" className="text-[18px]" />
            <span className="hidden capitalize sm:inline">{sort === "default" ? copy.level.sort : sort}</span>
          </button>
          <button
            onClick={pickRandom}
            aria-label={copy.level.pickRandom}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-pill border border-outline-variant/70 text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            <Sym name="shuffle" className="text-[18px]" />
          </button>
          <span className="ml-auto flex items-center gap-2 font-label-mono text-label-mono text-on-surface-variant/70">
            <Sym name="cloud_done" className="text-[16px] text-primary" />
            {copy.level.apiExercises}
          </span>
        </div>

        <section className="ice-card overflow-hidden">
          <div className="hidden grid-cols-[40px_1fr_110px_90px_44px] items-center gap-4 border-b border-outline-variant/60 px-5 py-3 font-label-mono text-label-mono uppercase tracking-wider text-on-surface-variant/60 md:grid">
            <span>#</span>
            <span>{copy.level.titleHeader}</span>
            <span className="text-right">{copy.level.acceptanceHeader}</span>
            <span className="text-right">{copy.level.levelHeader}</span>
            <span />
          </div>

          {loading ? (
            <div className="px-5 py-16 text-center font-label-mono text-label-mono text-on-surface-variant">
              {copy.level.loadingBackend}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-16 text-center">
              <Sym name="search_off" className="text-[32px] text-on-surface-variant/50" />
              <p className="text-on-surface-variant">{copy.level.noMatches}</p>
            </div>
          ) : (
            <ul>
              {filtered.map((ex, i) => (
                <ExerciseRow key={ex.code} exercise={ex} index={i} levelSlug={levelSlug} />
              ))}
            </ul>
          )}
        </section>

        <p className="mt-4 text-center font-label-mono text-label-mono text-on-surface-variant/50">
          {copy.level.showing} {filtered.length} {copy.level.of} {total} {copy.level.fromBackend}
        </p>
      </main>

      <AppFooter />
    </div>
  );
}

function ExerciseRow({
  exercise,
  index,
  levelSlug,
}: {
  exercise: ExerciseSummary;
  index: number;
  levelSlug: string;
}) {
  const { locale } = useI18n();
  const copy = getAppCopy(locale);

  return (
    <li
      id={`row-${exercise.code}`}
      className="border-b border-outline-variant/40 last:border-b-0"
    >
      <Link
        href={{ pathname: "/workspace/solve", query: { id: exercise.code, level: levelSlug } }}
        className="group block cursor-pointer"
      >
        <div
          className={`grid grid-cols-[28px_1fr_auto] items-center gap-4 px-5 py-3.5 transition-colors md:grid-cols-[40px_1fr_110px_90px_44px] ${
            index % 2 === 1 ? "bg-surface-container-low/40" : ""
          } hover:bg-primary/[0.06]`}
        >
          <span className="flex items-center justify-center" title={exercise.solved ? copy.level.solvedTitle : copy.level.backendTitle}>
            <Sym
              name={exercise.solved ? "check_circle" : "radio_button_unchecked"}
              fill={exercise.solved}
              className={`text-[20px] ${exercise.solved ? "text-primary" : "text-on-surface-variant/40"}`}
            />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-body-md text-body-md text-on-surface">
                {exercise.num}. {exercise.title}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 md:hidden">
              <span className={`font-label-mono text-label-mono ${DIFF_STYLE[exercise.difficulty]}`}>
                {translateDifficulty(locale, exercise.difficulty)}
              </span>
              <span className="font-label-mono text-label-mono text-on-surface-variant/60">
                {exercise.acceptance}%
              </span>
            </div>
            <div className="mt-1 hidden flex-wrap gap-1.5 md:flex">
              {exercise.topics.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="rounded-pill bg-surface-container-highest px-2 py-0.5 font-label-mono text-[11px] text-on-surface-variant/70"
                >
                  {translateTopic(locale, t)}
                </span>
              ))}
            </div>
          </div>
          <span className="hidden text-right font-label-mono text-label-mono text-on-surface-variant md:block">
            {exercise.acceptance}%
          </span>
          <span className={`hidden text-right font-label-mono text-label-mono md:block ${DIFF_STYLE[exercise.difficulty]}`}>
            {translateDifficulty(locale, exercise.difficulty)}
          </span>
          <span className="flex items-center justify-end">
            <Sym
              name="chevron_right"
              className="text-[20px] text-on-surface-variant/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
            />
          </span>
        </div>
      </Link>
    </li>
  );
}
