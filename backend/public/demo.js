import { requestJson } from './circulationUi.js';

const form = document.getElementById('sign-in');
const status = document.getElementById('session-status');
const signIn = form.querySelector('button');
const signOut = document.getElementById('sign-out');
const next = document.getElementById('continue');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const restoreFocus = document.activeElement === signIn;
  signIn.disabled = true;
  signOut.disabled = true;
  next.hidden = true;
  const { account, credential } = Object.fromEntries(new FormData(form));
  form.elements.credential.value = '';
  try {
    const session = await requestJson('/demo/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: account.trim(), credential: credential.trim() }),
    });
    status.textContent = `Signed in as ${session.id}.`;
    const destination = {
      LIBRARIAN: ['/circulation.html', 'Open circulation desk'],
      STUDENT: ['/dashboard.html', 'Open member dashboard'],
      ACADEMIC_STAFF: ['/dashboard.html', 'Open member dashboard'],
    }[session.role];
    if (destination) {
      [next.href, next.textContent] = destination;
      next.hidden = false;
    }
  } catch (error) {
    status.textContent = error.message;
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
    if (response.status !== 204) throw new Error('Sign-out is currently unavailable.');
    next.hidden = true;
    status.textContent = 'Signed out.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    signIn.disabled = false;
    signOut.disabled = false;
    if (restoreFocus && document.activeElement === document.body) form.elements.account.focus();
  }
});

signIn.disabled = false;
signOut.disabled = false;
