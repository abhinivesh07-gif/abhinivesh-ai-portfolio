import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { defaultPortfolioContent } from "@/data/portfolio";
import type { PortfolioContent } from "@/lib/portfolio-content";
import { getLivePortfolioContent } from "@/lib/portfolio.functions";

export const PORTFOLIO_CONTENT_QUERY_KEY = ["portfolio-content"] as const;

/**
 * Loads the complete portfolio dataset from the live server/GitHub source,
 * using the bundled JSON for instant first paint (all 21 certs + DermaScan AI).
 */
export function usePortfolioContent() {
  const loadContent = useServerFn(getLivePortfolioContent);
  return useQuery<PortfolioContent>({
    queryKey: PORTFOLIO_CONTENT_QUERY_KEY,
    queryFn: () => loadContent(),
    initialData: defaultPortfolioContent,
    staleTime: 30_000,
    retry: 1,
  });
}
