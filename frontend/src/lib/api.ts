import type {
  ActivityFilters,
  ActivityItem,
  ActivityTypeOption,
  AdminBase,
  AdminDashboard,
  AdminLeadStats,
  AppSettings,
  AuthResponse,
  CallResult,
  Community,
  ExecutorDashboard,
  Lead,
  LeadList,
  LeadPeriod,
  LeadStatus,
  ManagerDashboard,
  ManagerPlan,
  MeResponse,
  Messenger,
  Page,
  PhoneContactList,
  Publication,
  PublicationFilters,
  ReferralLink,
  ReferralOverview,
  Role,
  User,
  UserBrief,
  UserCreatePayload,
  UserDetail,
  UserFilters,
  UserUpdatePayload,
} from "./types";

const apiHost = import.meta.env.VITE_API_HOST as string | undefined;
const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  (apiHost ? `https://${apiHost}/api/v1` : "/api/v1")
).replace(/\/+$/, "");
const TOKEN_KEY = "webrelay.access_token";

let token: string | null = localStorage.getItem(TOKEN_KEY);
let principal: string | null = null;
export function setPrincipal(next: string | null) {
  principal = next;
}

let reauthHandler: (() => Promise<void>) | null = null;
let reauthInFlight: Promise<void> | null = null;

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function setToken(next: string | null): void {
  token = next;
  if (next) localStorage.setItem(TOKEN_KEY, next);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getToken(): string | null {
  return token;
}

export function setReauthHandler(handler: (() => Promise<void>) | null): void {
  reauthHandler = handler;
}

export function extractErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Неизвестная ошибка";
}

function detailMessage(data: unknown, status: number): string {
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg: unknown }).msg);
          }
          return String(item);
        })
        .filter(Boolean);
      if (messages.length) return messages.join("; ");
    }
  }
  if (status === 0) return "Сервер недоступен. Проверьте соединение.";
  if (status === 401) return "Сессия истекла. Откройте приложение заново.";
  if (status === 403) return "Недостаточно прав для этого действия.";
  if (status === 404) return "Данные не найдены.";
  return `Ошибка сервера (${status})`;
}

async function rawRequest<T>(path: string, init: RequestInit): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isForm && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Сервер недоступен. Проверьте соединение.", 0);
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(detailMessage(data, response.status), response.status, data);
  }
  if (init.method && init.method !== "GET" && !path.startsWith("/auth/")) {
    window.dispatchEvent(new Event("relay:write"));
  }
  return data as T;
}

async function request<T>(path: string, init: RequestInit = {}, allowRetry = true): Promise<T> {
  const owner = principal;
  try {
    return await rawRequest<T>(path, init);
  } catch (error) {
    const isAuthCall = path.startsWith("/auth/");
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      allowRetry &&
      !isAuthCall &&
      reauthHandler
    ) {
      if (!reauthInFlight) {
        reauthInFlight = reauthHandler().finally(() => {
          reauthInFlight = null;
        });
      }
      await reauthInFlight;
      if (!token || owner !== principal) throw error;
      return request<T>(path, init, false);
    }
    throw error;
  }
}

function qs(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

function jsonInit(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

export function mediaUrl(path: string | null | undefined): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (/^https?:\/\//i.test(API_BASE)) {
    return new URL(path, API_BASE).toString();
  }
  return path;
}

export const api = {
  // ── Авторизация ────────────────────────────────────────────
  authTelegram(initData: string): Promise<AuthResponse> {
    return request<AuthResponse>("/auth/telegram", jsonInit("POST", { initData }));
  },
  authDev(telegramId: number, secret: string): Promise<AuthResponse> {
    return request<AuthResponse>("/auth/dev", {
      method: "POST",
      headers: { "X-Dev-Secret": secret },
      body: JSON.stringify({ telegram_id: telegramId }),
    });
  },
  me(): Promise<MeResponse> {
    return request<MeResponse>("/me");
  },
  community(): Promise<Community> {
    return request<Community>("/community");
  },
  myActivity(page = 1, pageSize = 20): Promise<Page<ActivityItem>> {
    return request<Page<ActivityItem>>(`/me/activity${qs({ page, page_size: pageSize })}`);
  },

  // ── Дашборды ───────────────────────────────────────────────
  adminDashboard(): Promise<AdminDashboard> {
    return request<AdminDashboard>("/stats/admin");
  },
  executorDashboard(): Promise<ExecutorDashboard> {
    return request<ExecutorDashboard>("/stats/executor");
  },
  managerDashboard(): Promise<ManagerDashboard> {
    return request<ManagerDashboard>("/stats/manager");
  },

  // ── База и лиды ────────────────────────────────────────────
  baseContacts(page = 1, pageSize = 20): Promise<PhoneContactList> {
    return request<PhoneContactList>(`/base${qs({ page, page_size: pageSize })}`);
  },
  baseSummary(): Promise<AdminBase> {
    return request<AdminBase>("/base/summary");
  },
  adminBaseContacts(ownerId: number, page = 1, pageSize = 20): Promise<PhoneContactList> {
    return request<PhoneContactList>(
      `/base${qs({ owner_id: ownerId, page, page_size: pageSize })}`,
    );
  },
  deleteContact(id: number): Promise<{ removed: number }> {
    return request<{ removed: number }>(`/base/${id}`, { method: "DELETE" });
  },
  clearBase(ownerId: number): Promise<{ removed: number }> {
    return request<{ removed: number }>(`/base${qs({ owner_id: ownerId })}`, {
      method: "DELETE",
    });
  },
  saveCallResult(
    contactId: number,
    payload: {
      result: CallResult;
      business_name?: string;
      niche?: string;
      phone?: string;
      note?: string;
      contact_person?: string;
      messenger?: Messenger;
      messenger_contact?: string;
    },
  ): Promise<Lead> {
    return request<Lead>(`/base/${contactId}/result`, jsonInit("POST", payload));
  },
  leads(params: {
    status?: LeadStatus;
    result?: CallResult;
    owner_id?: number;
    period?: LeadPeriod;
    page?: number;
    page_size?: number;
  }): Promise<LeadList> {
    return request<LeadList>(`/leads${qs({ ...params })}`);
  },
  leadManagers(): Promise<UserBrief[]> {
    return request<UserBrief[]>("/leads/managers");
  },
  leadStats(period: LeadPeriod = "week"): Promise<AdminLeadStats> {
    return request<AdminLeadStats>(`/leads/stats${qs({ period })}`);
  },
  setManagerPlan(
    managerId: number,
    payload: { calls?: number | null; demos?: number | null; successes?: number | null },
  ): Promise<ManagerPlan> {
    return request<ManagerPlan>(`/leads/plans/${managerId}`, jsonInit("PATCH", payload));
  },
  setLeadStatus(
    id: number,
    status: LeadStatus,
    deal?: { amount?: number; comment?: string; result?: CallResult },
  ): Promise<Lead> {
    return request<Lead>(
      `/leads/${id}/status`,
      jsonInit("PATCH", {
        status,
        ...(deal?.result ? { result: deal.result } : {}),
        ...(deal?.amount != null ? { deal_amount: deal.amount } : {}),
        ...(deal?.comment !== undefined ? { deal_comment: deal.comment } : {}),
      }),
    );
  },
  setLeadNegotiating(id: number, value: boolean): Promise<Lead> {
    return request<Lead>(`/leads/${id}/negotiating`, jsonInit("PATCH", { value }));
  },
  deleteLead(id: number): Promise<{ removed: number }> {
    return request<{ removed: number }>(`/leads/${id}`, { method: "DELETE" });
  },
  clearLeads(ownerId: number): Promise<{ removed: number }> {
    return request<{ removed: number }>(`/leads${qs({ owner_id: ownerId })}`, {
      method: "DELETE",
    });
  },

  // ── Пользователи (ADMIN) ───────────────────────────────────
  users(filters: UserFilters): Promise<Page<User>> {
    return request<Page<User>>(`/users${qs({ ...filters })}`);
  },
  userDetail(id: number): Promise<UserDetail> {
    return request<UserDetail>(`/users/${id}`);
  },
  createUser(payload: UserCreatePayload): Promise<UserDetail> {
    return request<UserDetail>("/users", jsonInit("POST", payload));
  },
  updateUser(id: number, payload: UserUpdatePayload): Promise<UserDetail> {
    return request<UserDetail>(`/users/${id}`, jsonInit("PATCH", payload));
  },
  deleteUser(id: number): Promise<{ detail: string; ok: boolean }> {
    return request<{ detail: string; ok: boolean }>(`/users/${id}`, { method: "DELETE" });
  },
  userActivity(id: number, page = 1, pageSize = 30): Promise<Page<ActivityItem>> {
    return request<Page<ActivityItem>>(`/users/${id}/activity${qs({ page, page_size: pageSize })}`);
  },
  userInvited(id: number): Promise<User[]> {
    return request<User[]>(`/users/${id}/invited`);
  },
  userPublications(id: number, page = 1, pageSize = 20): Promise<Page<Publication>> {
    return request<Page<Publication>>(`/users/${id}/publications${qs({ page, page_size: pageSize })}`);
  },
  setReferrer(userId: number, referrerId: number | null): Promise<UserDetail> {
    return request<UserDetail>(
      `/users/${userId}/referrer`,
      jsonInit("PUT", { referrer_id: referrerId }),
    );
  },

  // ── Публикации ─────────────────────────────────────────────
  publications(filters: PublicationFilters): Promise<Page<Publication>> {
    return request<Page<Publication>>(`/publications${qs({ ...filters })}`);
  },
  submitPublication(form: FormData): Promise<Publication> {
    return request<Publication>("/publications", { method: "POST", body: form });
  },
  publication(id: number): Promise<Publication> {
    return request<Publication>(`/publications/${id}`);
  },

  // ── Рефералы ───────────────────────────────────────────────
  referralOverview(): Promise<ReferralOverview> {
    return request<ReferralOverview>("/referrals/overview");
  },
  myReferral(): Promise<ReferralOverview> {
    return request<ReferralOverview>("/me/referral");
  },
  referralLinks(): Promise<ReferralLink[]> {
    return request<ReferralLink[]>("/referrals/links");
  },

  // ── Журнал (ADMIN) ─────────────────────────────────────────
  activity(filters: ActivityFilters): Promise<Page<ActivityItem>> {
    return request<Page<ActivityItem>>(`/activity${qs({ ...filters })}`);
  },
  activityTypes(): Promise<ActivityTypeOption[]> {
    return request<ActivityTypeOption[]>("/activity/types");
  },

  // ── Настройки (ADMIN) ──────────────────────────────────────
  settings(): Promise<AppSettings> {
    return request<AppSettings>("/settings");
  },
  updateSettings(referralPercent: number): Promise<AppSettings> {
    return request<AppSettings>("/settings", jsonInit("PUT", { referral_percent: referralPercent }));
  },
};

export type { Role };
