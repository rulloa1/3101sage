// SPEECH FOR THE DESK ASSISTANT
// Listening and talking, with one swappable piece.
//
// 1. Built in (free): the browser's own speech. Chrome, Edge and Safari can
//    turn speech into text (SpeechRecognition), and every modern browser can
//    read text aloud (speechSynthesis). Nothing to sign up for.
// 2. Plug-in (Workers AI): for a browser that can't listen (Firefox, some
//    tablets), the mic is recorded for a few seconds and sent with the staff
//    key to the property Worker's /assistant/transcribe route, which runs
//    Whisper on Cloudflare Workers AI. It is only used when the Worker answers.
// 3. Any other service (a phone line, a paid voice) can replace either piece
//    with setSpeechProvider({ listen, speak }).
//
// Nothing heard is stored or logged here; the text goes straight back to the
// caller.
import { WORKER_BASE, isWorkerConfigured } from '../constants/integrations.js';
import { getStaffKey } from './staffKey.js';

const LANG_TAGS = { en: 'en-US', es: 'es-US' };
const RECORD_MS = 6000;

let provider = null;

/** Replace the built-in listen/speak with another service's. */
export function setSpeechProvider(next) {
    provider = next && (typeof next.listen === 'function' || typeof next.speak === 'function') ? next : null;
}

function recognitionClass() {
    if (typeof window === 'undefined') return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function canRecord() {
    return typeof window !== 'undefined'
        && typeof window.MediaRecorder !== 'undefined'
        && Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

/** 'browser', 'worker', 'provider' or null (typing only). */
export function listeningMode() {
    if (provider && provider.listen) return 'provider';
    if (recognitionClass()) return 'browser';
    if (canRecord() && isWorkerConfigured() && getStaffKey()) return 'worker';
    return null;
}

export function canSpeak() {
    if (provider && provider.speak) return true;
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Listen once. Resolves with the words heard ('' when nothing was said).
 * Returns { promise, stop } so the mic button can end it early.
 */
export function listenOnce({ lang = 'en' } = {}) {
    const mode = listeningMode();
    if (mode === 'provider') return provider.listen({ lang });
    if (mode === 'browser') return listenWithBrowser(lang);
    if (mode === 'worker') return listenWithWorker(lang);
    return { promise: Promise.reject(new Error('This browser cannot listen. Type instead, or use Chrome, Edge or Safari.')), stop() {} };
}

function listenWithBrowser(lang) {
    const Recognition = recognitionClass();
    const rec = new Recognition();
    rec.lang = LANG_TAGS[lang] || LANG_TAGS.en;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    let heard = '';
    const promise = new Promise((resolve, reject) => {
        rec.onresult = (event) => {
            heard = Array.from(event.results).map(result => result[0] && result[0].transcript).filter(Boolean).join(' ');
        };
        rec.onerror = (event) => {
            if (event.error === 'no-speech' || event.error === 'aborted') resolve('');
            else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') reject(new Error('The microphone is blocked. Allow it in the browser to talk to the assistant.'));
            else reject(new Error('I could not hear that. Try again or type it.'));
        };
        rec.onend = () => resolve(heard.trim());
    });
    try {
        rec.start();
    } catch (e) {
        return { promise: Promise.reject(new Error('The microphone is busy. Try again.')), stop() {} };
    }
    return { promise, stop: () => { try { rec.stop(); } catch (e) { /* already stopped */ } } };
}

function listenWithWorker(lang) {
    let recorder = null;
    let stream = null;
    let timer = null;
    const stop = () => {
        clearTimeout(timer);
        if (recorder && recorder.state !== 'inactive') recorder.stop();
    };
    const promise = (async () => {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = [];
        recorder = new window.MediaRecorder(stream);
        recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        const done = new Promise(resolve => { recorder.onstop = resolve; });
        recorder.start();
        timer = setTimeout(stop, RECORD_MS);
        await done;
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (!blob.size) return '';
        return transcribeWithWorker(blob, lang);
    })();
    return { promise, stop };
}

/** Sends recorded audio to the property Worker (Whisper on Workers AI). */
export async function transcribeWithWorker(blob, lang = 'en', { fetchImpl = fetch, base = WORKER_BASE, key = getStaffKey() } = {}) {
    if (!key) throw new Error('Enter the staff key to use voice on this browser.');
    const res = await fetchImpl(`${base}/assistant/transcribe?lang=${lang === 'es' ? 'es' : 'en'}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': blob.type || 'application/octet-stream' },
        body: blob
    });
    if (res.status === 404) throw new Error('Voice on this browser is not switched on yet: the Worker needs to be redeployed.');
    if (res.status === 401) throw new Error('The staff key was not accepted.');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not turn the recording into text.');
    return String(data.text || '').trim();
}

/** Read text aloud. Resolves when finished (or at once if speech is off). */
export function speak(text, { lang = 'en' } = {}) {
    const words = String(text || '').trim();
    if (!words) return Promise.resolve();
    if (provider && provider.speak) return Promise.resolve(provider.speak(words, { lang }));
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return Promise.resolve();
    return new Promise(resolve => {
        const utterance = new window.SpeechSynthesisUtterance(words);
        utterance.lang = LANG_TAGS[lang] || LANG_TAGS.en;
        utterance.rate = 1;
        utterance.onend = resolve;
        utterance.onerror = resolve;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
    });
}

export function stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
