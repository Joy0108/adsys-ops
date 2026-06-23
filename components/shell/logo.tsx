"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Adsys brand mark. Uses /public/logo.png if present (drop the exact PNG there),
 * otherwise renders a built-in SVG recreation of the "A" with the bright foot.
 */
export function Logo({ className }: { className?: string }) {
  const [imgFailed, setImgFailed] = React.useState(false);

  if (!imgFailed) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src="/logo.png"
        alt="Adsys"
        className={cn("object-contain", className)}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Adsys">
      {/* navy A with a triangular counter */}
      <path
        d="M30.5 9.5a3 3 0 0 1 5 0l14.8 30.2a3 3 0 0 1-2.7 4.3H35.2l-2.6-5.4h8.9L33 22.7l-9.7 20.9-2.6 5.4-5.2-.1a3 3 0 0 1-2.7-4.3z"
        fill="hsl(243 75% 50%)"
      />
      <path
        d="M33 27.5l5.6 11.6H27.4z"
        fill="hsl(243 75% 50%)"
      />
      {/* bright detached foot */}
      <path
        d="M40.5 33.5h12.2L46 47.2H33.8z"
        fill="hsl(205 95% 55%)"
      />
    </svg>
  );
}
