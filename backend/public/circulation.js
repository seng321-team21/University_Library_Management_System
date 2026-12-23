import { bindText, initLocalization, translate as t } from './i18n.js';
import { errorText, formatDueDate, formatKurus, requestJson, statusLabel, UiError } from './circulationUi.js';

initLocalization();

function bindForm(formId, pendingKey, submit) {
  const form = document.getElementById(formId);
  const button = form.querySelector('button');
  const status = document.getElementById(`${formId}-status`);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    const restoreFocus = document.activeElement === button;
    button.disabled = true;
    status.dataset.state = 'pending';
    bindText(status, () => t(pendingKey));
    try {
      const render = await submit(new FormData(form));
      bindText(status, render);
      status.dataset.state = 'success';
      form.reset();
    } catch (error) {
      bindText(status, () => errorText(error));
      status.dataset.state = 'error';
    } finally {
      button.disabled = false;
      if (restoreFocus && document.activeElement === document.body) form.elements[0].focus();
    }
  });
  button.disabled = false;
}

bindForm('checkout', 'circulation.checkoutPending', async (fields) => {
  const barcode = fields.get('barcode').trim();
  const borrowerId = fields.get('borrowerId').trim();
  if (!barcode || !borrowerId) throw new UiError('error.checkoutFields');

  const { loan } = await requestJson('/api/v1/loans/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ barcode, borrowerId }),
  });
  if (!loan?.id) throw new UiError('error.checkoutResponse');
  return () => t('circulation.checkoutSuccess', { id: loan.id, due: formatDueDate(loan.dueDate) });
});

bindForm('checkin', 'circulation.checkinPending', async (fields) => {
  const loanId = fields.get('loanId').trim();
  if (!loanId) throw new UiError('error.checkinFields');

  const { loan, copyStatus, fine } = await requestJson(`/api/v1/loans/${encodeURIComponent(loanId)}/return`, {
    method: 'PUT',
  });
  if (loan?.status !== 'RETURNED' || !loan.id || !copyStatus) {
    throw new UiError('error.checkinResponse');
  }
  return () => {
    const fineMessage = fine === null ? t('circulation.noFine') : t('circulation.fineAssessed', {
      amount: formatKurus(fine.amountKurus), days: fine.chargeableDays, rate: formatKurus(fine.dailyRateKurus),
    });
    return t('circulation.returnSuccess', { id: loan.id, status: statusLabel('copy', copyStatus), fine: fineMessage });
  };
});
