import { sendArrivalAlert } from './alert.js';

const actions = document.getElementById('actions');
const arriveButton = document.getElementById('arrive');
const arriveLabel = document.getElementById('arrive-label');
const arriveIcon = document.getElementById('arrive-icon');
const spinner = document.getElementById('arrive-spinner');
const reassure = document.getElementById('reassure');
const confirmed = document.getElementById('confirmed');
const confirmedTitle = document.getElementById('confirmed-title');
const confirmedCopy = document.getElementById('confirmed-copy');
const confirmedEscalate = document.getElementById('confirmed-escalate');
const confirmedIconServer = document.getElementById('confirmed-icon-server');
const confirmedIconWhatsApp = document.getElementById('confirmed-icon-whatsapp');
const confirmedRowsServer = document.getElementById('confirmed-rows-server');
const confirmedRowsWhatsApp = document.getElementById('confirmed-rows-whatsapp');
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

/**
 * Say what actually happened, per channel the alert reports.
 * "server" = the Worker took the ping, so both numbers have it. "whatsapp" =
 * a tab was opened and the message is written on the guest's phone; it leaves
 * only when they press Send, and nothing tells us whether WhatsApp handled the
 * hand-off or a browser showed a download page instead. So that copy claims
 * only what is true — the message is written, not sent — and points at the call
 * buttons for the case we cannot see.
 */
function renderConfirmed(channel) {
  const onWhatsApp = channel === 'whatsapp';
  for (const el of [confirmedTitle, confirmedCopy, confirmedEscalate]) {
    el.textContent = onWhatsApp ? el.dataset.whatsapp : el.dataset.server;
  }
  confirmedIconServer.hidden = onWhatsApp;
  confirmedIconWhatsApp.hidden = !onWhatsApp;
  confirmedRowsServer.hidden = onWhatsApp;
  confirmedRowsWhatsApp.hidden = !onWhatsApp;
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

  // Something opened or was delivered → confirmation, worded for that channel.
  // The browser refused to open anything → call buttons, so the guest is never
  // told a ping happened when it did not.
  if (result.ok) {
    renderConfirmed(result.channel);
    showPanel(confirmed, confirmedTitle);
    return;
  }
  showPanel(fallback, fallbackTitle);
});
