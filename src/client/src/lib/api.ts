import type { ProblemDetails } from '../types';

const TOKEN_KEY = 'mrb_access_token';
const EXPIRES_KEY = 'mrb_expires_at';

export class ApiError extends Error {
  status: number;
  problem?: ProblemDetails;
  details: string[];

  constructor(status: number, message: string, problem?: ProblemDetails, details: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiresAt = localStorage.getItem(EXPIRES_KEY);
  if (!token) return null;
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    clearStoredToken();
    return null;
  }
  return token;
}

export function setStoredToken(token: string, expiresAtUtc?: string): void {
  localStorage.setItem(TOKEN_KEY, token);
  if (expiresAtUtc) {
    localStorage.setItem(EXPIRES_KEY, expiresAtUtc);
  } else {
    localStorage.removeItem(EXPIRES_KEY);
  }
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_KEY);
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function extractErrorDetails(problem?: ProblemDetails): string[] {
  if (!problem?.errors) return [];
  if (Array.isArray(problem.errors)) return problem.errors;
  return Object.values(problem.errors).flat();
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Перевірте коректність введених даних.';
    case 401:
      return 'Невірний email або пароль, або сесія завершилась.';
    case 403:
      return 'У вас недостатньо прав для цієї дії.';
    case 404:
      return 'Запитаний ресурс не знайдено.';
    case 409:
      return 'Цей слот щойно забронював хтось інший.';
    default:
      return 'Сталася помилка під час запиту до сервера.';
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  { skipAuthRedirect = false } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getStoredToken();

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (response.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
    unauthorizedHandler();
  }

  if (!response.ok) {
    let problem: ProblemDetails | undefined;
    try {
      problem = (await response.json()) as ProblemDetails;
    } catch {
      problem = undefined;
    }

    const details = extractErrorDetails(problem);
    const message =
      response.status === 409
        ? problem?.title?.includes('modified')
          ? 'Бронювання щойно змінив інший користувач. Оновіть сторінку.'
          : 'Цей час уже зайнятий — оберіть інший слот.'
        : problem?.detail || problem?.title || defaultMessageForStatus(response.status);

    throw new ApiError(response.status, message, problem, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
