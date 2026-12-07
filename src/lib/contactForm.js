// Sends the contact form through Web3Forms.
//
// The free plan only accepts submissions made from the visitor's browser, so
// this must be called client-side. Do not move it behind an API route or
// proxy: Web3Forms answers server-side calls with a 403.

export const CONTACT_ENDPOINT = "https://api.web3forms.com/submit";

const TIMEOUT_MS = 15000;

// Resolves to { ok: true } or { ok: false, reason }, and never throws.
// reason: "rate-limited" (429), "rejected" (Web3Forms refused it),
// "network" (fetch failed, timed out, was aborted or the reply was not JSON).
export async function sendContactMessage(
  { accessKey, subject, name, email, phone, message, requestCallback },
  { signal } = {},
) {
  // One local controller for both the timeout and the caller's signal.
  // AbortSignal.any is missing from Safari before 17.4, which Next still
  // supports, and calling it there would throw instead of resolving.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, TIMEOUT_MS);
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort);

  try {
    const res = await fetch(CONTACT_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        access_key: accessKey,
        subject,
        from_name: "Portfolio contact form",
        name,
        email,
        phone: phone || "",
        message,
        callback_requested: requestCallback ? "Yes" : "No",
      }),
      signal: controller.signal,
    });

    if (res.status === 429) return { ok: false, reason: "rate-limited" };

    // Errors can come back as non-JSON, so parse defensively. The success
    // message sits at json.message or json.body.message, so only the
    // boolean json.success is trusted.
    let json = null;
    try {
      json = await res.json();
    } catch {
      if (res.ok) return { ok: false, reason: "network" };
    }

    if (res.ok && json && json.success === true) return { ok: true };
    return { ok: false, reason: "rejected" };
  } catch {
    return { ok: false, reason: "network" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
