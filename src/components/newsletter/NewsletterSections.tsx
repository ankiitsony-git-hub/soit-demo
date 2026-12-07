import Link from "next/link";
import { Mail, ArrowRight } from "lucide-react";

// Homepage newsletter call to action.
export function HomeNewsletterCta() {
  return (
    <section
      aria-label="SoIT Newsletter Announcement"
      className="section-container fade-up my-4"
    >
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:shadow-md sm:p-8 md:p-10">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(10,0,128,0.06),transparent_65%)]"
          aria-hidden="true"
        />

        <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              <Mail className="size-3.5" />
              SoIT Newsletter
            </div>
            <h2 className="mt-3 font-poppins text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Ideas, Innovation &amp; Insights
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 sm:text-base">
              Catch the latest academic research, student achievements, campus events, and tech innovations in our monthly digest.
            </p>
          </div>

          <div className="shrink-0">
            <Link
              href="/newsletter"
              className="btn-primary inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap shadow-sm"
            >
              Explore Newsletter
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
