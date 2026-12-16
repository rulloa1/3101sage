// Desk Assistant voice for browsers that can't listen on their own (Firefox,
// some tablets): the dashboard records a few seconds of the desk mic and posts
// the audio here with the staff key. Whisper on Workers AI turns it into text.
// The audio and the text are not stored or logged.

export const TRANSCRIBE_MODEL = '@cf/openai/whisper-large-v3-turbo';
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

function toBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

export async function handleTranscribe(request, env, json) {
    if (!env.AI) return json({ error: 'Workers AI binding (AI) is not configured' }, 503);
    const declared = Number(request.headers.get('Content-Length') || 0);
    if (declared > MAX_AUDIO_BYTES) return json({ error: 'Recording is too long. Keep it under a few seconds.' }, 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length === 0) return json({ error: 'No audio received.' }, 400);
    if (bytes.length > MAX_AUDIO_BYTES) return json({ error: 'Recording is too long. Keep it under a few seconds.' }, 413);
    const lang = new URL(request.url).searchParams.get('lang') === 'es' ? 'es' : 'en';
    try {
        const result = await env.AI.run(TRANSCRIBE_MODEL, { audio: toBase64(bytes), language: lang });
        return json({ text: String((result && result.text) || '').trim().slice(0, 600) });
    } catch (e) {
        return json({ error: 'The speech service is busy. Try again or type it.' }, 502);
    }
}
