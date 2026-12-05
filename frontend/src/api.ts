export type Role = "Admin" | "User" | "ProtectedCenter";
export type Account = {
  id?: string;
  _id?: string;
  displayName: string;
  email?: string;
  role: Role;
  language?: string;
  status?: string;
  createdAt?: string;
  notificationPreferences?: { email?: boolean };
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "safecircle.access-token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

type RequestOptions = Omit<RequestInit, "body"> & { body?: unknown; auth?: boolean };

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  const token = tokenStore.get();
  if (options.auth !== false && token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach SafeCircle. Check your connection and API server.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload?.error === "string" ? payload.error : `Request failed (${response.status})`;
    if (response.status === 401 && options.auth !== false) {
      tokenStore.clear();
      window.dispatchEvent(new Event("safecircle:unauthorized"));
    }
    throw new ApiError(response.status, message);
  }
  return payload as T;
}

export const api = {
  auth: {
    login: (body: { email: string; password: string; otp?: string }) => request<{ token: string; user: Account }>("/auth/login", { method: "POST", body, auth: false }),
    register: (body: Record<string, unknown>) => request<{ message: string; user: Account }>("/auth/register", { method: "POST", body, auth: false }),
    logout: (token?: string) => request<{ message: string }>("/auth/logout", {
      method: "POST",
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    }),
    me: async () => {
      const result = await request<{ user: Account }>("/auth/me");
      return { user: { ...result.user, id: result.user.id || result.user._id } };
    },
  },
  resources: (kind: "stories" | "courses" | "scenarios", query = "") => request<{ items: Resource[] }>(`/${kind}${query}`),
  resource: (kind: "stories" | "courses" | "scenarios", id: string) => request<{ resource: Resource }>(`/${kind}/${encodeURIComponent(id)}`),
  campaigns: () => request<{ campaigns: Campaign[] }>("/campaigns"),
  joinCampaign: (id: string) => request<{ message: string; participantCount: number }>(`/campaigns/${encodeURIComponent(id)}/join`, { method: "POST" }),
  services: (query = "") => request<{ services: ServiceListing[] }>(`/services${query}`, { auth: false }),
  service: (id: string) => request<{ service: ServiceListing }>(`/services/${encodeURIComponent(id)}`, { auth: false }),
  events: () => request<{ events: CoffeeTalkEvent[] }>("/coffee-talk/events", { auth: false }),
  joinEvent: (id: string) => request<{ message: string; participantCount: number }>(`/coffee-talk/events/${encodeURIComponent(id)}/join`, { method: "POST" }),
  herVoice: (body: { messages: { role: "user" | "assistant"; content: string }[]; page?: string }) => request<{ answer: string; sources: { id: string; title: string; kind: string; href: string }[]; disclaimer: string }>("/ai/chat", { method: "POST", body, auth: false }),
  completeLesson: (id: string) => request<{ progress: Progress; message: string }>(`/lessons/${encodeURIComponent(id)}/complete`, { method: "POST", body: {} }),
  submitQuiz: (id: string, answers: number[]) => request<{ score: number; passed: boolean; explanations: (string | null)[]; progress: Progress }>(`/quizzes/${encodeURIComponent(id)}/submit`, { method: "POST", body: { answers } }),
  attemptScenario: (id: string, choices: number[]) => request<{ progress: Progress; feedback: (string | null)[]; summary: string | null }>(`/scenarios/${encodeURIComponent(id)}/attempts`, { method: "POST", body: { choices } }),
  user: {
    progress: () => request<{ progress: Progress[] }>("/users/me/progress"),
    coins: () => request<{ balance: number; history: CoinTransaction[] }>("/users/me/hercoins"),
    update: (body: Record<string, unknown>) => request<{ user: Account }>("/users/me", { method: "PATCH", body }),
  },
  center: {
    get: () => request<{ center: ProtectedCenter | null }>("/protected-centers/me"),
    update: (body: Record<string, unknown>) => request<{ center: ProtectedCenter; message: string }>("/protected-centers/me", { method: "PATCH", body }),
    services: () => request<{ services: ServiceListing[] }>("/protected-centers/me/services"),
    createService: (body: Record<string, unknown>) => request<{ service: ServiceListing }>("/protected-centers/me/services", { method: "POST", body }),
    updateService: (id: string, body: Record<string, unknown>) => request<{ service: ServiceListing; message: string }>(`/protected-centers/me/services/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    events: () => request<{ events: CoffeeTalkEvent[] }>("/protected-centers/me/events"),
    createEvent: (body: Record<string, unknown>) => request<{ event: CoffeeTalkEvent; message: string }>("/coffee-talk/events", { method: "POST", body }),
    updateEvent: (id: string, body: Record<string, unknown>) => request<{ event: CoffeeTalkEvent; message: string }>(`/coffee-talk/events/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    createCampaign: (body: Record<string, unknown>) => request<{ campaign: Campaign; message: string }>("/protected-centers/me/campaigns", { method: "POST", body }),
  },
  admin: {
    dashboard: () => request<AdminDashboard>("/admin/dashboard"),
    queue: () => request<ReviewQueue>("/admin/review-queue"),
    centers: (status: string) => request<{ centers: ProtectedCenter[] }>(`/admin/protected-centers?status=${encodeURIComponent(status)}`),
    centerStatus: (id: string, status: string) => request<{ center: ProtectedCenter }>(`/admin/protected-centers/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } }),
    review: (type: string, id: string, status: string) => request<{ item: Record<string, unknown> }>(`/admin/review/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } }),
    users: (page = 1) => request<{ users: Account[]; page: number }>(`/admin/users?page=${page}`),
    userStatus: (id: string, status: string) => request<{ user: Account }>(`/admin/users/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } }),
    rules: () => request<{ rules: HerCoinRule[] }>("/admin/hercoins/rules"),
    updateRule: (activity: string, body: { points: number; enabled: boolean }) => request<{ rule: HerCoinRule }>(`/admin/hercoins/rules/${encodeURIComponent(activity)}`, { method: "PUT", body }),
    audit: (page = 1) => request<{ entries: AuditEntry[] }>(`/admin/audit-log?page=${page}`),
    createResource: (kind: string, body: Record<string, unknown>) => request<{ resource: Resource }>(`/admin/resources/${encodeURIComponent(kind)}`, { method: "POST", body }),
    updateResource: (id: string, body: Record<string, unknown>) => request<{ resource: Resource }>(`/admin/resources/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    createCampaign: (body: Record<string, unknown>) => request<{ campaign: Campaign }>("/admin/campaigns", { method: "POST", body }),
  },
};

export type Resource = { _id: string; title: string; kind: string; language: string; topic: string; description?: string; content: Record<string, any>; status?: string; isDemo?: boolean };
export type Campaign = { _id: string; title: string; description?: string; tasks?: string[]; startsAt?: string; endsAt?: string; status?: string; participants?: string[]; isDemo?: boolean; sourceUrl?: string };
export type ServiceListing = { _id: string; name: string; type: string; description?: string; location?: { region?: string; city?: string; address?: string }; languages?: string[]; contact?: string; hours?: string; status?: string; isDemo?: boolean; center?: { name: string; type: string; isDemo?: boolean; locations?: { region?: string; city?: string }[]; verifiedAt?: string; nextReviewAt?: string } };
export type CoffeeTalkEvent = { _id: string; title: string; topic?: string; language?: string; startsAt: string; format?: string; facilitator?: string; questions?: string[]; status?: string; attendanceCount?: number; feedbackCount?: number; isDemo?: boolean };
export type Progress = { _id: string; activity: string; completedAt: string; score?: number; resource?: { _id?: string; title?: string; kind?: string; topic?: string } };
export type CoinTransaction = { _id: string; activity: string; activityRef: string; points: number; createdAt: string };
export type ProtectedCenter = { _id: string; name: string; type: string; description?: string; contacts?: { label: string; value: string }[]; locations?: { region: string; city: string; address?: string }[]; languages?: string[]; status: string; owner?: Account; createdAt?: string; nextReviewAt?: string };
export type HerCoinRule = { _id: string; activity: string; points: number; enabled: boolean };
export type AuditEntry = { _id: string; actor?: { displayName: string }; action: string; targetType: string; targetId?: string; createdAt: string };
export type AdminDashboard = { users: number; pendingCenters: number; publishedResources: number; publishedCampaigns: number; publishedCoffeeTalkEvents: number };
export type ReviewQueue = { centers: ProtectedCenter[]; services: ServiceListing[]; campaigns: Campaign[]; events: CoffeeTalkEvent[]; resources: Resource[] };
