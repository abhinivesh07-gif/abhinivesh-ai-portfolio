import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Brand logo: a hexagonal frame holding a rising neural path — three nodes
 * climbing to a bright apex, read as "learning upward". No initials.
 */
export function BrandLogo({ className, animated = true }: { className?: string; animated?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cn("brand-logo", animated && "brand-logo-animated", className)} aria-hidden>
      <defs>
        <linearGradient id={`g-${id}`} x1="8" y1="56" x2="56" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--electric)" />
          <stop offset="0.55" stopColor="var(--violet)" />
          <stop offset="1" stopColor="var(--cyan)" />
        </linearGradient>
      </defs>
      <path className="bl-frame" d="M32 4 56 18v28L32 60 8 46V18Z" fill="none" stroke={`url(#g-${id})`} strokeWidth="3" strokeLinejoin="round" />
      <path className="bl-path" d="M18 44 28 32l8 6 10-18" fill="none" stroke={`url(#g-${id})`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="bl-node" cx="18" cy="44" r="3.5" fill="var(--electric)" />
      <circle className="bl-node" cx="28" cy="32" r="3.5" fill="var(--violet)" />
      <circle className="bl-node" cx="36" cy="38" r="3.5" fill="var(--violet)" />
      <circle className="bl-node bl-apex" cx="46" cy="20" r="5" fill="var(--cyan)" />
    </svg>
  );
}
