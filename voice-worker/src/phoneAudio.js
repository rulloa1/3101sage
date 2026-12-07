// CLEAN PHONE AUDIO FOR THE AGENT'S VOICE
//
// A phone line carries 8 kHz audio. @cloudflare/voice-twilio expects the
// agent's speech as 16 kHz PCM and turns it into 8 kHz by keeping every
// second sample, with no low-pass filter first. Any sound above 4 kHz in the
// 16 kHz voice then folds back into the audible band as noise. Measured on
// Aura-2 "asteria", that noise is only ~9-19 dB below the voice on the
// loudest "s", "sh" and "f" frames: the harsh, hissy edge callers hear.
//
// So the agent asks Deepgram for 8 kHz speech (Deepgram filters it properly)
// and this file doubles it to 16 kHz with Deepgram's samples on the even
// positions. The adapter's every-second-sample step then hands exactly
// Deepgram's 8 kHz samples to the caller.

export const PHONE_SAMPLE_RATE = 8000;
export const AGENT_SAMPLE_RATE = 16000;

/**
 * 8 kHz 16-bit PCM -> 16 kHz 16-bit PCM. Even output samples are the input
 * samples unchanged; odd ones are the midpoint to the next sample.
 * @param {ArrayBuffer} pcm8k little-endian signed 16-bit mono
 * @returns {ArrayBuffer}
 */
export function upsamplePhoneAudio(pcm8k) {
    const input = new Int16Array(pcm8k, 0, pcm8k.byteLength >> 1);
    const output = new Int16Array(input.length * 2);
    for (let i = 0; i < input.length; i++) {
        const next = i + 1 < input.length ? input[i + 1] : input[i];
        output[2 * i] = input[i];
        output[2 * i + 1] = Math.round((input[i] + next) / 2);
    }
    return output.buffer;
}
