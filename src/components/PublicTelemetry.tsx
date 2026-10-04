"use client";

import { usePathname } from "next/navigation";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { GoogleAnalytics } from "@next/third-parties/google";

export default function PublicTelemetry() {
  const path = usePathname();
  if (path.startsWith("/events/review")) return null;
  return <>
    <SpeedInsights />
    <Analytics />
    {process.env.NEXT_PUBLIC_GA_ID ? <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} /> : null}
  </>;
}
