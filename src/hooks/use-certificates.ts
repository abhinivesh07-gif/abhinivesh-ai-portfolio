import { useMemo } from "react";

import type { Certificate } from "@/lib/certificates";
import { usePortfolioContent } from "./use-portfolio-content";

export const CERTIFICATES_QUERY_KEY = ["certificates"] as const;

/**
 * Derives the live certificate list from the unified portfolio content store
 * so all 21+ certificates and owner edits appear consistently everywhere.
 */
export function useCertificates() {
  const query = usePortfolioContent();
  const data = useMemo<Certificate[]>(
    () =>
      query.data.certifications.map((cert, index) => ({
        id: cert.id,
        title: cert.title,
        issuer: cert.issuer,
        topics: cert.topics,
        date: cert.date,
        image: cert.image,
        url: cert.url,
        position: typeof cert.position === "number" ? cert.position : index * 10,
      })),
    [query.data.certifications],
  );
  return { ...query, data };
}
