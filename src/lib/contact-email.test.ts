import { afterEach, describe, expect, it, vi } from "vitest";

import { buildFormSubmitPayload, buildMailtoFallbackUrl, sendContactEmail } from "./contact-email";

const sample = {
  name: "Alex",
  email: "alex@example.com",
  subject: "Collaboration idea",
  message: "Would love to collaborate on an AI project together!",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("contact-email", () => {
  it("builds a clean FormSubmit payload with reply-to and table template", () => {
    const payload = buildFormSubmitPayload(sample);
    expect(payload).toEqual({
      name: "Alex",
      email: "alex@example.com",
      subject: "Collaboration idea",
      message: "Would love to collaborate on an AI project together!",
      _subject: "Portfolio Inquiry: Collaboration idea",
      _replyto: "alex@example.com",
      _template: "table",
      _captcha: "false",
      _honey: "",
    });
  });

  it("builds a properly encoded mailto fallback URL", () => {
    const url = buildMailtoFallbackUrl("abhinivesh437@gmail.com", sample);
    expect(url.startsWith("mailto:abhinivesh437@gmail.com?subject=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("Collaboration idea");
    expect(decodeURIComponent(url)).toContain("alex@example.com");
  });

  it("returns ok when FormSubmit confirms delivery", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ success: "true", message: "Sent" }), { status: 200 }),
    );
    const res = await sendContactEmail("abhinivesh437@gmail.com", sample);
    expect(res).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://formsubmit.co/ajax/abhinivesh437%40gmail.com",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("handles HTTP errors cleanly", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("error", { status: 500 }));
    const res = await sendContactEmail("abhinivesh437@gmail.com", sample);
    expect(res.ok).toBe(false);
  });

  it("fails gracefully when recipient email is empty", async () => {
    const res = await sendContactEmail("  ", sample);
    expect(res.ok).toBe(false);
  });
});
