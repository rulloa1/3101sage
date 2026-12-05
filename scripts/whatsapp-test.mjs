// Proves the WhatsApp Cloud API credentials work, before they go into the
// arrival Worker: sends Meta's `hello_world` template and prints Meta's raw
// reply.
//
//   WHATSAPP_ACCESS_TOKEN=... WHATSAPP_TEST_TO=15551234567 npm run whatsapp:test
//   WHATSAPP_ACCESS_TOKEN=... node scripts/whatsapp-test.mjs --to 15551234567 --version v25.0
//
// hello_world has no variables, so it says nothing about the arrival template —
// but it needs no template approval either, which is the point: it tests the
// token and the phone number ID and nothing else.
//
// The token is read from the environment and only ever placed in an
// Authorization header. There is deliberately no --token flag: an argument lands
// in shell history and in `ps`, and the token is never printed here either.

const GRAPH_HOST = 'https://graph.facebook.com';

/** Served until 29 Jul 2028; v21.0 disappears on 21 Jan 2027. */
const DEFAULT_VERSION = 'v25.0';

/** The project's Cloud API test number ID (an identifier, not a secret). */
const DEFAULT_PHONE_NUMBER_ID = '1499387873263873';

const TEST_TEMPLATE = 'hello_world';
const TEST_TEMPLATE_LANG = 'en_US';

/** Meta error codes worth explaining, because the raw JSON does not. */
const HINTS = {
  190: 'The access token is missing, expired or revoked. Tokens from API Setup last 24 hours — use a System User token.',
  100: 'Invalid parameter — usually the phone number ID, or a recipient that is not a plain international number.',
  131030: 'That recipient is not on the allowed list. With a test number, add and verify it in API Setup (up to five numbers).',
  131047: 'No 24-hour customer service window is open, so only an approved template can start the conversation.',
  132000: 'Template name/language mismatch, or the number of parameters does not match the template body.',
  132001: 'That template does not exist for this WhatsApp Business Account. Check the name and language.',
  133010: 'The business phone number is not registered with the Cloud API yet.',
};

function argValue(name) {
  const inline = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);

  const index = process.argv.indexOf(`--${name}`);
  const next = process.argv[index + 1];
  if (index !== -1 && next && !next.startsWith('--')) return next;

  return undefined;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const token = process.env.WHATSAPP_ACCESS_TOKEN;
const phoneNumberId =
  argValue('phone-number-id') || process.env.WHATSAPP_PHONE_NUMBER_ID || DEFAULT_PHONE_NUMBER_ID;
const version = argValue('version') || process.env.GRAPH_VERSION || DEFAULT_VERSION;
const recipientArg = argValue('to') || process.env.WHATSAPP_TEST_TO;

if (!token) {
  fail(
    [
      'WHATSAPP_ACCESS_TOKEN is not set.',
      '',
      'Pass it in the environment, never as an argument:',
      '  WHATSAPP_ACCESS_TOKEN=... WHATSAPP_TEST_TO=15551234567 npm run whatsapp:test',
    ].join('\n'),
  );
}

if (!recipientArg) {
  fail(
    [
      'No recipient. Meta sends to a number in international format, digits only.',
      '',
      '  WHATSAPP_TEST_TO=15551234567 npm run whatsapp:test',
      '  node scripts/whatsapp-test.mjs --to 15551234567',
    ].join('\n'),
  );
}

const recipient = String(recipientArg).replace(/\D/g, '');
if (recipient.length < 8 || recipient.length > 15) {
  fail(`"${recipientArg}" does not look like an international number (8–15 digits, with country code).`);
}

const url = `${GRAPH_HOST}/${version}/${phoneNumberId}/messages`;
const payload = {
  messaging_product: 'whatsapp',
  to: recipient,
  type: 'template',
  template: { name: TEST_TEMPLATE, language: { code: TEST_TEMPLATE_LANG } },
};

console.log(`POST ${url}`);
console.log(`to ${recipient}, template ${TEST_TEMPLATE} (${TEST_TEMPLATE_LANG})`);
console.log('');

let response;
try {
  response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
} catch (error) {
  fail(`Network error reaching Meta: ${error.message}`);
}

const raw = await response.text();
let parsed;
try {
  parsed = JSON.parse(raw);
} catch {
  parsed = undefined;
}

console.log(`HTTP ${response.status}`);

if (response.ok) {
  const id = parsed?.messages?.[0]?.id;
  console.log(id ? `Meta accepted the message (id ${id}).` : raw || '(empty response body)');
  console.log('');
  console.log('Token and phone number ID work.');
  console.log(
    'This says nothing about the arrival template yet — the Worker sends ' +
      '`arrival_alert` with one body parameter, which needs its own approval.',
  );
  process.exit(0);
}

console.error(raw || '(empty response body)');

const code = parsed?.error?.code;
if (code !== undefined && HINTS[code]) console.error(`hint: ${HINTS[code]}`);
process.exit(1);
