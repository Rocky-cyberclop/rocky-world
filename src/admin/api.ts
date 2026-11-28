// Small client for the backend. Same origin: /api is forwarded to the backend
// (by Vite in dev, by the Cloudflare Worker in production), so the login cookie just works.

export type LookupKind = 'LEVEL' | 'STAGE' | 'RESULT' | 'SOURCE';
export interface Lookup {
  id: number;
  kind: LookupKind;
  value: string;
  sortOrder: number;
}
export type Lookups = Record<LookupKind, Lookup[]>;

export interface Company {
  id: number;
  name: string;
  isBlacklisted: boolean;
  note: string | null;
  _count?: { applications: number };
}

export interface Application {
  id: number;
  companyId: number | null;
  company: Company | null;
  jobTitle: string;
  link: string | null;
  source: string | null;
  level: string | null;
  stage: string;
  result: string;
  appliedAt: string | null;
  note: string | null;
  refCode: string | null;
  createdAt: string;
  updatedAt: string;
  warnings?: string[];
}

export interface StageEvent {
  id: number;
  stage: string;
  result: string;
  at: string;
  note: string | null;
}

export interface Visit {
  id: number;
  at: string;
  path: string;
  country: string | null;
  device: string | null;
  events: { id: number; name: string; at: string }[];
}

export interface ApplicationDetail extends Application {
  events: StageEvent[];
  visits: Visit[];
  _count: { visits: number };
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Stats {
  total: number;
  stale: { days: number; count: number };
  byStage: { value: string; count: number }[];
  byResult: { value: string; count: number }[];
  bySource: { value: string; count: number }[];
}

/** Fields of the add/edit form. Empty string = no value. */
export interface ApplicationInput {
  companyName: string;
  jobTitle: string;
  link: string;
  source: string;
  level: string;
  stage: string;
  result: string;
  appliedAt: string;
  note: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Called when the session expired (401 on a protected call). */
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

async function request<T>(path: string, init: { method?: string; body?: unknown; quiet401?: boolean } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  const data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && !init.quiet401) onUnauthorized();
    const message = Array.isArray(data?.message) ? data.message.join(', ') : (data?.message ?? res.statusText);
    if (res.status === 429) throw new ApiError(429, 'Too many tries. Wait 15 minutes and try again.');
    if (res.status === 404 && !data) throw new ApiError(404, 'The API is not available on this address.');
    throw new ApiError(res.status, message || `Error ${res.status}`);
  }
  return data as T;
}

const query = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') q.set(key, String(value));
  const s = q.toString();
  return s ? `?${s}` : '';
};

/** Turns form strings into the API shape: "" → omitted on create, null on update. */
function toBody(input: Partial<ApplicationInput>, clearEmpty: boolean) {
  const body: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (value === '') {
      if (clearEmpty && key !== 'jobTitle' && key !== 'stage' && key !== 'result') body[key] = null;
    } else body[key] = value;
  }
  return body;
}

export const api = {
  me: () => request<{ admin: true }>('/auth/me', { quiet401: true }),
  login: (password: string) => request<{ ok: true }>('/auth/login', { method: 'POST', body: { password }, quiet401: true }),
  logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST', quiet401: true }),

  applications: (params: Record<string, string | number | undefined>) =>
    request<Page<Application>>(`/admin/applications${query(params)}`),
  stats: () => request<Stats>('/admin/applications/stats'),
  application: (id: number) => request<ApplicationDetail>(`/admin/applications/${id}`),
  createApplication: (input: ApplicationInput) =>
    request<Application>('/admin/applications', { method: 'POST', body: toBody(input, false) }),
  updateApplication: (id: number, input: Partial<ApplicationInput> & { eventNote?: string }) =>
    request<Application>(`/admin/applications/${id}`, { method: 'PATCH', body: toBody(input, true) }),
  deleteApplication: (id: number) => request<{ ok: true }>(`/admin/applications/${id}`, { method: 'DELETE' }),

  lookups: () => request<Lookups>('/admin/lookups'),
  createLookup: (kind: LookupKind, value: string) =>
    request<Lookup>('/admin/lookups', { method: 'POST', body: { kind, value, sortOrder: 50 } }),
  deleteLookup: (id: number) => request<{ ok: true }>(`/admin/lookups/${id}`, { method: 'DELETE' }),

  companies: () => request<Company[]>('/admin/companies'),
  createCompany: (name: string, isBlacklisted: boolean) =>
    request<Company>('/admin/companies', { method: 'POST', body: { name, isBlacklisted } }),
  updateCompany: (id: number, data: { name?: string; isBlacklisted?: boolean }) =>
    request<Company>(`/admin/companies/${id}`, { method: 'PATCH', body: data }),
  deleteCompany: (id: number) => request<{ ok: true }>(`/admin/companies/${id}`, { method: 'DELETE' }),
};
