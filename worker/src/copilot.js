// Desk Copilot: a staff-only assistant on the Workers AI binding the WhatsApp
// booking agent already uses. The dashboard sends a question, a short history
// and an operations snapshot (counts, suite numbers and statuses, policies;
// no guest names, phone numbers or passwords). Nothing is stored here.

export const COPILOT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export const COPILOT_ROLES = {
    desk: 'You help the front-desk agent: check-ins, walk-ins, which ready suite to give a guest, check-outs, guest questions and complaints. Suggest what to say to the guest when useful.',
    housekeeping: 'You help the housekeeping lead: which rooms to clean first (arrivals waiting, longest dirty first), how to split rooms among cleaners, and inspection steps before a room is marked ready.',
    revenue: 'You help the manager with rates and revenue: occupancy, nightly rate ideas, walk-in pricing, long-stay discounts, and the 17% Houston hotel occupancy tax (stays of 30+ nights are exempt).',
    maintenance: 'You help with maintenance: triage of out-of-order rooms, what to check first, when to call a vendor, and how to get a room back to ready safely.'
};

const MAX_QUESTION = 600;
const MAX_HISTORY = 8;
const MAX_HISTORY_ITEM = 800;
const MAX_CONTEXT = 6000;

function clip(value, max) {
    return String(value == null ? '' : value).slice(0, max);
}

export function copilotSystemPrompt(role, context) {
    const focus = COPILOT_ROLES[role] || COPILOT_ROLES.desk;
    return [
        'You are Desk Copilot inside RoomSync, the operations app for an 88-room hotel at 3101 Sage Rd, Houston, TX.',
        focus,
        'Answer in short, practical steps a busy shift worker can act on now. Use plain words. Keep answers under 150 words unless asked for more.',
        'Use only the live data below for facts about rooms and counts. If the data does not say, say you do not know; never invent room numbers, guests, prices or policies.',
        'Never ask for or repeat full ID numbers, card numbers or passwords. Do not give legal or tax-filing advice beyond the stated tax rule; suggest checking with the manager.',
        'Reply in the same language the staff member writes in (English or Spanish).',
        '',
        'LIVE DATA (JSON):',
        clip(typeof context === 'string' ? context : JSON.stringify(context || {}), MAX_CONTEXT)
    ].join('\n');
}

export async function handleCopilot(request, env, json) {
    if (!env.AI) return json({ error: 'Workers AI binding (AI) is not configured' }, 503);
    let body;
    try {
        body = await request.json();
    } catch (e) {
        return json({ error: 'invalid JSON' }, 400);
    }
    const question = clip(body && body.question, MAX_QUESTION).trim();
    if (!question) return json({ error: 'question is required' }, 400);
    const role = Object.prototype.hasOwnProperty.call(COPILOT_ROLES, body.role) ? body.role : 'desk';
    const history = (Array.isArray(body.history) ? body.history : [])
        .slice(-MAX_HISTORY)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({ role: m.role, content: clip(m.content, MAX_HISTORY_ITEM) }));

    const messages = [
        { role: 'system', content: copilotSystemPrompt(role, body.context) },
        ...history,
        { role: 'user', content: question }
    ];
    try {
        const result = await env.AI.run(COPILOT_MODEL, { messages, max_tokens: 450 });
        const answer = String((result && result.response) || '').trim();
        return json({ answer: answer || 'Sorry, I could not come up with an answer. Try asking another way.', role });
    } catch (e) {
        return json({ error: 'The AI service is busy. Try again in a moment.' }, 502);
    }
}
