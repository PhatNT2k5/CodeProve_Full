export type AuthUser = {
  id: number;
  full_name: string;
  email: string;
};

export type AuthResponse = {
  user: AuthUser;
  access_token: string;
};

export type ExerciseSummary = {
  id: number;
  num: number;
  code: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  acceptance: number;
  topics: string[];
  level: string;
  solved: boolean;
};

export type LevelGroup = {
  level: string;
  name: string;
  exercises: ExerciseSummary[];
};

export type ExerciseDetail = ExerciseSummary & {
  summary: string;
  language: "python" | "javascript";
  starter: string;
  hint: string;
  tests: string[];
  rubric: string[][];
};

export type AttemptOut = {
  attempt_id: number;
  started_at: string;
};

export type RunCase = {
  name: string;
  passed: boolean;
  stdout: string;
  error: string | null;
};

export type RunResult = {
  passed: number;
  total: number;
  coverage: number;
  cases: RunCase[];
  runtime_error: string | null;
};

export type MentorResponse = {
  reply: string;
  injected_error: boolean;
};

export type HypothesisResponse = {
  correct: boolean;
  note: string;
};

export type SubmitResponse = {
  questions: string[];
};

export type ExplainAnswer = {
  question: string;
  answer: string;
};

export type FeedbackItem = {
  axis: string;
  note: string;
};

export type TimelineItem = {
  step?: string;
  time?: string;
  title: string;
  desc: string;
  active: boolean;
};

export type Report = {
  overall: number;
  tier: string;
  axes: Record<string, number | null>;
  axes_pct: Record<string, number | null>;
  feedback: {
    strengths?: FeedbackItem[];
    risks?: FeedbackItem[];
    per_axis?: Record<string, { score: number; notes: string[] }>;
  };
  integrity_status: "green" | "yellow" | "red";
  timeline: TimelineItem[];
};

export type DashboardOut = {
  kpis: {
    completed: number;
    streak: number;
    avg_score: number;
  };
  radar: Array<{ name: string; value: number }>;
  trend: number[];
  recent: Array<{
    title: string;
    meta: string;
    status: string;
    score: number | null;
    ok: boolean;
  }>;
};

export type EventPayload = {
  type: string;
  ts: number;
  payload?: Record<string, unknown>;
  integrity_flags?: string[];
};

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const TOKEN_KEY = "codeprove_access_token";
const USER_KEY = "codeprove_user";
const LAST_ATTEMPT_KEY = "codeprove_last_attempt_id";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveSession(auth: AuthResponse) {
  window.localStorage.setItem(TOKEN_KEY, auth.access_token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.localStorage.removeItem(LAST_ATTEMPT_KEY);
}

export function saveLastAttemptId(attemptId: number) {
  window.localStorage.setItem(LAST_ATTEMPT_KEY, String(attemptId));
}

export function getLastAttemptId(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(LAST_ATTEMPT_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Content-Type") && rest.body) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getStoredToken();
    if (!token) {
      throw new Error("Missing auth token. Please log in first.");
    }
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: requestHeaders,
  });

  if (response.status === 401) {
    clearSession();
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: string };
      message = body.detail ?? message;
    } catch {
      const text = await response.text();
      if (text) message = text;
    }
    const error = new Error(message) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function signup(input: { full_name: string; email: string; password: string }) {
  return apiRequest<AuthResponse>("/api/auth/signup", {
    method: "POST",
    auth: false,
    body: JSON.stringify(input),
  });
}

export async function login(input: { email: string; password: string }) {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify(input),
  });
}

export async function getMe() {
  return apiRequest<AuthUser>("/api/auth/me");
}

export async function listExercises(level?: string) {
  const query = level ? `?level=${encodeURIComponent(level)}` : "";
  return apiRequest<LevelGroup[]>(`/api/exercises${query}`);
}

export async function getExercise(code: string) {
  return apiRequest<ExerciseDetail>(`/api/exercises/${encodeURIComponent(code)}`);
}

export async function createAttempt(exerciseCode: string) {
  return apiRequest<AttemptOut>("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ exercise_code: exerciseCode }),
  });
}

export async function runAttempt(attemptId: number, sourceCode: string) {
  return apiRequest<RunResult>(`/api/attempts/${attemptId}/run`, {
    method: "POST",
    body: JSON.stringify({ source_code: sourceCode, run_tests: true }),
  });
}

export async function sendEvents(attemptId: number, events: EventPayload[]) {
  return apiRequest<{ ingested: number }>(`/api/attempts/${attemptId}/events`, {
    method: "POST",
    body: JSON.stringify({ events }),
  });
}

export async function judgeHypothesis(attemptId: number, text: string) {
  return apiRequest<HypothesisResponse>(`/api/attempts/${attemptId}/hypothesis`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export async function askMentor(attemptId: number, message: string) {
  return apiRequest<MentorResponse>(`/api/attempts/${attemptId}/mentor`, {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export async function submitAttempt(attemptId: number) {
  return apiRequest<SubmitResponse>(`/api/attempts/${attemptId}/submit`, {
    method: "POST",
  });
}

export async function explainBack(attemptId: number, answers: ExplainAnswer[]) {
  return apiRequest<Report>(`/api/attempts/${attemptId}/explain-back`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
}

export async function getReport(attemptId: number) {
  return apiRequest<Report>(`/api/attempts/${attemptId}/report`);
}

export async function getDashboard() {
  return apiRequest<DashboardOut>("/api/dashboard");
}
