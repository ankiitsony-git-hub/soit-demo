import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Calendar,
  Clock,
  Tag,
  ChevronRight,
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { getNewsletterIssueByIdOrSlug } from "@/data/newsletter";
import {
  getCanonicalSiteUrl,
  getPublishedNewsletterIssues,
  getPublishedIssueBySlug,
} from "@/lib/newsletter";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateStaticParams() {
  const issues = await getPublishedNewsletterIssues();
  return issues.map((issue) => ({
    slug: issue.slug || issue.id,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const issue = (await getPublishedIssueBySlug(slug)) || getNewsletterIssueByIdOrSlug(slug);

  if (!issue) {
    return {
      title: "Newsletter Issue Not Found — SoIT RGPV",
      description: "The requested newsletter issue could not be found.",
    };
  }

  const siteUrl = getCanonicalSiteUrl();
  const canonicalUrl = `${siteUrl}/newsletter/${issue.slug || issue.id}`;

  return {
    title: `${issue.title} — SoIT RGPV Newsletter`,
    description: issue.description,
    keywords: [
      "SoIT RGPV",
      "RGPV Newsletter",
      issue.category,
      ...(issue.tags || []),
      issue.month,
      issue.year,
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${issue.title} | School of Information Technology, RGPV`,
      description: issue.description,
      url: canonicalUrl,
      siteName: "School of Information Technology, RGPV Bhopal",
      images: [
        {
          url: issue.coverImage.startsWith("http")
            ? issue.coverImage
            : `${siteUrl}${issue.coverImage}`,
          width: 1200,
          height: 630,
          alt: issue.title,
        },
      ],
      type: "article",
      publishedTime: issue.date,
    },
    twitter: {
      card: "summary_large_image",
      title: issue.title,
      description: issue.description,
      images: [issue.coverImage],
    },
  };
}

export default async function NewsletterDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const issue = (await getPublishedIssueBySlug(slug)) || getNewsletterIssueByIdOrSlug(slug);

  if (!issue || issue.status === "draft") {
    notFound();
  }

  return (
    <main className="
      min-h-screen bg-slate-50/60 py-8
      sm:py-12
    ">
      <div className="section-container max-w-5xl">
        {/* Breadcrumb Navigation */}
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
            <li>
              <Link
                href="/newsletter"
                className="
                  hover:text-primary
                  transition-colors
                  focus:underline focus:outline-none
                "
              >
                Newsletter
              </Link>
            </li>
            <li aria-hidden="true" className="text-gray-400">
              <ChevronRight className="size-3.5" />
            </li>
            <li aria-current="page" className="
              text-primary truncate font-medium
            ">
              {issue.month} {issue.year}
            </li>
          </ol>
        </nav>

        {/* Back Link */}
        <div className="mb-6">
          <Link
            href="/newsletter"
            className="
              text-primary
              hover:text-accent
              inline-flex items-center gap-2 text-xs font-semibold
              transition-colors
              sm:text-sm
            "
          >
            <ArrowLeft className="size-4" />
            Back to Newsletter Archive
          </Link>
        </div>

        {/* Article Header Card */}
        <header className="
          overflow-hidden rounded-2xl border border-gray-200 bg-white p-6
          shadow-sm
          sm:p-10
        ">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="
                bg-primary/10 text-primary inline-flex items-center gap-1.5
                rounded-full px-3 py-1 text-xs font-semibold
              ">
                <Tag className="size-3" />
                {issue.category}
              </span>
              {issue.isLatest && (
                <span className="
                  bg-accent inline-flex items-center gap-1 rounded-full px-3
                  py-1 text-xs font-semibold text-white shadow-xs
                ">
                  <Sparkles className="size-3" />
                  Latest Edition
                </span>
              )}
            </div>

            <div className="
              flex flex-wrap items-center gap-3 text-xs text-gray-500
              sm:text-sm
            ">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-gray-400" />
                {issue.date}
              </span>
              <span>•</span>
              <span className="font-medium text-gray-700">{issue.issueNumber}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5 text-gray-400" />
                {issue.readTime}
              </span>
            </div>
          </div>

          <h1 className="
            font-poppins mt-5 text-2xl font-bold tracking-tight text-gray-900
            sm:text-3xl
            md:text-4xl
          ">
            {issue.title}
          </h1>

          <div className="bg-accent mt-4 h-1 w-20" aria-hidden="true" />

          {/* Executive Summary */}
          <div className="
            mt-6 rounded-xl border border-blue-100 bg-blue-50/60 p-5
            sm:p-6
          ">
            <h2 className="
              text-primary text-xs font-semibold tracking-wider uppercase
            ">
              Executive Summary
            </h2>
            <p className="
              mt-2 text-sm/relaxed text-gray-700
              sm:text-base
            ">
              {issue.description}
            </p>
          </div>

          {/* Cover Image */}
          <div className="
            relative mt-8 aspect-video w-full overflow-hidden rounded-2xl
            bg-gray-100 shadow-xs
            sm:aspect-21/9
          ">
            <Image
              src={issue.coverImage}
              alt={issue.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 960px"
              className="object-cover"
            />
          </div>

          {/* Featured Highlights Box */}
          {issue.highlights && issue.highlights.length > 0 && (
            <div className="
              mt-8 rounded-xl border border-gray-200 bg-gray-50/70 p-6
            ">
              <h3 className="font-poppins text-base font-bold text-gray-900">
                Key Highlights in This Issue
              </h3>
              <ul className="
                mt-4 grid grid-cols-1 gap-3
                sm:grid-cols-2
              ">
                {issue.highlights.map((highlight, idx) => (
                  <li key={idx} className="
                    flex items-start gap-2.5 text-xs text-gray-700
                    sm:text-sm
                  ">
                    <CheckCircle2 className="
                      text-primary mt-0.5 size-4 shrink-0
                    " />
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </header>

        {/* Structured Content Sections */}
        {issue.sections && issue.sections.length > 0 && (
          <div className="mt-10 space-y-10">
            {issue.sections.map((section, sIdx) => (
              <section
                key={sIdx}
                className="
                  overflow-hidden rounded-2xl border border-gray-200 bg-white
                  p-6 shadow-xs
                  sm:p-8
                "
              >
                <div className="border-b border-gray-100 pb-4">
                  <span className="
                    text-2xs text-accent font-semibold tracking-wider uppercase
                  ">
                    Section {sIdx + 1}
                  </span>
                  <h2 className="
                    font-poppins mt-1 text-xl font-bold text-gray-900
                    sm:text-2xl
                  ">
                    {section.title}
                  </h2>
                  {section.description && (
                    <p className="
                      mt-2 text-sm text-gray-600
                      sm:text-base
                    ">
                      {section.description}
                    </p>
                  )}
                </div>

                {/* Section Content Paragraphs */}
                {section.content && section.content.length > 0 && (
                  <div className="
                    mt-6 space-y-4 text-sm/relaxed text-gray-700
                    sm:text-base
                  ">
                    {section.content.map((paragraph, pIdx) => (
                      <p key={pIdx}>{paragraph}</p>
                    ))}
                  </div>
                )}

                {/* Section Images Gallery */}
                {section.images && section.images.length > 0 && (
                  <div className="
                    mt-6 grid grid-cols-1 gap-4
                    sm:grid-cols-2
                  ">
                    {section.images.map((img, iIdx) => (
                      <figure
                        key={iIdx}
                        className="
                          overflow-hidden rounded-xl border border-gray-100
                          bg-gray-50
                        "
                      >
                        <div className="
                          relative aspect-16/10 w-full overflow-hidden
                          bg-gray-200
                        ">
                          <Image
                            src={img.url}
                            alt={img.alt}
                            fill
                            sizes="(max-width: 640px) 100vw, 450px"
                            className="
                              object-cover transition-transform duration-300
                              hover:scale-105
                            "
                          />
                        </div>
                        {img.caption && (
                          <figcaption className="
                            p-3 text-xs text-gray-500 italic
                          ">
                            {img.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                )}

                {/* Bullet Points */}
                {section.bulletPoints && section.bulletPoints.length > 0 && (
                  <div className="mt-6 rounded-lg bg-gray-50 p-4">
                    <ul className="
                      space-y-2 text-xs text-gray-700
                      sm:text-sm
                    ">
                      {section.bulletPoints.map((bp, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2">
                          <span className="
                            bg-primary mt-1.5 size-1.5 shrink-0 rounded-full
                          " />
                          <span>{bp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Related Article Links */}
                {section.links && section.links.length > 0 && (
                  <div className="mt-6 border-t border-gray-100 pt-4">
                    <p className="
                      text-2xs font-semibold tracking-wider text-gray-500
                      uppercase
                    ">
                      Original Resources &amp; References
                    </p>
                    <div className="
                      mt-3 grid grid-cols-1 gap-3
                      sm:grid-cols-2
                    ">
                      {section.links.map((link, lIdx) => (
                        <a
                          key={lIdx}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="
                            group
                            hover:border-primary/40
                            flex flex-col justify-between rounded-xl border
                            border-gray-200 bg-white p-4 transition-all
                            hover:shadow-sm
                          "
                        >
                          <div>
                            {link.source && (
                              <span className="
                                text-3xs text-primary font-semibold
                                tracking-wider uppercase
                              ">
                                {link.source}
                              </span>
                            )}
                            <h3 className="
                              group-hover:text-primary
                              mt-1 text-xs font-bold text-gray-900
                              sm:text-sm
                            ">
                              {link.title}
                            </h3>
                            {link.description && (
                              <p className="
                                text-2xs mt-1 line-clamp-2 text-gray-500
                              ">
                                {link.description}
                              </p>
                            )}
                          </div>
                          <span className="
                            text-2xs text-primary mt-3 inline-flex items-center
                            gap-1 font-semibold
                            group-hover:underline
                          ">
                            Visit Link <ExternalLink className="size-3" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
