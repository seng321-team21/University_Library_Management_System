import { formatDueDate, formatKurus, requestJson } from './circulationUi.js';

function bindForm(formId, pendingMessage, submit) {
  const form = document.getElementById(formId);
  const button = form.querySelector('button');
  const status = document.getElementById(`${formId}-status`);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    const restoreFocus = document.activeElement === button;
    button.disabled = true;
    status.dataset.state = 'pending';
    status.textContent = pendingMessage;
    try {
      status.textContent = await submit(new FormData(form));
      status.dataset.state = 'success';
      form.reset();
    } catch (error) {
      status.textContent = error.message;
      status.dataset.state = 'error';
    } finally {
      button.disabled = false;
      if (restoreFocus && document.activeElement === document.body) form.elements[0].focus();
    }
  });
  button.disabled = false;
}

bindForm('checkout', 'Checking out…', async (fields) => {
  const barcode = fields.get('barcode').trim();
  const borrowerId = fields.get('borrowerId').trim();
  if (!barcode || !borrowerId) throw new Error('Enter a copy barcode and a borrower ID.');

  const { loan } = await requestJson('/api/v1/loans/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ barcode, borrowerId }),
  });
  if (!loan?.id) throw new Error('The service returned no checkout loan ID.');
  return `Checked out. Loan ${loan.id} is due ${formatDueDate(loan.dueDate)} (Istanbul time). Copy is on loan.`;
});

bindForm('checkin', 'Checking in…', async (fields) => {
  const loanId = fields.get('loanId').trim();
  if (!loanId) throw new Error('Enter a loan ID.');

  const { loan, copyStatus, fine } = await requestJson(`/api/v1/loans/${encodeURIComponent(loanId)}/return`, {
    method: 'PUT',
  });
  if (loan?.status !== 'RETURNED' || !loan.id || !copyStatus) {
    throw new Error('The service did not confirm the return.');
  }
  const copyLabel = copyStatus === 'RESERVED' ? 'held for reservation' : copyStatus.toLowerCase();
  const fineMessage = fine === null ? 'No fine assessed.' : `Overdue fine of ${formatKurus(fine.amountKurus)} assessed (${fine.chargeableDays} chargeable days at ${formatKurus(fine.dailyRateKurus)} per day).`;
  return `Returned loan ${loan.id}. Copy is ${copyLabel}. ${fineMessage}`;
});
