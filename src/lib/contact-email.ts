import type { ContactValues } from "./contact-schema";

export type ContactEmailResult = { ok: true } | { ok: false; error: string };

export function buildFormSubmitPayload(values: ContactValues) {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    subject: values.subject.trim(),
    message: values.message.trim(),
    _subject: `Portfolio Inquiry: ${values.subject.trim()}`,
    _replyto: values.email.trim(),
    _template: "table",
    _captcha: "false",
    _honey: "",
  };
}

export function buildMailtoFallbackUrl(recipientEmail: string, values: ContactValues): string {
  const email = recipientEmail.trim();
  const subject = encodeURIComponent(`Portfolio Inquiry: ${values.subject.trim()}`);
  const body = encodeURIComponent(
    `Hi Abhinivesh,\n\n${values.message.trim()}\n\n— ${values.name.trim()} (${values.email.trim()})`,
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

/**
 * Sends contact form submissions directly to the owner's email inbox via
 * FormSubmit.co's CORS-enabled AJAX endpoint (no API key or server secret needed).
 */
export async function sendContactEmail(
  recipientEmail: string,
  values: ContactValues,
): Promise<ContactEmailResult> {
  const recipient = recipientEmail.trim();
  if (!recipient) {
    return { ok: false, error: "Recipient email is not configured." };
  }

  try {
    const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(buildFormSubmitPayload(values)),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return { ok: false, error: `Email service returned HTTP ${response.status}.` };
    }

    const body = (await response.json()) as { success?: boolean | string; message?: string };
    if (body.success === true || body.success === "true") {
      return { ok: true };
    }
    return { ok: false, error: body.message || "Email delivery was not confirmed." };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not reach email service.",
    };
  }
}
