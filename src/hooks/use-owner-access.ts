import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import { getOwnerAccessState } from "@/lib/portfolio.functions";

export const OWNER_ACCESS_QUERY_KEY = ["owner-access-state"] as const;

/**
 * Verifies whether the current browser visitor is authenticated as the
 * portfolio owner (abhinivesh437@gmail.com, verified server-side via has_role).
 * For unauthenticated visitors, returns { isOwner: false } immediately with
 * zero network calls to any admin endpoint.
 */
export function useOwnerAccess() {
  const queryClient = useQueryClient();
  const checkAccess = useServerFn(getOwnerAccessState);
  const [hasSession, setHasSession] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.session));
      setSessionChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const next = Boolean(session);
      setHasSession(next);
      setSessionChecked(true);
      if (!next) {
        queryClient.removeQueries({ queryKey: OWNER_ACCESS_QUERY_KEY });
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);

  const query = useQuery({
    queryKey: OWNER_ACCESS_QUERY_KEY,
    queryFn: () => checkAccess(),
    enabled: sessionChecked && hasSession,
    staleTime: 60_000,
    retry: false,
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.removeQueries({ queryKey: OWNER_ACCESS_QUERY_KEY });
    await supabase.auth.signOut();
    setHasSession(false);
  }

  return {
    isOwner: hasSession && query.data?.isAdmin === true,
    isChecking: !sessionChecked || (hasSession && query.isPending),
    hasSession,
    signOut,
  };
}
