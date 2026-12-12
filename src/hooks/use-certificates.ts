import { useQuery } from "@tanstack/react-query";

import { certifications } from "@/data/portfolio";
import { supabase } from "@/integrations/supabase/client";
import type { Certificate } from "@/lib/certificates";

export const CERTIFICATES_QUERY_KEY = ["certificates"] as const;

const fallbackCertificates: Certificate[] = certifications.map((certificate, index) => ({
  ...certificate,
  id: `local-${index}`,
  position: index * 10,
}));

export async function fetchCertificates(): Promise<Certificate[]> {
  const { data, error } = await supabase
    .from("certificates")
    .select("id, title, issuer, topics, date, image_url, url, position")
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    issuer: row.issuer,
    topics: row.topics,
    date: row.date,
    image: row.image_url,
    url: row.url,
    position: row.position,
  }));
}

/** Static content prevents an empty first paint; the editable collection replaces it after loading. */
export function useCertificates() {
  return useQuery({
    queryKey: CERTIFICATES_QUERY_KEY,
    queryFn: fetchCertificates,
    initialData: fallbackCertificates,
    staleTime: 15_000,
  });
}
