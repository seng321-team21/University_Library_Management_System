import { bindText, clearText, initLocalization, translate as t } from './i18n.js';
import { errorText, requestJson, UiError } from './circulationUi.js';

initLocalization();
const form = document.getElementById('sign-in');
const status = document.getElementById('session-status');
const signIn = form.querySelector('button');
const signOut = document.getElementById('sign-out');
const next = document.getElementById('continue');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (signIn.disabled) return;
  const restoreFocus = document.activeElement === signIn;
  signIn.disabled = true;
  signOut.disabled = true;
  next.hidden = true;
  clearText(next);
  const { account, credential } = Object.fromEntries(new FormData(form));
  form.elements.credential.value = '';
  try {
    const session = await requestJson('/demo/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: account.trim(), credential: credential.trim() }),
    });
    bindText(status, () => t('demo.signedIn', { id: session.id }));
    const destination = {
      LIBRARIAN: ['/circulation.html', 'demo.openCirculation'],
      STUDENT: ['/dashboard.html', 'demo.openDashboard'],
      ACADEMIC_STAFF: ['/dashboard.html', 'demo.openDashboard'],
    }[session.role];
    if (destination) {
      next.href = destination[0];
      bindText(next, () => t(destination[1]));
      next.hidden = false;
    }
  } catch (error) {
    bindText(status, () => errorText(error));
  } finally {
    signIn.disabled = false;
    signOut.disabled = false;
    if (restoreFocus && document.activeElement === document.body) {
      (next.hidden ? form.elements.credential : next).focus();
    }
  }
});

signOut.addEventListener('click', async () => {
  const restoreFocus = document.activeElement === signOut;
  signIn.disabled = true;
  signOut.disabled = true;
  try {
    const response = await fetch('/demo/session', { method: 'DELETE' });
    if (response.status !== 204) throw new UiError('error.signOut');
    next.hidden = true;
    clearText(next);
    bindText(status, () => t('demo.signedOut'));
  } catch (error) {
    bindText(status, () => errorText(error));
  } finally {
    signIn.disabled = false;
    signOut.disabled = false;
    if (restoreFocus && document.activeElement === document.body) form.elements.account.focus();
  }
});

signIn.disabled = false;
signOut.disabled = false;
