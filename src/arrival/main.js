import { sendArrivalAlert } from './alert.js';

const actions = document.getElementById('actions');
const arriveButton = document.getElementById('arrive');
const arriveLabel = document.getElementById('arrive-label');
const arriveIcon = document.getElementById('arrive-icon');
const spinner = document.getElementById('arrive-spinner');
const reassure = document.getElementById('reassure');
const confirmed = document.getElementById('confirmed');
const confirmedTitle = document.getElementById('confirmed-title');
const fallback = document.getElementById('fallback');
const fallbackTitle = fallback.querySelector('h2');

const LABEL_IDLE = 'I’m at the door';
const LABEL_SENDING = 'Sending…';

let busy = false;

function setSending(sending) {
  busy = sending;
  arriveButton.disabled = sending;
  arriveButton.setAttribute('aria-busy', sending ? 'true' : 'false');
  arriveLabel.textContent = sending ? LABEL_SENDING : LABEL_IDLE;
  spinner.hidden = !sending;
  arriveIcon.hidden = sending;
}

function showPanel(panel, title) {
  // Swapped in place: no reload, no URL change, so a refresh cannot re-send.
  actions.hidden = true;
  reassure.hidden = true;
  panel.hidden = false;
  title.focus({ preventScroll: true });
  panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

arriveButton.addEventListener('click', async () => {
  if (busy) return;
  setSending(true);

  let result;
  try {
    result = await sendArrivalAlert();
  } catch {
    result = { ok: false, channel: 'none' };
  }

  setSending(false);

  // Delivered (Worker accepted the ping, or WhatsApp opened in a new tab with
  // the message written) → confirmation. The browser refused to open anything
  // → call buttons, so the guest is never told a ping happened when it did not.
  if (result.ok) {
    showPanel(confirmed, confirmedTitle);
    return;
  }
  showPanel(fallback, fallbackTitle);
});
