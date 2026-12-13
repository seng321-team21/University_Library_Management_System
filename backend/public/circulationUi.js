const dueDateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul',
});

const eligibilityMessages = new Map([
  ['LOAN_LIMIT_REACHED', 'The member has reached their loan limit.'],
  ['UNPAID_FINES', 'The member has unpaid fines that block checkout.'],
  ['OVERDUE_LOANS', 'The member has overdue loans that block checkout.'],
]);

export async function requestJson(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('Could not reach the library service.');
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && body?.code === 'AUTHENTICATION_REQUIRED') {
      throw new Error('Sign in to the library to continue.');
    }
    if (body?.code === 'ROUTE_NOT_FOUND') throw new Error('This library service is currently unavailable.');
    if (response.status === 403
        && (eligibilityMessages.has(body?.code) || ['MEMBER_INELIGIBLE', 'MEMBER_BLOCKED'].includes(body?.code))) {
      const codes = Array.isArray(body.reasons) ? [body.code, ...body.reasons] : [body.code];
      const messages = [...new Set(codes)].map((code) => eligibilityMessages.get(code)).filter(Boolean);
      throw new Error(messages.join(' ') || body.detail || 'The member is ineligible for this operation.');
    }
    throw new Error(typeof body?.detail === 'string' && body.detail ? body.detail : 'The library service could not complete the request.');
  }
  if (!body || typeof body !== 'object') throw new Error('The library service returned an unexpected response.');
  return body;
}

export function formatDueDate(value) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new Error('The service returned an invalid due date.');
  }
  return dueDateFormat.format(new Date(value));
}

export function formatKurus(amount) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('The service returned an invalid fine amount.');
  const remainder = amount % 100;
  const lira = (amount - remainder) / 100;
  return `TRY ${lira.toLocaleString('en-GB')}.${String(remainder).padStart(2, '0')}`;
}
