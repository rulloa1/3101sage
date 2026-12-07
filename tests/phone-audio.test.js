import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upsamplePhoneAudio, PHONE_SAMPLE_RATE, AGENT_SAMPLE_RATE } from '../voice-worker/src/phoneAudio.js';

// Copy of resamplePCM from @cloudflare/voice-twilio 0.1.1, the step that turns
// the agent's 16 kHz speech into the 8 kHz audio Twilio plays to the caller.
function adapterResample(input, fromRate, toRate) {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate;
    const output = new Int16Array(Math.floor(input.length / ratio));
    for (let i = 0; i < output.length; i++) {
        const srcIndex = i * ratio;
        const idx = Math.floor(srcIndex);
        const frac = srcIndex - idx;
        const a = input[idx] ?? 0;
        const b = input[Math.min(idx + 1, input.length - 1)] ?? 0;
        output[i] = Math.round(a + frac * (b - a));
    }
    return output;
}

function speechLike(n) {
    const x = new Int16Array(n);
    for (let i = 0; i < n; i++) {
        x[i] = Math.round(9000 * Math.sin(i * 0.31) + 4000 * Math.sin(i * 2.2) + ((i * 7919) % 2001) - 1000);
    }
    return x;
}

test('the caller hears exactly the 8 kHz samples Deepgram rendered', () => {
    const deepgram = speechLike(8000);
    const toAdapter = new Int16Array(upsamplePhoneAudio(deepgram.buffer.slice(0)));
    assert.equal(toAdapter.length, deepgram.length * 2, 'twice as many samples at 16 kHz');
    const toCaller = adapterResample(toAdapter, AGENT_SAMPLE_RATE, PHONE_SAMPLE_RATE);
    assert.deepEqual(Array.from(toCaller), Array.from(deepgram));
});

test('extreme values do not overflow and odd samples sit between their neighbours', () => {
    const deepgram = Int16Array.from([32767, 32767, -32768, -32768, 0, 32767]);
    const out = new Int16Array(upsamplePhoneAudio(deepgram.buffer.slice(0)));
    assert.deepEqual(Array.from(out), [32767, 32767, 32767, 0, -32768, -32768, -32768, -16384, 0, 16384, 32767, 32767]);
});

test('empty and odd-length audio are handled', () => {
    assert.equal(upsamplePhoneAudio(new ArrayBuffer(0)).byteLength, 0);
    const odd = new Uint8Array([1, 0, 2, 0, 9]).buffer; // two samples and a stray byte
    assert.deepEqual(Array.from(new Int16Array(upsamplePhoneAudio(odd))), [1, 2, 2, 2]);
});
