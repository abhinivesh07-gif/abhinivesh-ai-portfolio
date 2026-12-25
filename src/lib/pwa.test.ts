import { describe, expect, it } from "vitest";

import { computeContentFingerprint } from "./pwa";

describe("computeContentFingerprint", () => {
  it("returns identical hex hash for identical content", () => {
    const a = { projects: [{ title: "DermaScan AI" }], resume: "v1.pdf" };
    const b = { projects: [{ title: "DermaScan AI" }], resume: "v1.pdf" };
    expect(computeContentFingerprint(a)).toBe(computeContentFingerprint(b));
    expect(computeContentFingerprint(a)).toMatch(/^[0-9a-f]{8}$/);
  });

  it("changes hash when any portfolio field changes", () => {
    const v1 = { projects: [{ title: "DermaScan AI" }], resume: "v1.pdf" };
    const v2 = { projects: [{ title: "DermaScan AI" }], resume: "v2.pdf" };
    expect(computeContentFingerprint(v1)).not.toBe(computeContentFingerprint(v2));
  });
});
