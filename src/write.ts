// Sends Add Spend / Adjust Limit to /api/write. Returns an error message for the person, or null on success.

const PIN_KEY = 'daymark_pin';
const MESSAGES: Record<string, string> = {
  pin_required: 'Enter your PIN to save changes.',
  wrong_pin: 'That PIN is not right.',
  invalid: 'Please check the numbers and try again.',
  not_configured: 'The app is not connected to your Sheet yet.',
  upstream_rejected: 'Your Google script did not accept this. Make sure you deployed the latest version.',
  upstream_unreachable: 'Could not reach your Google script. Please try again.',
};

export const savedPin = () => {
  try {
    return localStorage.getItem(PIN_KEY) ?? '';
  } catch {
    return '';
  }
};

export async function write(payload: Record<string, unknown>, pin: string): Promise<{ error: string | null; needsPin: boolean }> {
  try {
    const res = await fetch('/api/write', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(pin ? { 'x-pin': pin } : {}) },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) {
      try {
        if (pin) localStorage.setItem(PIN_KEY, pin);
      } catch {
        /* storage may be blocked: the PIN is then asked again next time */
      }
      return { error: null, needsPin: false };
    }
    const code = data.error ?? '';
    return { error: MESSAGES[code] ?? 'Something went wrong. Please try again.', needsPin: code === 'pin_required' || code === 'wrong_pin' };
  } catch {
    return { error: 'No connection. Please try again.', needsPin: false };
  }
}
