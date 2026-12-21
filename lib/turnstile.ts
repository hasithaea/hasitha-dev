const EXPECTED_ACTION = "contact";

export async function verifyTurnstile(token: string, ip?: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not set");
    return false;
  }

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret,
          response: token,
          ...(ip ? { remoteip: ip } : {}),
        }),
        signal: AbortSignal.timeout(5000),
      }
    );
    const data = await res.json();

    if (data.success !== true) return false;
    if (data.action !== EXPECTED_ACTION) {
      console.error("Turnstile action mismatch:", data.action);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Turnstile verification failed:", err);
    return false; // fail closed
  }
}
