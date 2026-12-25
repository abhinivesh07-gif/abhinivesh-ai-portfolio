import { describe, expect, it } from "vitest";

import { serializeCertificates } from "./certificate-github.server";
import { certificateInputSchema, certificateResourceUrl, isCertificateResource, moveItem } from "./certificates";

const validCertificate = {
  title: "AI Fundamentals",
  issuer: "IBM SkillsBuild",
  topics: ["AI & ML"],
  date: "Nov 2026",
  image: "https://example.com/certificate.jpg",
  url: "certificate-files/owner/document.pdf",
};

describe("Certificate editor rules", () => {
  it("requires a real title instead of accepting an empty certificate", () => {
    expect(certificateInputSchema.safeParse({ ...validCertificate, title: " " }).success).toBe(false);
    expect(certificateInputSchema.safeParse(validCertificate).success).toBe(true);
  });

  it("accepts only safe public HTTPS, site asset paths, or managed certificate resources", () => {
    expect(isCertificateResource("https://example.com/certificate.pdf")).toBe(true);
    expect(isCertificateResource("/certificates/cisco-intro-cybersecurity.pdf")).toBe(true);
    expect(isCertificateResource("/certificates/cisco-intro-cybersecurity.jpg")).toBe(true);
    expect(isCertificateResource("/projects/dermascan-ai.png")).toBe(true);
    expect(isCertificateResource("certificate-files/owner/document.pdf")).toBe(true);
    expect(isCertificateResource("javascript:alert(1)")).toBe(false);
    expect(isCertificateResource("/certificates/../secret.pdf")).toBe(false);
    expect(isCertificateResource("certificate-files/../private.pdf")).toBe(false);
    expect(isCertificateResource("//evil.com/cert.pdf")).toBe(false);
  });

  it("maps only managed uploads through the reference-checked public file route", () => {
    expect(certificateResourceUrl("certificate-files/owner/document.pdf")).toBe(
      "/api/public/certificate-file?path=certificate-files%2Fowner%2Fdocument.pdf",
    );
    expect(certificateResourceUrl("/certificates/cisco-intro-cybersecurity.pdf")).toBe(
      "/certificates/cisco-intro-cybersecurity.pdf",
    );
    expect(certificateResourceUrl("https://example.com/certificate.pdf")).toBe("https://example.com/certificate.pdf");
  });

  it("moves one certificate without losing or duplicating collection entries", () => {
    expect(moveItem(["first", "second", "third"], 0, 1)).toEqual(["second", "first", "third"]);
    expect(moveItem(["first", "second"], 1, 1)).toEqual(["first", "second"]);
  });

  it("serializes the live collection for GitHub in display order", () => {
    const json = serializeCertificates([
      { ...validCertificate, title: "First" },
      { ...validCertificate, title: "Second" },
    ]);
    expect(JSON.parse(json).map((item: { title: string }) => item.title)).toEqual(["First", "Second"]);
    expect(JSON.parse(json)[0]).toEqual({
      title: "First",
      issuer: "IBM SkillsBuild",
      topics: ["AI & ML"],
      date: "Nov 2026",
      image: "https://example.com/certificate.jpg",
      url: "certificate-files/owner/document.pdf",
    });
  });
});
