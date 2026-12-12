/**
 * Door PINs must be unpredictable and different for every stay.
 * A PIN that can be worked out from the suite number lets past guests
 * (or anyone who reads this code) back into the room.
 */
const PIN_MIN = 1000;
const PIN_SPAN = 9000; // 1000–9999
const UINT32_RANGE = 0x1_0000_0000;
const REJECT_AT = UINT32_RANGE - (UINT32_RANGE % PIN_SPAN);

export function generateDoorPin(): string {
  const buf = new Uint32Array(1);
  // Rejection sampling keeps every 4-digit PIN equally likely.
  do {
    globalThis.crypto.getRandomValues(buf);
  } while (buf[0] >= REJECT_AT);
  return `${PIN_MIN + (buf[0] % PIN_SPAN)}#`;
}
