import type { Metadata } from "next";
import Link from "next/link";
import {
  ChevronRight,
  GraduationCap,
  Code,
  Cpu,
  Calendar,
  Briefcase,
  Users,
} from "lucide-react";
import NewsletterArchive from "@/components/newsletter/NewsletterArchive";
import { NEWSLETTER_TOPICS } from "@/data/newsletter";
import { getPublishedNewsletterIssues } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Newsletter — Ideas, Innovation & Insights",
  description:
    "Stay informed with the latest research highlights, student projects, hackathons, placement statistics, and events from the School of Information Technology (SoIT), RGPV Bhopal.",
  keywords: [
    "SoIT RGPV Newsletter",
    "School of Information Technology Bhopal Newsletter",
    "RGPV Student Digest",
    "SoIT Research Updates",
    "RGPV Tech Events",
  ],
};

// Breadcrumb navigation for newsletter archive page.
function NewsletterBreadcrumb() {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="
        flex flex-wrap items-center gap-1.5 text-xs text-gray-500
        sm:text-sm
      ">
        <li>
          <Link
            href="/"
            className="
              hover:text-primary
              transition-colors
              focus:underline focus:outline-none
            "
          >
            Home
          </Link>
        </li>
        <li aria-hidden="true" className="text-gray-400">
          <ChevronRight className="size-3.5" />
        </li>
        <li>
          <span className="text-gray-600">Resources</span>
        </li>
        <li aria-hidden="true" className="text-gray-400">
          <ChevronRight className="size-3.5" />
        </li>
        <li aria-current="page" className="text-primary font-medium">
          Newsletter
        </li>
      </ol>
    </nav>
  );
}

// Hero banner for newsletter digest.
function NewsletterHero() {
  return (
    <section className="
      relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6
      shadow-xs
      sm:p-10
    ">
      <div
        className="
          pointer-events-none absolute inset-0
          bg-[radial-gradient(circle_at_top_right,rgba(10,0,128,0.05),transparent_60%)]
        "
        aria-hidden="true"
      />

      <div className="relative max-w-3xl">
        <span className="
          border-primary/20 bg-primary/5 text-primary inline-flex items-center
          gap-2 rounded-full border px-3 py-1 text-xs font-semibold
          tracking-wider uppercase
        ">
          SoIT Official Digest
        </span>

        <h1 className="
          font-poppins text-primary mt-3 text-3xl font-bold tracking-tight
          sm:text-4xl
          lg:text-5xl
        ">
          Ideas, Innovation &amp; Insights
        </h1>

        <div className="bg-accent mt-3 h-1 w-20" aria-hidden="true" />

        <p className="
          mt-4 text-base/relaxed text-gray-700
          sm:text-lg
        ">
          Stay connected with the latest achievements, research, student activities,
          events, and important updates from the School of Information Technology,
          RGPV Bhopal.
        </p>
      </div>
    </section>
  );
}

// Editorial scope icon mapping.
const topicIconMap = {
  GraduationCap,
  Code,
  Cpu,
  Calendar,
  Briefcase,
  Users,
};

// Editorial scope section.
function NewsletterTopics() {
  return (
    <section aria-labelledby="topics-heading" className="
      mt-14
      sm:mt-16
    ">
      <div className="text-center">
        <span className="
          text-primary text-xs font-semibold tracking-wider uppercase
        ">
          Editorial Scope
        </span>
        <h2
          id="topics-heading"
          className="
            font-poppins mt-1 text-2xl font-bold tracking-tight text-gray-900
            sm:text-3xl
          "
        >
          What to Expect in Every Issue
        </h2>
        <div className="bg-accent mx-auto mt-3 h-1 w-16" aria-hidden="true" />
        <p className="
          mx-auto mt-3 max-w-2xl text-xs text-gray-600
          sm:text-sm
        ">
          Curated content delivered to keep students, faculty, alumni, and industry partners informed and inspired.
        </p>
      </div>

      <div className="
        mt-8 grid grid-cols-1 gap-5
        sm:grid-cols-2
        lg:grid-cols-3
      ">
        {NEWSLETTER_TOPICS.map((topic, index) => {
          const Icon =
            topicIconMap[topic.icon as keyof typeof topicIconMap] || GraduationCap;

          return (
            <div
              key={index}
              className="
                group
                hover:border-primary/30
                rounded-xl border border-gray-200 bg-white p-5 shadow-xs
                transition-all duration-300
                hover:shadow-md
              "
            >
              <div className="
                bg-primary/10 text-primary
                group-hover:bg-primary
                flex size-10 items-center justify-center rounded-lg
                transition-colors
                group-hover:text-white
              ">
                <Icon className="size-5" />
              </div>
              <h3 className="
                font-poppins mt-4 text-base font-semibold text-gray-900
              ">
                {topic.title}
              </h3>
              <p className="mt-1.5 text-xs/relaxed text-gray-600">
                {topic.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Main newsletter page.
export default async function NewsletterPage() {
  const publishedIssues = await getPublishedNewsletterIssues();

  return (
    <main className="
      min-h-screen bg-slate-50/50 py-8
      sm:py-12
    ">
      <div className="section-container">
        {/* Breadcrumb Navigation */}
        <NewsletterBreadcrumb />

        {/* Hero Section */}
        <NewsletterHero />

        {/* Featured Issue, Subscription Form & Archive */}
        <NewsletterArchive
          initialIssues={publishedIssues}
          topicsSection={<NewsletterTopics />}
        />
      </div>
    </main>
  );
}
