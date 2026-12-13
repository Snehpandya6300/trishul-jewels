/** Shared passcode gate. One passcode for the whole app, stored in an httpOnly cookie. */

export const GATE_COOKIE = "tj_gate";

/** Set APP_PASSCODE on the host (Vercel) and redeploy to change the passcode. */
export const GATE_PASSCODE = (process.env.APP_PASSCODE ?? "").trim() || "trishul2026";

export function passcodeMatches(input: string): boolean {
  return input.trim() === GATE_PASSCODE;
}

/** Cookie value derived from the passcode, so the cookie never holds the passcode itself. */
export async function gateToken(): Promise<string> {
  const data = new TextEncoder().encode(`trishul-jewels:${GATE_PASSCODE}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
