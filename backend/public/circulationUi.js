import { getLanguage, getLocale, messages, translate } from './i18n.js';

const eligibilityCodes = new Set(['LOAN_LIMIT_REACHED', 'UNPAID_FINES', 'OVERDUE_LOANS']);

export class UiError extends Error {
  constructor(keys) {
    const list = Array.isArray(keys) ? keys : [keys];
    super(list.map((key) => translate(key)).join(' '));
    this.name = 'UiError';
    this.keys = list;
  }
}

export function errorText(error) {
  // Resolve on render, so an already visible error also changes language.
  if (error instanceof UiError) return error.keys.map((key) => translate(key)).join(' ');
  return translate('error.generic');
}

export function problemError(status, body) {
  const code = body?.code;
  if (status === 403 && (eligibilityCodes.has(code) || ['MEMBER_INELIGIBLE', 'MEMBER_BLOCKED'].includes(code))) {
    const reasons = Array.isArray(body.reasons) ? [code, ...body.reasons] : [code];
    const known = [...new Set(reasons)].filter((reason) => eligibilityCodes.has(reason));
    if (known.length) return new UiError(known.map((reason) => `error.${reason}`));
  }

  const key = `error.${code}`;
  // The API still returns stable codes and diagnostic details. The UI displays
  // known messages or a localized generic fallback instead of raw server text.
  return new UiError(Object.hasOwn(messages.en, key) ? key : 'error.generic');
}

export async function requestJson(path, options) {
  // Only local API routes and the local demo sign-in are valid destinations.
  // Reject traversal, encoded path separators and external URLs before fetch.
  if (typeof path !== 'string' || !/^\/(?:api\/v1\/[A-Za-z0-9-]+(?:\/[A-Za-z0-9-]+)*|demo\/session)(?:\?[^#\r\n]*)?$/.test(path)) {
    throw new UiError('error.generic');
  }
  let response;
  try {
    response = await fetch(path, { ...options, mode: 'same-origin', redirect: 'error' });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new UiError('error.network');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw problemError(response.status, body);
  if (!body || typeof body !== 'object') throw new UiError('error.unexpected');
  return body;
}

export function formatDueDate(value, locale = getLocale()) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new UiError('error.invalidDueDate');
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul',
  }).format(new Date(value));
}

// Split whole lira and kuruş rather than converting the amount to a float.
export function formatKurus(amount, lang = getLanguage()) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new UiError('error.invalidFine');
  const remainder = amount % 100;
  const lira = (amount - remainder) / 100;
  const fraction = String(remainder).padStart(2, '0');
  return lang === 'tr'
    ? `${lira.toLocaleString('tr-TR')},${fraction} TL`
    : `TRY ${lira.toLocaleString('en-GB')}.${fraction}`;
}

export function statusLabel(kind, status) {
  const key = `${kind}.${status}`;
  return translate(Object.hasOwn(messages.en, key) ? key : 'status.unknown');
}
