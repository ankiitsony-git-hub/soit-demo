"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, CheckCircle2, AlertCircle, ArrowLeft, Loader2 } from "lucide-react";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage(
        "No unsubscribe token was provided in the link. Please check your email and open the complete unsubscribe link."
      );
    }
  }, [token]);

  const handleConfirmUnsubscribe = async () => {
    if (!token) return;

    setStatus("loading");
    setMessage("");

    try {
      const response = await fetch("/api/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      let data: { success?: boolean; message?: string } = {};
      try {
        data = await response.json();
      } catch {
        // Fallback if response was not JSON
      }

      if (response.ok && data.success) {
        setStatus("success");
        setMessage(
          data.message ||
            "You have been successfully unsubscribed from the SoIT RGPV Newsletter."
        );
      } else {
        setStatus("error");
        setMessage(
          data.message ||
            (response.status === 404
              ? "Unsubscribe service is temporarily unavailable. Please try again later."
              : "Unable to unsubscribe with the provided token.")
        );
      }
    } catch {
      setStatus("error");
      setMessage(
        "A network connection error occurred. Please try again or contact the department."
      );
    }
  };

  return (
    <div className="
      mx-auto max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-md
      sm:p-10
    ">
      <div className="flex items-center gap-3 border-b border-gray-100 pb-5">
        <span className="
          bg-primary/10 text-primary flex size-10 items-center justify-center
          rounded-xl
        ">
          <Mail className="size-5" />
        </span>
        <div>
          <h1 className="
            font-poppins text-xl font-bold text-gray-900
            sm:text-2xl
          ">
            Newsletter Unsubscribe
          </h1>
          <p className="text-xs text-gray-500">
            School of Information Technology, RGPV Bhopal
          </p>
        </div>
      </div>

      <div className="mt-6">
        {status === "success" ? (
          <div
            role="status"
            className="
              rounded-xl border border-green-200 bg-green-50 p-5 text-green-900
            "
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600" />
              <div>
                <h2 className="text-base font-semibold">Unsubscribed Successfully</h2>
                <p className="mt-1 text-sm text-green-800">{message}</p>
                <p className="mt-2 text-xs text-green-700">
                  You will no longer receive monthly newsletter campaigns. You can re-subscribe anytime from the website if you change your mind.
                </p>
                <div className="mt-5">
                  <Link
                    href="/"
                    className="
                      btn-primary inline-flex items-center gap-2 text-xs
                      font-semibold
                    "
                  >
                    <ArrowLeft className="size-3.5" />
                    Return to SoIT Homepage
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm/relaxed text-gray-700">
              To protect your subscription against automated email security scanners,
              please confirm that you wish to opt out of the SoIT monthly newsletter.
            </p>

            {status === "error" && (
              <div
                role="alert"
                className="
                  text-accent mt-4 flex items-start gap-2.5 rounded-lg border
                  border-red-200 bg-red-50 p-3.5 text-xs font-medium
                "
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            <div className="
              mt-6 flex flex-col gap-3
              sm:flex-row
            ">
              <button
                type="button"
                onClick={handleConfirmUnsubscribe}
                disabled={status === "loading" || !token}
                className="
                  btn-primary flex-1 justify-center text-sm font-semibold
                  disabled:cursor-not-allowed disabled:opacity-50
                "
              >
                {status === "loading" ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Processing...
                  </span>
                ) : (
                  "Confirm Unsubscribe"
                )}
              </button>

              <Link
                href="/newsletter"
                className="btn-outline justify-center text-sm font-semibold"
              >
                Keep Subscription
              </Link>
            </div>

            <p className="text-2xs mt-5 text-center text-gray-400">
              Secure one-click unsubscribe mechanism • SoIT RGPV
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <main className="
      min-h-screen bg-slate-50/60 py-16
      sm:py-24
    ">
      <div className="section-container">
        <Suspense
          fallback={
            <div className="
              mx-auto max-w-lg rounded-2xl border border-gray-200 bg-white p-10
              text-center shadow-md
            ">
              <Loader2 className="text-primary mx-auto size-6 animate-spin" />
              <p className="mt-3 text-sm text-gray-600">Loading unsubscribe confirmation...</p>
            </div>
          }
        >
          <UnsubscribeContent />
        </Suspense>
      </div>
    </main>
  );
}
