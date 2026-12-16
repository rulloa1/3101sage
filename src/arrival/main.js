import { sendArrivalAlert } from './alert.js';
import { sendSignIn } from './signin.js';

const introTitle = document.querySelector('.intro h1');
const lede = document.querySelector('.intro .lede');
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
const confirmedPlaceLabel = document.getElementById('confirmed-place-label');
const confirmedPlaceValue = document.getElementById('confirmed-place-value');
const fallback = document.getElementById('fallback');
const fallbackTitle = fallback.querySelector('h2');
const fallbackCopy = document.getElementById('fallback-copy');
const confirmedRowsSignin = document.getElementById('confirmed-rows-signin');
const confirmedSigninValue = document.getElementById('confirmed-signin-value');

const LABEL_SENDING = 'Sending…';

/** Past this, the sign-in send is treated as not sent rather than waited on. */
const SIGNIN_TIMEOUT_MS = 5000;

/**
 * The suite this page is signing in, from a room card's code (?room=106).
 * Only a whole number from 1 to 999 counts: a mangled, hand-typed or missing
 * value leaves every string exactly as the shared front-door page has it.
 */
const suite = (() => {
  const raw = String(new URLSearchParams(window.location.search).get('room') ?? '').trim();
  if (!/^\d{1,3}$/.test(raw)) return null;
  const value = Number(raw);
  return value >= 1 && value <= 999 ? value : null;
})();

function withSuite(text) {
  return text.replace(/\{suite\}/g, String(suite));
}

/**
 * The room wording lives in the HTML beside the front-door wording, in
 * data-room-text / data-room-label / data-room-value, so copy stays in one
 * place and only the suite number is filled in here. With no valid ?room= this
 * touches nothing.
 */
function applySuiteCopy() {
  if (suite === null) return;
  const registrationPreview = document.getElementById('registration-preview');
  if (registrationPreview) registrationPreview.hidden = true;

  for (const el of [introTitle, lede, arriveLabel, fallbackCopy]) {
    if (el?.dataset.roomText) el.textContent = withSuite(el.dataset.roomText);
  }
  if (confirmedPlaceLabel?.dataset.roomLabel) {
    confirmedPlaceLabel.textContent = withSuite(confirmedPlaceLabel.dataset.roomLabel);
  }
  if (confirmedPlaceValue?.dataset.roomValue) {
    confirmedPlaceValue.textContent = withSuite(confirmedPlaceValue.dataset.roomValue);
  }
}

applySuiteCopy();

const LABEL_IDLE = arriveLabel.textContent;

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
 *
 * The server copy has a room variant (data-server-room); the WhatsApp copy is
 * generic and needs none.
 */
function renderConfirmed(channel) {
  const onWhatsApp = channel === 'whatsapp';
  for (const el of [confirmedTitle, confirmedCopy, confirmedEscalate]) {
    const base = onWhatsApp ? el.dataset.whatsapp : el.dataset.server;
    const text = !onWhatsApp && suite !== null && el.dataset.serverRoom ? el.dataset.serverRoom : base;
    el.textContent = suite === null ? text : withSuite(text);
  }
  confirmedIconServer.hidden = onWhatsApp;
  confirmedIconWhatsApp.hidden = !onWhatsApp;
  confirmedRowsServer.hidden = onWhatsApp;
  confirmedRowsWhatsApp.hidden = !onWhatsApp;
}

/**
 * The tap also marks the suite signed in on the desk board, so a guest who
 * never presses Send in WhatsApp still leaves a trace — which is what the card
 * they scanned promises. Shown only when the relay accepted it: that is the one
 * thing this page can observe, so the wording stops there.
 */
function renderSignIn(accepted) {
  if (suite === null || !accepted) return;
  confirmedRowsSignin.hidden = false;
  confirmedSigninValue.textContent = withSuite(confirmedSigninValue.dataset.roomText);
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

  // Sent first and deliberately not awaited yet: opening WhatsApp has to stay
  // inside the tap's gesture, and an await before it makes mobile browsers
  // block the tab. From a room card the suite is recorded on the desk board in
  // parallel with the alert.
  const signIn = suite === null
    ? null
    : Promise.race([
        sendSignIn(suite),
        new Promise((resolve) => setTimeout(() => resolve(false), SIGNIN_TIMEOUT_MS)),
      ]);

  let result;
  try {
    result = await sendArrivalAlert({ room: suite });
  } catch {
    result = { ok: false, channel: 'none' };
  }

  const signedIn = signIn ? await signIn : false;
  setSending(false);

  // Something opened or was delivered → confirmation, worded for that channel.
  // The browser refused to open anything → call buttons, so the guest is never
  // told a ping happened when it did not.
  if (result.ok) {
    renderConfirmed(result.channel);
    renderSignIn(signedIn);
    showPanel(confirmed, confirmedTitle);
    return;
  }
  showPanel(fallback, fallbackTitle);
});
