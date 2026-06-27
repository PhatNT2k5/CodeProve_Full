"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppFooter, AppTopNav, Sym } from "@/components/app/AppChrome";
import { getStoredToken, listExercises, type ExerciseSummary, type LevelGroup } from "@/lib/api";
import { getAppCopy, translateDifficulty, translateTopic } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";

const ALL_TAG = "All";
const PRIMARY_TAGS = ["Algorithms", "Debugging", "API security", "Concurrency"];

function normalizeTopic(topic: string) {
  return topic.trim().toLowerCase();
}

function hasTopic(exercise: ExerciseSummary, tag: string) {
  return exercise.topics.some((topic) => normalizeTopic(topic) === normalizeTopic(tag));
}

const LEVEL_META: Record<string, { name: string; level: "Easy" | "Medium" | "Hard"; filled: number; desc: { vi: string; en: string } }> = {
  fresher: {
    name: "Fresher",
    level: "Easy",
    filled: 1,
    desc: {
      vi: "Nền tảng giải quyết vấn đề với AI guidance. Xây thói quen đọc đề, đặt giả thuyết và prompt.",
      en: "Foundational problem-solving with AI guidance. Build core habits: read, hypothesise, prompt.",
    },
  },
  junior: {
    name: "Junior",
    level: "Medium",
    filled: 2,
    desc: {
      vi: "Logic và debugging mức trung cấp. Kiểm chứng output của AI và giải thích lại lập luận.",
      en: "Intermediate logic and debugging. Verify AI output and explain your reasoning back.",
    },
  },
  senior: {
    name: "Senior",
    level: "Hard",
    filled: 3,
    desc: {
      vi: "Kiến trúc nâng cao và lập luận edge-case. Tập trung kiểm chứng và testing kỹ.",
      en: "Advanced architecture and edge-case reasoning. High-stakes verification and testing.",
    },
  },
};

const business = ["FinTech", "HealthTech", "Logistics", "Classified"];

type ExerciseHit = ExerciseSummary & {
  levelSlug: string;
  levelName: string;
};

export default function WorkspacePage() {
  const router = useRouter();
  const { locale } = useI18n();
  const copy = getAppCopy(locale);
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState(ALL_TAG);
  const [groups, setGroups] = useState<LevelGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadExercises() {
      if (!getStoredToken()) {
        router.replace("/login");
        return;
      }

      setLoading(true);
      setError("");
      try {
        const nextGroups = await listExercises();
        if (!cancelled) setGroups(nextGroups);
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

    void loadExercises();
    return () => {
      cancelled = true;
    };
  }, [copy.workspace.loadError, router]);

  const exercises = useMemo<ExerciseHit[]>(
    () =>
      groups.flatMap((group) =>
        group.exercises.map((exercise) => ({
          ...exercise,
          levelSlug: group.level,
          levelName: group.name,
        })),
      ),
    [groups],
  );

  const tags = useMemo(() => {
    const visibleTags = PRIMARY_TAGS.filter((tag) => exercises.some((exercise) => hasTopic(exercise, tag)));
    return [ALL_TAG, ...visibleTags];
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return exercises.filter((exercise) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        exercise.title.toLowerCase().includes(normalizedQuery) ||
        exercise.code.toLowerCase().includes(normalizedQuery) ||
        exercise.levelName.toLowerCase().includes(normalizedQuery) ||
        exercise.topics.some((topic) => topic.toLowerCase().includes(normalizedQuery));
      const matchesTag = selectedTag === ALL_TAG || hasTopic(exercise, selectedTag);
      return matchesQuery && matchesTag;
    });
  }, [exercises, query, selectedTag]);

  const hasActiveFilter = query.trim().length > 0 || selectedTag !== ALL_TAG;

  const levelCards = useMemo(
    () =>
      Object.entries(LEVEL_META).map(([slug, meta]) => {
        const total = groups.find((group) => group.level === slug)?.exercises.length ?? 0;
        const matched = filteredExercises.filter((exercise) => exercise.levelSlug === slug).length;
        return { ...meta, slug, total, matched };
      }),
    [filteredExercises, groups],
  );

  const visibleLevelCards = hasActiveFilter ? levelCards.filter((level) => level.matched > 0) : levelCards;

  const clearFilters = () => {
    setQuery("");
    setSelectedTag(ALL_TAG);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background font-body-md text-on-surface">
      <AppTopNav />

      <main className="mx-auto w-full max-w-container-max flex-1 px-5 py-10 md:px-12">
        <header className="mb-8">
          <span className="font-label-caps text-label-caps uppercase tracking-[0.2em] text-primary">{copy.workspace.eyebrow}</span>
          <h1 className="mt-2 font-headline-xl text-[40px] leading-none tracking-tight sm:text-headline-xl">
            {copy.workspace.title}
          </h1>
          <p className="mt-3 max-w-lg text-on-surface-variant">
            {copy.workspace.desc}
          </p>
        </header>

        <div className="ice-card mb-10 flex flex-wrap items-center gap-4 p-4">
          <div className="flex min-w-[260px] flex-1 items-center gap-2 border-b border-outline-variant/70 bg-transparent px-2 py-2 focus-within:border-primary">
            <Sym name="search" className="text-[20px] text-on-surface-variant" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full bg-transparent font-label-mono text-label-mono text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-0"
              placeholder={copy.workspace.searchPlaceholder}
              type="text"
              aria-label={copy.workspace.searchLabel}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label-mono text-label-mono uppercase text-on-surface-variant/70">{copy.workspace.tags}</span>
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`cursor-pointer border px-3 py-1 font-label-mono text-label-mono transition-colors ${
                  selectedTag === tag
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant/70 text-on-surface-variant hover:border-primary hover:text-primary"
                }`}
              >
                {tag === ALL_TAG ? copy.workspace.allTags : translateTopic(locale, tag)}
              </button>
            ))}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="cursor-pointer px-2 py-1 font-label-mono text-label-mono text-on-surface-variant/70 transition-colors hover:text-primary"
              >
                {copy.common.clear}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-6 border border-error/30 bg-error/10 p-4 text-sm text-error">
            {error}
          </div>
        )}

        <section className="mb-12">
          <div className="mb-5 flex items-center gap-4">
            <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.workspace.trainingLevels}</h2>
            <div className="h-px flex-1 bg-outline-variant/60" />
            <span className="font-label-mono text-label-mono text-on-surface-variant/60">
              {loading ? copy.common.loadingShort : `${visibleLevelCards.length} ${copy.workspace.tracks}`}
            </span>
          </div>

          {visibleLevelCards.length === 0 && !loading ? (
            <div className="ice-card p-8 text-center text-on-surface-variant">
              {copy.workspace.noLevels}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {visibleLevelCards.map((level) => (
                <Link
                  key={level.name}
                  href={`/workspace/${level.slug}`}
                  className="ice-card group flex flex-col p-6 transition-transform hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-label-mono text-label-mono uppercase text-primary">{translateDifficulty(locale, level.level)}</span>
                    <div className="flex gap-1">
                      {[0, 1, 2].map((item) => (
                        <span
                          key={item}
                          className={`h-1.5 w-5 ${item < level.filled ? "bg-primary" : "bg-outline-variant/50"}`}
                        />
                      ))}
                    </div>
                  </div>
                  <h3 className="mt-3 font-headline-lg-mobile text-headline-lg-mobile">{level.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-on-surface-variant">{level.desc[locale]}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-outline-variant/40 pt-4">
                    <span className="font-label-mono text-label-mono text-on-surface-variant/60">
                      {hasActiveFilter ? `${level.matched}/${level.total}` : level.total} {copy.workspace.exercises}
                    </span>
                    <span className="flex items-center gap-1 font-label-mono text-label-mono text-primary transition-transform group-hover:translate-x-1">
                      {copy.workspace.browse} <Sym name="arrow_forward" className="text-[16px]" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {hasActiveFilter && (
          <section className="mb-12">
            <div className="mb-5 flex items-center gap-4">
              <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.workspace.matchingExercises}</h2>
              <div className="h-px flex-1 bg-outline-variant/60" />
              <span className="font-label-mono text-label-mono text-on-surface-variant/60">
                {filteredExercises.length} {copy.workspace.results}
              </span>
            </div>

            <div className="ice-card overflow-hidden">
              {filteredExercises.length === 0 ? (
                <div className="px-5 py-12 text-center text-on-surface-variant">
                  {copy.workspace.noMatches}
                </div>
              ) : (
                <ul>
                  {filteredExercises.slice(0, 20).map((exercise) => (
                    <li
                      key={`${exercise.levelSlug}-${exercise.code}`}
                      className="border-b border-outline-variant/40 last:border-b-0"
                    >
                      <Link
                        href={{ pathname: "/workspace/solve", query: { id: exercise.code, level: exercise.levelSlug } }}
                        className="group grid gap-3 px-5 py-4 transition-colors hover:bg-primary/[0.06] md:grid-cols-[1fr_120px_110px_32px] md:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-label-mono text-label-mono text-primary">{exercise.code}</span>
                            <span className="truncate font-body-md text-body-md text-on-surface">
                              {exercise.title}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {exercise.topics.slice(0, 4).map((topic) => (
                              <span
                                key={topic}
                                className="rounded-pill bg-surface-container-highest px-2 py-0.5 font-label-mono text-[11px] text-on-surface-variant/70"
                              >
                                {translateTopic(locale, topic)}
                              </span>
                            ))}
                          </div>
                        </div>
                        <span className="font-label-mono text-label-mono text-on-surface-variant">
                          {exercise.levelName}
                        </span>
                        <span className="font-label-mono text-label-mono text-on-surface-variant">
                          {translateDifficulty(locale, exercise.difficulty)} / {exercise.acceptance}%
                        </span>
                        <Sym
                          name="chevron_right"
                          className="hidden text-[20px] text-on-surface-variant/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary md:block"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        <section>
          <div className="mb-5 flex items-center gap-4">
            <h2 className="font-headline-lg-mobile text-headline-lg-mobile">{copy.workspace.businessProblems}</h2>
            <span className="border border-primary/30 bg-primary/5 px-2 py-0.5 font-label-mono text-label-mono uppercase text-primary">
              {copy.common.comingSoon}
            </span>
            <div className="h-px flex-1 bg-outline-variant/60" />
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {business.map((item) => (
              <div key={item} className="ice-card flex cursor-not-allowed flex-col p-5 opacity-70">
                <div className="mb-4 flex h-24 items-center justify-center border border-dashed border-outline-variant/60 font-label-caps text-label-caps uppercase tracking-widest text-on-surface-variant/50">
                  <Sym name="lock" className="text-[28px]" />
                </div>
                <div className="font-label-mono text-label-mono uppercase text-on-surface-variant">{item}</div>
                <div className="mt-1 text-sm text-on-surface-variant/70">{copy.workspace.realWorldScenarios}</div>
                <div className="mt-4 border-t border-outline-variant/40 pt-3 font-label-mono text-label-mono uppercase text-on-surface-variant/50">
                  {copy.common.locked}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
