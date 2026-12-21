"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { trackGaEvent } from "@/lib/ga";

type GaParam = string | number | boolean | undefined | null;

/**
 * A next/link that reports its click to GA4 before navigating.
 *
 * Server components (the guide list under a city, the footer of a city screen)
 * cannot attach an onClick, so the few links that are worth measuring use this
 * thin client wrapper instead. The click itself is never delayed or blocked: the
 * event is sent synchronously to gtag and the browser follows the link as usual.
 */
export function TrackLink({
  href,
  event,
  params,
  children,
  ...rest
}: {
  href: string;
  event: string;
  params?: Record<string, GaParam>;
  children: ReactNode;
} & Omit<ComponentProps<typeof Link>, "href" | "onClick" | "children">) {
  return (
    <Link href={href} onClick={() => trackGaEvent(event, params)} {...rest}>
      {children}
    </Link>
  );
}
