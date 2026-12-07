"use client";

import { useState, useMemo, useEffect, useId } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  RotateCcw,
  BookOpen,
  Tag,
  Search,
  FolderOpen,
  Clock,
  ArrowRight,
  X,
  CheckCircle2,
  AlertTriangle,
  Mail,
  AlertCircle,
  Loader2,
  Info,
} from "lucide-react";
import {
  LATEST_ISSUE,
  SAMPLE_NEWSLETTER_ARCHIVE,
  NEWSLETTER_CATEGORIES,
  NEWSLETTER_YEARS,
  NEWSLETTER_MONTHS,
  type NewsletterIssue,
} from "@/data/newsletter";

// Featured Issue Card

// Featured latest issue showcase card.
export function FeaturedIssue({
  issue,
  onReadIssue,
}: {
  issue: NewsletterIssue;
  onReadIssue: (issue: NewsletterIssue) => void;
}) {
  return (
    <article className="
      flex h-full flex-col justify-between overflow-hidden rounded-2xl border
      border-gray-200 bg-white shadow-md transition-all
      hover:shadow-lg
    ">
      <div className="
        relative aspect-16/10 w-full overflow-hidden bg-gray-100
        sm:aspect-video
      ">
        <Image
          src={issue.coverImage}
          alt={issue.title}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="
            object-cover transition-transform duration-500
            hover:scale-105
          "
        />
        <div className="absolute top-4 left-4 flex flex-wrap gap-2">
          <span className="
            bg-accent inline-flex items-center gap-1 rounded-full px-3 py-1
            text-xs font-semibold text-white shadow-md
          ">
            Latest Issue
          </span>
          <span className="
            text-primary inline-flex items-center gap-1 rounded-full bg-white/95
            px-3 py-1 text-xs font-semibold shadow-xs backdrop-blur-xs
          ">
            <Tag className="size-3" />
            {issue.category}
          </span>
        </div>
        <div className="
          text-2xs absolute right-4 bottom-3 rounded-md bg-black/60 px-2 py-0.5
          font-medium text-white backdrop-blur-xs
        ">
          Sample Publication
        </div>
      </div>

      <div className="
        flex flex-1 flex-col justify-between p-6
        sm:p-8
      ">
        <div>
          <div className="
            flex flex-wrap items-center gap-3 text-xs text-gray-500
            sm:text-sm
          ">
            <span className="text-primary font-semibold">
              {issue.issueNumber}
            </span>
            <span aria-hidden="true">&bull;</span>
            <span className="flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              {issue.date}
            </span>
            <span aria-hidden="true">&bull;</span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              {issue.readTime}
            </span>
          </div>

          <h2 className="
            font-poppins mt-3 text-xl font-bold tracking-tight text-gray-900
            sm:text-2xl
          ">
            {issue.title}
          </h2>

          <p className="
            mt-3 text-sm/relaxed text-gray-600
            sm:text-base
          ">
            {issue.description}
          </p>

          <div className="mt-5 border-t border-gray-100 pt-4">
            <h3 className="
              text-primary text-xs font-semibold tracking-wider uppercase
            ">
              Featured Highlights
            </h3>
            <ul className="
              mt-2.5 space-y-2 text-xs text-gray-700
              sm:text-sm
            ">
              {issue.highlights.map((highlight, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="
                    bg-accent mt-1 size-1.5 shrink-0 rounded-full
                  " />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="
          mt-6 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-5
        ">
          <Link
            href={`/newsletter/${issue.slug || issue.id}`}
            className="
              btn-primary inline-flex items-center gap-2 text-xs font-semibold
              shadow-xs
              sm:text-sm
            "
          >
            <BookOpen className="size-4" />
            Read Full Edition
          </Link>
          <button
            type="button"
            onClick={() => onReadIssue(issue)}
            className="
              btn-outline inline-flex items-center gap-2 text-xs font-semibold
              sm:text-sm
            "
          >
            Quick Preview
          </button>
        </div>
      </div>
    </article>
  );
}

// Newsletter Subscription Card (Consolidated)

type FormStatus = "idle" | "loading" | "success" | "error";

// Interactive subscription card with validation and Google Sheets integration.
export function NewsletterSubscribeCard() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<FormStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isDemoSuccess, setIsDemoSuccess] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [consentError, setConsentError] = useState("");

  const emailInputId = useId();
  const consentCheckboxId = useId();
  const emailErrorId = useId();
  const consentErrorId = useId();

  const validateEmail = (val: string): boolean => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(val.trim());
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    if (emailError) setEmailError("");
    if (errorMessage) setErrorMessage("");
    if (status !== "idle" && status !== "loading") setStatus("idle");
  };

  const handleConsentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setConsent(e.target.checked);
    if (consentError) setConsentError("");
    if (errorMessage) setErrorMessage("");
    if (status !== "idle" && status !== "loading") setStatus("idle");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    let hasError = false;
    const trimmedEmail = email.trim();

    // Client-side validation
    if (!trimmedEmail) {
      setEmailError("Please enter your email address.");
      hasError = true;
    } else if (!validateEmail(trimmedEmail)) {
      setEmailError("Please enter a valid email address (e.g. name@domain.com).");
      hasError = true;
    } else {
      setEmailError("");
    }

    if (!consent) {
      setConsentError("You must agree to receive newsletter updates to proceed.");
      hasError = true;
    } else {
      setConsentError("");
    }

    if (hasError) {
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMessage("");

    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          consent: true,
          source: "newsletter_page",
        }),
      });

      let data: { success?: boolean; message?: string; isDemo?: boolean } = {};
      try {
        data = await response.json();
      } catch {
        // Fallback if response was HTML or non-JSON
      }

      if (response.ok && data.success) {
        setStatus("success");
        setSuccessMessage(
          data.message || "Thank you for subscribing to the SoIT newsletter!"
        );
        setIsDemoSuccess(Boolean(data.isDemo));
      } else {
        setStatus("error");
        setErrorMessage(
          data.message ||
            (response.status === 404
              ? "Newsletter service is temporarily unavailable. Please restart the dev server or try again later."
              : "Unable to process subscription. Please try again.")
        );
      }
    } catch {
      setStatus("error");
      setErrorMessage(
        "A network connection error occurred. Please check your internet and try again."
      );
    }
  };

  const handleReset = () => {
    setEmail("");
    setConsent(false);
    setStatus("idle");
    setEmailError("");
    setConsentError("");
    setErrorMessage("");
    setSuccessMessage("");
    setIsDemoSuccess(false);
  };

  return (
    <div className="
      flex h-full flex-col justify-between rounded-2xl border border-gray-200
      bg-white p-6 shadow-md transition-shadow
      hover:shadow-lg
      sm:p-8
    ">
      <div>
        <div className="flex items-center gap-2">
          <span className="
            bg-primary/10 text-primary flex size-9 items-center justify-center
            rounded-lg
          ">
            <Mail className="size-5" />
          </span>
          <h2 className="
            font-poppins text-xl font-bold text-gray-900
            sm:text-2xl
          ">
            Get the SoIT Newsletter
          </h2>
        </div>

        <p className="
          mt-3 text-sm/relaxed text-gray-600
          sm:text-base
        ">
          Subscribe to receive monthly roundups of campus events, faculty research, student innovations, and career milestones directly in your inbox.
        </p>

        {status === "success" ? (
          <div
            role="status"
            aria-live="polite"
            className="
              mt-6 rounded-xl border border-green-200 bg-green-50 p-5
              text-green-900
            "
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600" />
              <div>
                <h3 className="text-base font-semibold text-green-900">
                  {isDemoSuccess ? "Validation Successful" : "Subscription Confirmed"}
                </h3>
                <p className="mt-1 text-sm text-green-800">
                  {isDemoSuccess ? (
                    <>
                      <span className="font-semibold text-green-950">
                        Demo mode:
                      </span>{" "}
                      Google Sheets credentials have not been configured on this environment yet. Form validation succeeded.
                    </>
                  ) : (
                    successMessage
                  )}
                </p>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="
                      inline-flex items-center rounded-lg border
                      border-green-300 bg-white px-3 py-1.5 text-xs font-medium
                      text-green-800 shadow-2xs
                      hover:bg-green-50
                      focus:ring-2 focus:ring-green-500 focus:outline-none
                    "
                  >
                    Subscribe another email
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="
                  text-accent flex items-start gap-2.5 rounded-lg border
                  border-red-200 bg-red-50 p-3.5 text-xs font-medium
                "
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor={emailInputId}
                className="block text-sm font-medium text-gray-700"
              >
                Email Address <span className="text-accent">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  type="email"
                  id={emailInputId}
                  name="email"
                  value={email}
                  onChange={handleEmailChange}
                  disabled={status === "loading"}
                  placeholder="your.email@example.com"
                  aria-required="true"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? emailErrorId : undefined}
                  className={`
                    w-full rounded-lg border px-3.5 py-2.5 text-sm text-gray-900
                    transition-colors
                    placeholder:text-gray-400
                    focus:ring-2 focus:outline-none
                    ${
                    emailError
                      ? `
                        border-accent
                        focus:border-accent focus:ring-accent/30
                        bg-red-50/30
                      `
                      : `
                        focus:border-primary focus:ring-primary/20
                        border-gray-300 bg-white
                      `
                  }
                  `}
                />
              </div>
              {emailError && (
                <p
                  id={emailErrorId}
                  role="alert"
                  className="
                    text-accent mt-1.5 flex items-center gap-1.5 text-xs
                    font-medium
                  "
                >
                  <AlertCircle className="size-3.5 shrink-0" />
                  {emailError}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id={consentCheckboxId}
                  name="consent"
                  checked={consent}
                  onChange={handleConsentChange}
                  disabled={status === "loading"}
                  aria-required="true"
                  aria-invalid={Boolean(consentError)}
                  aria-describedby={consentError ? consentErrorId : undefined}
                  className="
                    text-primary accent-primary
                    focus:ring-primary
                    mt-1 size-4 rounded-sm border-gray-300
                    focus:ring-offset-1
                  "
                />
                <label
                  htmlFor={consentCheckboxId}
                  className="
                    text-xs/relaxed text-gray-600
                    sm:text-sm
                  "
                >
                  I agree to receive newsletter emails from the School of Information
                  Technology, RGPV Bhopal. I understand that I can unsubscribe at any
                  time. <span className="text-accent">*</span>
                </label>
              </div>
              {consentError && (
                <p
                  id={consentErrorId}
                  role="alert"
                  className="
                    text-accent mt-1.5 flex items-center gap-1.5 text-xs
                    font-medium
                  "
                >
                  <AlertCircle className="size-3.5 shrink-0" />
                  {consentError}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={status === "loading"}
                className="
                  btn-primary w-full justify-center text-sm font-semibold
                  disabled:cursor-not-allowed disabled:opacity-70
                "
              >
                {status === "loading" ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Subscribing...
                  </span>
                ) : (
                  "Subscribe to Newsletter"
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="mt-6 border-t border-gray-100 pt-4">
        <p className="flex items-start gap-1.5 text-xs text-gray-500">
          <Info className="mt-0.5 size-3.5 shrink-0 text-gray-400" />
          <span>
            <strong>Subscriber Privacy:</strong> Your email address is stored securely and used solely for SoIT institutional updates. You can unsubscribe anytime using the link in any email.
          </span>
        </p>
      </div>
    </div>
  );
}

// Quick Issue Preview Modal

function NewsletterIssueModal({
  issue,
  onClose,
}: {
  issue: NewsletterIssue | null;
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (issue) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [issue, onClose]);

  if (!issue) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-issue-title"
      className="
        fixed inset-0 z-50 flex items-center justify-center p-4
        sm:p-6
      "
    >
      <div
        className="
          fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity
        "
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="
        relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col
        overflow-hidden rounded-2xl bg-white shadow-2xl
      ">
        <div className="
          flex items-center justify-between border-b border-gray-100 px-6 py-4
        ">
          <div className="flex items-center gap-2">
            <span className="
              bg-primary/10 text-primary inline-flex items-center gap-1
              rounded-full px-2.5 py-0.5 text-xs font-semibold
            ">
              {issue.issueNumber}
            </span>
            <span className="text-xs text-gray-500">{issue.date}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="
              focus:ring-primary
              rounded-lg p-1 text-gray-400
              hover:bg-gray-100 hover:text-gray-600
              focus:ring-2 focus:outline-none
            "
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="
          overflow-y-auto p-6
          sm:p-8
        ">
          <div className="
            rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs
            text-amber-900
          ">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <p>
                This is a mock newsletter preview created for the frontend interface. It is not an official institutional circular.
              </p>
            </div>
          </div>

          <div className="
            relative mt-5 aspect-video w-full overflow-hidden rounded-xl
            bg-gray-100
          ">
            <Image
              src={issue.coverImage}
              alt={issue.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 640px"
            />
          </div>

          <h2
            id="modal-issue-title"
            className="
              font-poppins mt-5 text-xl font-bold text-gray-900
              sm:text-2xl
            "
          >
            {issue.title}
          </h2>

          <p className="mt-3 text-sm/relaxed text-gray-700">
            {issue.description}
          </p>

          <div className="
            mt-6 rounded-xl border border-gray-100 bg-slate-50 p-5
          ">
            <h3 className="
              text-primary text-xs font-semibold tracking-wider uppercase
            ">
              Edition Highlights
            </h3>
            <ul className="
              mt-3 space-y-2 text-xs text-gray-700
              sm:text-sm
            ">
              {issue.highlights.map((highlight, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="
          flex flex-wrap items-center justify-between gap-2 border-t
          border-gray-100 bg-gray-50/50 px-6 py-3.5
        ">
          <button
            type="button"
            onClick={onClose}
            className="btn-outline px-4 py-1.5 text-xs font-semibold"
          >
            Close Preview
          </button>
          <Link
            href={`/newsletter/${issue.slug || issue.id}`}
            onClick={onClose}
            className="
              btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs
              font-semibold shadow-xs
            "
          >
            Read Full Edition Page
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

// Main Newsletter Archive Component

export default function NewsletterArchive({
  subscribeCard,
  topicsSection,
  initialIssues,
}: {
  subscribeCard?: React.ReactNode;
  topicsSection?: React.ReactNode;
  initialIssues?: NewsletterIssue[];
}) {
  const [selectedIssueForModal, setSelectedIssueForModal] =
    useState<NewsletterIssue | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedYear, setSelectedYear] = useState<string>("All");
  const [selectedMonth, setSelectedMonth] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const latestIssue: NewsletterIssue =
    (initialIssues && initialIssues.length > 0 && initialIssues[0])
      ? initialIssues[0]
      : LATEST_ISSUE;
  const archiveList: NewsletterIssue[] =
    (initialIssues && initialIssues.length > 0)
      ? initialIssues.slice(1)
      : SAMPLE_NEWSLETTER_ARCHIVE;

  const filteredIssues = useMemo(() => {
    return archiveList.filter((issue) => {
      const matchCategory =
        selectedCategory === "All" || issue.category === selectedCategory;
      const matchYear =
        selectedYear === "All" || String(issue.year) === selectedYear;
      const matchMonth =
        selectedMonth === "All" || issue.month === selectedMonth;

      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        issue.title.toLowerCase().includes(q) ||
        issue.description.toLowerCase().includes(q) ||
        (issue.tags && issue.tags.some((t) => t.toLowerCase().includes(q))) ||
        issue.highlights.some((h) => h.toLowerCase().includes(q));

      return matchCategory && matchYear && matchMonth && matchSearch;
    });
  }, [archiveList, selectedCategory, selectedYear, selectedMonth, searchQuery]);

  const hasActiveFilters =
    selectedCategory !== "All" ||
    selectedYear !== "All" ||
    selectedMonth !== "All" ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedCategory("All");
    setSelectedYear("All");
    setSelectedMonth("All");
    setSearchQuery("");
  };

  return (
    <>
      {/* Featured Issue & Subscription Row */}
      <div className="
        mt-8 grid grid-cols-1 items-stretch gap-8
        lg:grid-cols-12
      ">
        <div className="lg:col-span-7">
          <FeaturedIssue
            issue={latestIssue}
            onReadIssue={setSelectedIssueForModal}
          />
        </div>
        <div className="lg:col-span-5">
          {subscribeCard || <NewsletterSubscribeCard />}
        </div>
      </div>

      {/* Editorial Scope Topics Slot */}
      {topicsSection}

      {/* Archive Section */}
      <section aria-labelledby="archive-heading" className="
        mt-14
        sm:mt-16
      ">
        <div className="
          flex flex-col gap-2 border-b border-gray-200 pb-5
          md:flex-row md:items-end md:justify-between
        ">
          <div>
            <span className="
              text-primary text-xs font-semibold tracking-wider uppercase
            ">
              Past Editions
            </span>
            <h2
              id="archive-heading"
              className="
                font-poppins mt-1 text-2xl font-bold tracking-tight
                text-gray-900
                sm:text-3xl
              "
            >
              Newsletter Archive
            </h2>
            <p className="
              mt-1 text-xs text-gray-600
              sm:text-sm
            ">
              Browse through previous editions of the SoIT newsletter across categories and dates.
            </p>
          </div>
          <div className="text-xs font-medium text-gray-500">
            Showing <strong className="text-gray-900">{filteredIssues.length}</strong> of{" "}
            {SAMPLE_NEWSLETTER_ARCHIVE.length} issues
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="
          mt-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs
          sm:p-5
        ">
          <div className="
            grid grid-cols-1 gap-4
            sm:grid-cols-2
            lg:grid-cols-12
          ">
            {/* Search Input */}
            <div className="
              sm:col-span-2
              lg:col-span-4
            ">
              <label
                htmlFor="archive-search"
                className="
                  block text-xs font-semibold tracking-wider text-gray-700
                  uppercase
                "
              >
                Search Issues
              </label>
              <div className="relative mt-1.5">
                <Search className="
                  pointer-events-none absolute top-1/2 left-3 size-4
                  -translate-y-1/2 text-gray-400
                " />
                <input
                  type="text"
                  id="archive-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, keywords, topic..."
                  className="
                    focus:border-primary focus:ring-primary/20
                    w-full rounded-lg border border-gray-300 bg-white py-2 pr-3
                    pl-9 text-xs text-gray-900 transition-colors
                    placeholder:text-gray-400
                    focus:ring-2 focus:outline-none
                    sm:text-sm
                  "
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search query"
                    className="
                      absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm
                      p-0.5 text-gray-400
                      hover:text-gray-600
                    "
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter */}
            <div className="lg:col-span-3">
              <label
                htmlFor="category-filter"
                className="
                  block text-xs font-semibold tracking-wider text-gray-700
                  uppercase
                "
              >
                Category
              </label>
              <select
                id="category-filter"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="
                  focus:border-primary focus:ring-primary/20
                  mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3
                  py-2 text-xs text-gray-900 transition-colors
                  focus:ring-2 focus:outline-none
                  sm:text-sm
                "
              >
                {NEWSLETTER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Year Filter */}
            <div className="lg:col-span-2">
              <label
                htmlFor="year-filter"
                className="
                  block text-xs font-semibold tracking-wider text-gray-700
                  uppercase
                "
              >
                Year
              </label>
              <select
                id="year-filter"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="
                  focus:border-primary focus:ring-primary/20
                  mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3
                  py-2 text-xs text-gray-900 transition-colors
                  focus:ring-2 focus:outline-none
                  sm:text-sm
                "
              >
                {NEWSLETTER_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Month Filter */}
            <div className="lg:col-span-2">
              <label
                htmlFor="month-filter"
                className="
                  block text-xs font-semibold tracking-wider text-gray-700
                  uppercase
                "
              >
                Month
              </label>
              <select
                id="month-filter"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="
                  focus:border-primary focus:ring-primary/20
                  mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3
                  py-2 text-xs text-gray-900 transition-colors
                  focus:ring-2 focus:outline-none
                  sm:text-sm
                "
              >
                {NEWSLETTER_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset Filter Button */}
            <div className="
              flex items-end
              lg:col-span-1
            ">
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilters}
                title="Reset all filters"
                aria-label="Reset all filters"
                className={`
                  flex w-full items-center justify-center gap-1.5 rounded-lg
                  border px-3 py-2 text-xs font-medium transition-colors
                  ${
                  hasActiveFilters
                    ? `
                      focus:ring-primary
                      border-gray-300 bg-gray-50 text-gray-700
                      hover:bg-gray-100
                      focus:ring-2 focus:outline-none
                    `
                    : `
                      cursor-not-allowed border-gray-200 bg-gray-50/50
                      text-gray-400
                    `
                }
                `}
              >
                <RotateCcw className="size-3.5" />
                <span className="lg:hidden">Reset</span>
              </button>
            </div>
          </div>

          {/* Active filter pills */}
          {hasActiveFilters && (
            <div className="
              mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100
              pt-3 text-xs
            ">
              <span className="text-gray-500">Active filters:</span>
              {selectedCategory !== "All" && (
                <span className="
                  bg-primary/10 text-primary inline-flex items-center gap-1
                  rounded-full px-2.5 py-0.5 text-xs font-medium
                ">
                  Category: {selectedCategory}
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("All")}
                    className="hover:text-accent"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {selectedYear !== "All" && (
                <span className="
                  bg-primary/10 text-primary inline-flex items-center gap-1
                  rounded-full px-2.5 py-0.5 text-xs font-medium
                ">
                  Year: {selectedYear}
                  <button
                    type="button"
                    onClick={() => setSelectedYear("All")}
                    className="hover:text-accent"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {selectedMonth !== "All" && (
                <span className="
                  bg-primary/10 text-primary inline-flex items-center gap-1
                  rounded-full px-2.5 py-0.5 text-xs font-medium
                ">
                  Month: {selectedMonth}
                  <button
                    type="button"
                    onClick={() => setSelectedMonth("All")}
                    className="hover:text-accent"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              {searchQuery.trim() && (
                <span className="
                  bg-primary/10 text-primary inline-flex items-center gap-1
                  rounded-full px-2.5 py-0.5 text-xs font-medium
                ">
                  Query: &quot;{searchQuery}&quot;
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="hover:text-accent"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="
                  text-accent
                  hover:text-accent/80
                  text-xs underline
                "
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Issue Cards Grid */}
        {filteredIssues.length > 0 ? (
          <div className="
            mt-8 grid grid-cols-1 gap-6
            sm:grid-cols-2
            lg:grid-cols-3
          ">
            {filteredIssues.map((issue) => (
              <article
                key={issue.id}
                className="
                  group
                  hover:border-primary/40
                  flex flex-col justify-between overflow-hidden rounded-xl
                  border border-gray-200 bg-white shadow-2xs transition-all
                  duration-300
                  hover:shadow-md
                "
              >
                <div>
                  <div className="
                    relative aspect-16/10 w-full overflow-hidden bg-gray-100
                  ">
                    <Image
                      src={issue.coverImage}
                      alt={issue.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="
                        object-cover transition-transform duration-500
                        group-hover:scale-105
                      "
                    />
                    <div className="
                      absolute top-3 left-3 flex flex-wrap gap-1.5
                    ">
                      <span className="
                        text-2xs text-primary inline-flex items-center
                        rounded-full bg-white/95 px-2.5 py-0.5 font-semibold
                        shadow-xs backdrop-blur-xs
                      ">
                        {issue.category}
                      </span>
                    </div>
                    <div className="
                      text-3xs absolute right-3 bottom-2.5 rounded-md
                      bg-black/60 px-1.5 py-0.5 font-medium text-white
                      backdrop-blur-xs
                    ">
                      Sample Publication
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="
                      text-2xs flex items-center justify-between text-gray-500
                    ">
                      <span className="text-primary font-semibold">
                        {issue.issueNumber}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="size-3" />
                        {issue.date}
                      </span>
                    </div>

                    <h3 className="
                      font-poppins
                      group-hover:text-primary
                      mt-2.5 text-base font-bold text-gray-900 transition-colors
                    ">
                      <Link
                        href={`/newsletter/${issue.slug || issue.id}`}
                        className="focus:underline focus:outline-none"
                      >
                        {issue.title}
                      </Link>
                    </h3>

                    <p className="
                      mt-2 line-clamp-3 text-xs/relaxed text-gray-600
                    ">
                      {issue.description}
                    </p>

                    {issue.tags && issue.tags.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {issue.tags.slice(0, 3).map((tag, tIdx) => (
                          <span
                            key={tIdx}
                            className="
                              text-3xs rounded-md bg-gray-100 px-2 py-0.5
                              text-gray-600
                            "
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="
                  flex items-center justify-between border-t border-gray-100
                  px-5 py-3 text-xs
                ">
                  <Link
                    href={`/newsletter/${issue.slug || issue.id}`}
                    className="
                      text-primary
                      hover:text-accent
                      inline-flex items-center gap-1 font-semibold
                    "
                  >
                    <BookOpen className="size-3.5" />
                    Read Issue
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedIssueForModal(issue)}
                    title="Quick Preview"
                    aria-label={`Quick preview for ${issue.title}`}
                    className="
                      rounded-lg border border-gray-200 bg-white px-2.5 py-2
                      text-xs text-gray-500
                      hover:bg-gray-50 hover:text-gray-800
                    "
                  >
                    Preview
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div
            role="status"
            aria-live="polite"
            className="
              mt-8 rounded-2xl border border-dashed border-gray-300
              bg-gray-50/70 p-10 text-center
            "
          >
            <div className="
              mx-auto flex size-12 items-center justify-center rounded-full
              bg-gray-200 text-gray-500
            ">
              <FolderOpen className="size-6" />
            </div>
            <h3 className="
              font-poppins mt-4 text-base font-semibold text-gray-900
            ">
              No newsletter issues found
            </h3>
            <p className="
              mt-1.5 text-xs text-gray-600
              sm:text-sm
            ">
              No sample issues match your current filter selection. Try adjusting your year, month, or category filters.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-outline px-4 py-2 text-xs font-medium"
              >
                Reset all filters
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Interactive Sample Issue Reader Modal */}
      <NewsletterIssueModal
        issue={selectedIssueForModal}
        onClose={() => setSelectedIssueForModal(null)}
      />
    </>
  );
}
