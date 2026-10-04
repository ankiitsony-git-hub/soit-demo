"use client";

import { useRef, useState } from "react";
import { MapPin, ExternalLink } from "lucide-react";
import {
  isDisposableEmail,
  disposableEmailMessage,
  normalizeCoordinatorPhone,
  isValidGoogleDriveUrl,
  invalidGoogleDriveUrlMessage,
} from "@/lib/events/submission";
import {
  submissionConsent,
  submissionConsentVersion,
  submissionGuidelines,
} from "@/lib/events/policy";
import { siteContact } from "@lib/siteContact";

export default function Contact({
  initialMode = "contact",
}: {
  initialMode?: "contact" | "event";
} = {}) {
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const submission = useRef<{ payload: string; key: string } | null>(null);
  const [receipt, setReceipt] = useState("");
  const [eventData, setEventData] = useState({
    title: "",
    organizer: "",
    coordinatorName: "",
    coordinatorPhone: "",
    location: "",
    start: "",
    end: "",
    registrationUrl: "",
    documentUrl: "",
  });

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: initialMode === "event" ? "event-request" : "",
    message: "",
  });

  const mode = formData.subject === "event-request" ? "event" : "contact";

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const validateForm = () => {
    const errors: Record<string, string> = {};
    const name = formData.name.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const subject = formData.subject.trim();
    const message = formData.message.trim();

    // Name: required, max 100
    if (!name) {
      errors.name = "Name is required";
    } else if (name.length > 100) {
      errors.name = "Name cannot exceed 100 characters";
    }

    // Email: required, format, max 254
    const emailRegex = /^[^s@]+@[^s@]+.[^s@]+$/;
    if (!email) {
      errors.email = "Email is required";
    } else if (!emailRegex.test(email)) {
      errors.email = "Email is invalid";
    } else if (email.length > 254) {
      errors.email = "Email cannot exceed 254 characters";
    }

    if (mode === "event" && isDisposableEmail(email)) {
      errors.email = disposableEmailMessage;
    }

    if (mode === "contact") {
      // Phone: optional, max 30
      if (phone && phone.length > 30) {
        errors.phone = "Phone number cannot exceed 30 characters";
      }

      // Subject: optional, max 100
      if (subject && subject.length > 100) {
        errors.subject = "Subject cannot exceed 100 characters";
      }
    }

    // Message: required, min 5, max 5000
    if (!message) {
      errors.message = mode === "event" ? "Event description is required" : "Message is required";
    } else if (message.length < 5) {
      errors.message = "Message is too short (minimum 5 characters)";
    } else if (message.length > 5000) {
      errors.message = "Message cannot exceed 5000 characters";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setConsentAccepted(false);
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (name === "email" && mode === "event") {
      if (isDisposableEmail(value)) {
        setFormErrors((prev) => ({ ...prev, email: disposableEmailMessage }));
      }
    }
    if (name === "subject") {
      setSubmitSuccess(false);
      setSubmitError("");
      setReceipt("");
      setFormErrors({});
    }
    if (submitError) {
      setSubmitError("");
    }
  };

  const handleSubmit = async (
    e?: React.FormEvent<HTMLFormElement>,
    confirmed = false,
  ) => {
    e?.preventDefault();

    if (isSubmitting) return;
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError("");
    setSubmitSuccess(false);

    try {
      if (mode === "event") {
        if (
          !eventData.title.trim() ||
          !eventData.organizer.trim() ||
          !eventData.coordinatorName.trim() ||
          !eventData.location.trim() ||
          !eventData.start ||
          !eventData.end
        ) {
          throw new Error("Please complete the required event fields.");
        }
        const start = `${eventData.start}:00+05:30`;
        const end = `${eventData.end}:00+05:30`;
        if (!Number.isFinite(Date.parse(start))) {
          throw new Error("Choose a valid start date and time.");
        }
        if (!Number.isFinite(Date.parse(end)) || Date.parse(end) <= Date.now()) {
          throw new Error("The end date and time must be in the future.");
        }
        if (Date.parse(end) <= Date.parse(start)) {
          throw new Error("The end date and time must be after the start.");
        }
        if (
          eventData.registrationUrl &&
          !eventData.registrationUrl.startsWith("https://")
        ) {
          throw new Error("Use a registration link beginning with https://.");
        }
        if (
          eventData.documentUrl &&
          !isValidGoogleDriveUrl(eventData.documentUrl)
        ) {
          throw new Error(invalidGoogleDriveUrlMessage);
        }
        const coordinatorPhone = normalizeCoordinatorPhone(
          eventData.coordinatorPhone,
        );
        if (!coordinatorPhone) {
          throw new Error(
            "Enter the coordinator’s contact number with country code, for example +91 98765 43210.",
          );
        }
        if (!confirmed) {
          setConsentAccepted(false);
          confirmationDialog.current?.showModal();
          return;
        }
        if (!consentAccepted) {
          throw new Error("Please read and accept the submission guidelines.");
        }
        confirmationDialog.current?.close();
        const payload = JSON.stringify({
          name: formData.name,
          email: formData.email,
          description: formData.message,
          ...eventData,
          coordinatorPhone,
          start,
          end,
          category: "soit-event",
          consentAccepted: true,
          consentVersion: submissionConsentVersion,
        });
        if (submission.current?.payload !== payload) {
          submission.current = { payload, key: crypto.randomUUID() };
        }
        const response = await fetch("/api/event-requests", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": submission.current.key,
          },
          body: payload,
          signal: AbortSignal.timeout(30_000),
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to submit event.");
        }
        setReceipt(`${result.message} Request ID: ${result.requestId}`);
        submission.current = null;
        setEventData({
          title: "",
          organizer: "",
          coordinatorName: "",
          coordinatorPhone: "",
          location: "",
          start: "",
          end: "",
          registrationUrl: "",
          documentUrl: "",
        });
        setSubmitSuccess(true);
        setFormData({
          name: "",
          email: "",
          phone: "",
          subject: initialMode === "event" ? "event-request" : "",
          message: "",
        });
        setFormErrors({});
      } else {
        const response = await fetch("/api/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        });

        const data = (await response.json().catch(() => null)) as {
          success?: boolean;
          message?: string;
        } | null;

        if (!response.ok || !data?.success) {
          setSubmitError(
            data?.message ||
              "Unable to send your message right now. Please try again.",
          );
          return;
        }

        setSubmitSuccess(true);
        setFormData({
          name: "",
          email: "",
          phone: "",
          subject: "",
          message: "",
        });
        setFormErrors({});
      }
    } catch (error) {
      if (mode === "event") {
        setSubmitError(
          error instanceof Error && error.name === "TimeoutError"
            ? "Confirmation is taking longer than expected. Your request may have been saved. Retry with the same details to avoid a duplicate."
            : error instanceof Error
              ? error.message
              : "Failed to send. Please try again later.",
        );
      } else {
        setSubmitError(
          "Unable to send your message right now. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
      if (confirmed) setConsentAccepted(false);
    }
  };

  return (
    <section id="contact" className="section-container mt-10 bg-gray-50">
      <div className="container mx-auto">
        <div className="fade-up mb-12 text-center">
          <h2
            className="
              text-primary mb-4 text-3xl font-bold
              md:text-4xl
            "
          >
            Contact Us
          </h2>
          <p className="mx-auto max-w-2xl text-gray-600">
            {mode === "event"
              ? "Share a campus event for review. All event dates and times use Indian Standard Time (IST)."
              : "Have questions about our programs or admissions? Reach out to us and we'll get back to you soon."}
          </p>
          <div className="bg-accent mx-auto mt-4 h-1 w-20"></div>
        </div>

        <div
          className="
            grid grid-cols-1 gap-8
            lg:grid-cols-2
          "
        >
          {/* Contact Information */}
          <div className="fade-up">
            <div className="rounded-lg bg-white p-6 shadow-md">
              <h3 className="text-primary mb-6 text-2xl font-semibold">
                Get in Touch
              </h3>

              <div className="space-y-4">
                <div className="flex items-start">
                  <div className="bg-primary/10 mr-4 rounded-full p-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="text-primary size-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">Address</h4>
                    <p className="text-gray-600">{siteContact.address}</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <div className="bg-primary/10 mr-4 rounded-full p-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="text-primary size-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">Email</h4>
                    <a
                      href={`mailto:${siteContact.email}`}
                      className="hover:text-primary text-gray-600 transition-colors"
                    >
                      {siteContact.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start">
                  <div className="bg-primary/10 mr-4 rounded-full p-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="text-primary size-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">Phone</h4>
                    <a
                      href={siteContact.phoneLink}
                      className="hover:text-primary text-gray-600 transition-colors"
                    >
                      {siteContact.phoneDisplay}
                    </a>
                  </div>
                </div>
              </div>

              {/* Map Section */}
              <div className="mt-8">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="flex items-center font-medium text-gray-900">
                    <MapPin className="text-primary mr-2 size-5" />
                    Location
                  </h4>
                  <a
                    href={siteContact.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="
                      text-primary hover:text-primary/80 flex items-center text-sm
                      transition-colors
                    "
                  >
                    <ExternalLink className="mr-1 size-4" />
                    Open in Google Maps
                  </a>
                </div>

                {/* Embed Map Iframe */}
                <div
                  className="
                    h-100 overflow-hidden rounded-lg bg-gray-200 shadow-inner
                  "
                >
                  <iframe
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    scrolling="no"
                    marginHeight={0}
                    marginWidth={0}
                    src={siteContact.mapsEmbedUrl}
                    title="SoIT RGPV Location"
                    className="size-full"
                  ></iframe>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="fade-up" style={{ transitionDelay: "0.2s" }}>
            <div className="rounded-lg bg-white p-6 shadow-md">
              <h3 className="text-primary mb-6 text-2xl font-semibold">
                {mode === "event" ? "Submit Campus Event" : "Send a Message"}
              </h3>

              {submitSuccess ? (
                <div
                  className="
                    mb-6 rounded-lg border border-green-200 bg-green-50 px-4
                    py-3 text-green-700
                  "
                >
                  {mode === "event"
                    ? "Thank you! Your event request has been submitted for review."
                    : "Thank you for your message! We'll get back to you soon."}
                </div>
              ) : null}

              {receipt && (
                <p className="mb-4 rounded-lg bg-blue-50 p-4 text-sm text-blue-700">
                  {receipt}
                </p>
              )}

              {submitError ? (
                <div
                  className="
                    mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3
                    text-red-700
                  "
                >
                  {submitError}
                </div>
              ) : null}

              {mode === "event" && (
                <aside
                  className="mb-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-700"
                  aria-label="Event submission guidelines"
                >
                  <h4 className="mb-2 font-semibold">Submission guidelines</h4>
                  <p>{submissionGuidelines}</p>
                </aside>
              )}

              <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
                <div className="mb-4">
                  <label
                    htmlFor="subject"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Subject
                  </label>
                  <select
                    id="subject"
                    name="subject"
                    disabled={isSubmitting}
                    aria-controls={mode === "event" ? "event-details" : undefined}
                    value={formData.subject}
                    onChange={handleChange}
                    className={`
                      focus:ring-primary
                      w-full rounded-lg border px-3 py-2
                      focus:ring-2 focus:outline-none
                      ${
                        formErrors.subject
                          ? "border-red-500"
                          : "border-gray-300"
                      }
                    `}
                  >
                    <option value="">Select a subject</option>
                    <option value="event-request">Request Event Listing</option>
                    <option value="admissions">Admissions Inquiry</option>
                    <option value="programs">Program Information</option>
                    <option value="research">Research Opportunities</option>
                    <option value="general">General Question</option>
                    <option value="other">Other</option>
                  </select>
                  {formErrors.subject && (
                    <p className="mt-1 text-xs text-red-500">
                      {formErrors.subject}
                    </p>
                  )}
                </div>

                {mode === "event" && (
                  <div
                    id="event-details"
                    className="
                      mb-4 grid gap-4
                      md:grid-cols-2
                    "
                  >
                    {(
                      [
                        ["title", "Event title", "text"],
                        ["organizer", "Organizing organization / club", "text"],
                        [
                          "coordinatorName",
                          "Event coordinator / person in charge",
                          "text",
                        ],
                        [
                          "coordinatorPhone",
                          "Coordinator contact number (with country code)",
                          "tel",
                        ],
                        ["location", "Location", "text"],
                        ["start", "Start (IST)", "datetime-local"],
                        ["end", "End (IST)", "datetime-local"],
                        [
                          "registrationUrl",
                          "Registration link (optional, HTTPS)",
                          "url",
                        ],
                      ] as const
                    ).map(([key, label, type]) => (
                      <label
                        key={key}
                        className="block text-sm font-medium text-gray-700"
                      >
                        {label}
                        {key !== "registrationUrl" ? " *" : ""}
                        <input
                          type={type}
                          required={key !== "registrationUrl"}
                          maxLength={
                            key === "registrationUrl"
                              ? 2048
                              : key === "location"
                                ? 240
                                : key === "coordinatorName"
                                  ? 120
                                  : 160
                          }
                          disabled={isSubmitting}
                          placeholder={
                            key === "coordinatorPhone"
                              ? "+91 98765 43210"
                              : undefined
                          }
                          value={eventData[key]}
                          onChange={(e) => {
                            setConsentAccepted(false);
                            setEventData({
                              ...eventData,
                              [key]: e.target.value,
                            });
                          }}
                          className="
                            focus:ring-primary
                            mt-2 w-full rounded-lg border border-gray-300 px-3 py-2
                            focus:ring-2 focus:outline-none
                          "
                        />
                      </label>
                    ))}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700">
                        Supporting Document / Official Circular
                        <input
                          type="url"
                          disabled={isSubmitting}
                          placeholder="https://drive.google.com/..."
                          maxLength={2048}
                          value={eventData.documentUrl}
                          onChange={(e) => {
                            setConsentAccepted(false);
                            setEventData({
                              ...eventData,
                              documentUrl: e.target.value,
                            });
                          }}
                          className="
                            focus:ring-primary
                            mt-2 w-full rounded-lg border border-gray-300 px-3 py-2
                            focus:ring-2 focus:outline-none
                          "
                        />
                      </label>
                      <p className="mt-1 text-xs text-gray-500">
                        Upload your circular, signed draft, authority-approved document, or other supporting proof to Google Drive and paste the shareable Drive link here. Make sure the reviewing authority has access to the file.
                      </p>
                    </div>
                  </div>
                )}

                <div
                  className="
                    mb-4 grid grid-cols-1 gap-4
                    md:grid-cols-2
                  "
                >
                  <div>
                    <label
                      htmlFor="name"
                      className="mb-2 block text-sm font-medium text-gray-700"
                    >
                      Full Name *
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      maxLength={100}
                      value={formData.name}
                      onChange={handleChange}
                      className={`
                        focus:ring-primary
                        w-full rounded-lg border px-3 py-2
                        focus:ring-2 focus:outline-none
                        ${
                          formErrors.name ? "border-red-500" : "border-gray-300"
                        }
                      `}
                      placeholder="Your full name"
                    />
                    {formErrors.name && (
                      <p className="mt-1 text-xs text-red-500">
                        {formErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="email"
                      className="mb-2 block text-sm font-medium text-gray-700"
                    >
                      Email Address *
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      aria-invalid={Boolean(formErrors.email)}
                      aria-describedby={formErrors.email ? "email-error" : undefined}
                      maxLength={254}
                      value={formData.email}
                      onChange={handleChange}
                      className={`
                        focus:ring-primary
                        w-full rounded-lg border px-3 py-2
                        focus:ring-2 focus:outline-none
                        ${
                          formErrors.email
                            ? "border-red-500"
                            : "border-gray-300"
                        }
                      `}
                      placeholder="your.email@example.com"
                    />
                    {formErrors.email && (
                      <p id="email-error" role="alert" className="mt-1 text-xs text-red-500">
                        {formErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                {mode === "contact" && (
                  <div className="mb-4">
                    <label
                      htmlFor="phone"
                      className="mb-2 block text-sm font-medium text-gray-700"
                    >
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      maxLength={30}
                      value={formData.phone}
                      onChange={handleChange}
                      className={`
                        focus:ring-primary
                        w-full rounded-lg border px-3 py-2
                        focus:ring-2 focus:outline-none
                        ${
                          formErrors.phone
                            ? "border-red-500"
                            : "border-gray-300"
                        }
                      `}
                      placeholder="+91 XXXXX XXXXX"
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-xs text-red-500">
                        {formErrors.phone}
                      </p>
                    )}
                  </div>
                )}

                <div className="mb-6">
                  <label
                    htmlFor="message"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    {mode === "event" ? "Event description *" : "Message *"}
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    rows={5}
                    maxLength={5000}
                    value={formData.message}
                    onChange={handleChange}
                    className={`
                      focus:ring-primary
                      w-full rounded-lg border px-3 py-2
                      focus:ring-2 focus:outline-none
                      ${
                        formErrors.message
                          ? "border-red-500"
                          : "border-gray-300"
                      }
                    `}
                    placeholder={
                      mode === "event"
                        ? "Describe the event, audience, and purpose..."
                        : "Please describe your inquiry or question..."
                    }
                  ></textarea>
                  {formErrors.message && (
                    <p className="mt-1 text-xs text-red-500">
                      {formErrors.message}
                    </p>
                  )}
                </div>

                <div
                  className="
                    flex flex-col gap-4
                    md:flex-row
                  "
                >
                  <button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      (mode === "event" && isDisposableEmail(formData.email))
                    }
                    className="
                      btn-primary flex flex-1 items-center justify-center
                      disabled:cursor-not-allowed disabled:opacity-50
                    "
                  >
                    {isSubmitting ? (
                      <>
                        <svg
                          className="mr-2 -ml-1 size-4 animate-spin text-white"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          ></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Sending...
                      </>
                    ) : mode === "event" ? (
                      "Submit Event"
                    ) : (
                      "Send Message"
                    )}
                  </button>
                </div>
              </form>
              <dialog
                ref={confirmationDialog}
                aria-labelledby="submission-confirmation-title"
                onCancel={() => setConsentAccepted(false)}
                className="
                  m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl
                  overflow-y-auto rounded-lg border border-gray-200 bg-white p-6
                  text-gray-700 shadow-xl
                  backdrop:bg-black/50
                "
              >
                <h3
                  id="submission-confirmation-title"
                  className="text-primary mb-4 text-xl font-semibold"
                >
                  Confirm event submission
                </h3>
                <p className="mb-4 text-sm">
                  Please review your event details, organizer information, coordinator contact details and links before submitting. Your request will be sent for administrative review. Submission does not guarantee approval.
                </p>
                <dl className="mb-4 space-y-2 text-sm">
                  <div>
                    <dt className="font-semibold">Event</dt>
                    <dd>{eventData.title}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Organization / club</dt>
                    <dd>{eventData.organizer}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Coordinator</dt>
                    <dd>
                      {eventData.coordinatorName} — {eventData.coordinatorPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Contact email</dt>
                    <dd>{formData.email}</dd>
                  </div>
                  {eventData.documentUrl && (
                    <div>
                      <dt className="font-semibold">Supporting document</dt>
                      <dd className="break-all">{eventData.documentUrl}</dd>
                    </div>
                  )}
                </dl>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-1 size-5 shrink-0"
                  />
                  <span>{submissionConsent}</span>
                </label>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="rounded-lg border border-gray-300 px-4 py-2"
                    onClick={() => {
                      confirmationDialog.current?.close();
                      setConsentAccepted(false);
                    }}
                  >
                    Go back
                  </button>
                  <button
                    type="button"
                    className="btn-primary disabled:opacity-50"
                    disabled={!consentAccepted || isSubmitting}
                    onClick={() => handleSubmit(undefined, true)}
                  >
                    Confirm event submission request
                  </button>
                </div>
              </dialog>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
