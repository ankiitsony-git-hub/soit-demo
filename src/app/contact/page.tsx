"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Contact from "@components/Contact";
import { setupFadeUpAnimations } from "@utils/animations";

function ContactContent() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") === "event" ? "event" : "contact";
  useEffect(() => {
    const cleanup = setupFadeUpAnimations();
    return cleanup;
  }, [mode]);

  return <Contact key={mode} initialMode={mode} />;
}

export default function ContactPage() {
  return <Suspense fallback={<p className="section-container">Loading contact form…</p>}><ContactContent /></Suspense>;
}
