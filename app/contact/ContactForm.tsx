"use client";

import Button from "@/components/Button";
import { useEffect, useRef, useState, FormEvent } from "react";
import { CONTACT_TOPICS, type ContactTopicId } from "@/lib/contact-topics";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import {
  EMAIL_REGEX,
  HONEYPOT_FIELD,
  minMessageLength,
} from "@/lib/contact-validation";

type Status = "idle" | "submitting" | "success" | "error";
type Step = 1 | 2 | 3;

const SOCIALS = [
  {
    name: "LinkedIn",
    href: "https://linkedin.com/in/hasithaea",
    icon: (
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.15 1.45-2.15 2.94v5.67H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 110-4.13 2.06 2.06 0 010 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.8 0 0 .78 0 1.75v20.5C0 23.22.8 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.75V1.75C24 .78 23.2 0 22.22 0z" />
    ),
  },
  {
    name: "X",
    href: "https://x.com/hasithaea",
    icon: (
      <path d="M18.9 1.6h3.68l-8.04 9.19 9.46 12.5h-7.4l-5.8-7.59-6.63 7.59H.48l8.6-9.83L0 1.6h7.59l5.24 6.93 6.07-6.93zm-1.29 19.5h2.04L6.5 3.68H4.31L17.61 21.1z" />
    ),
  },
  {
    name: "Discord",
    href: "https://discord.com/users/hasithaea",
    icon: (
      <path d="M20.32 4.37a19.8 19.8 0 00-4.9-1.52.07.07 0 00-.08.04c-.21.38-.45.86-.61 1.25a18.3 18.3 0 00-5.48 0 12.6 12.6 0 00-.63-1.25.08.08 0 00-.08-.04c-1.7.3-3.36.8-4.9 1.52a.07.07 0 00-.03.03C.53 8.7-.32 12.9.1 17.05a.08.08 0 00.03.06 19.9 19.9 0 006 3.03.08.08 0 00.08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 00-.04-.11 13.1 13.1 0 01-1.87-.9.08.08 0 010-.13c.13-.09.25-.19.37-.28a.08.08 0 01.08-.01c3.93 1.8 8.18 1.8 12.06 0a.08.08 0 01.08.01c.12.1.24.19.37.28a.08.08 0 010 .13c-.6.35-1.22.65-1.87.9a.08.08 0 00-.04.11c.36.7.78 1.37 1.23 2a.08.08 0 00.08.03 19.85 19.85 0 006-3.03.08.08 0 00.03-.06c.5-4.8-.83-8.97-3.52-12.65a.06.06 0 00-.03-.03zM8.02 14.6c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.17 1.1 2.15 2.42 0 1.34-.95 2.42-2.15 2.42zm7.97 0c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.17 1.1 2.15 2.42 0 1.34-.94 2.42-2.15 2.42z" />
    ),
  },
];

const inputStyles =
  "w-full bg-bg-primary border border-border-color rounded-xl px-4 py-3 text-base text-text-primary placeholder:text-text-muted/40 outline-none transition-all duration-200 focus:border-accent focus:ring-4 focus:ring-accent/15 disabled:opacity-50";

const errorInputStyles =
  "border-status-bad/60 focus:border-status-bad focus:ring-status-bad/15";

const labelStyles =
  "mb-2 block font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-text-muted";

const STEP_TITLES: Record<Step, string> = {
  1: "First, what should I call you?",
  2: "What is this about?",
  3: "Where can I reach you?",
};

// field - step
const STEP_FIELDS: Record<Step, string[]> = {
  1: ["name"],
  2: ["topic"],
  3: ["email", "message"],
};

// Field key
const FOCUS_IDS: Record<string, string> = {
  name: "name",
  topic: `topic-${CONTACT_TOPICS[0].id}`,
  email: "email",
  message: "message",
};

function Spinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4 animate-spin motion-reduce:animate-none"
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        className="opacity-25"
      />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ErrorNotice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="mt-4 flex items-start gap-3 rounded-xl border border-status-bad/30 bg-status-bad/10 px-4 py-3 text-sm text-status-bad animate-fade-in"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v5M12 16.5v.5" />
      </svg>
      <p>{children}</p>
    </div>
  );
}

function formatWait(seconds: number) {
  if (seconds < 60) return "a minute";
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

function getErrorMessage(res: Response, data: { error?: string }) {
  if (res.status === 429) {
    const seconds = Number(res.headers.get("Retry-After"));
    return seconds > 0
      ? `You've sent a few messages already. Please try again in ${formatWait(seconds)}.`
      : "Too many messages. Please try again later.";
  }
  if (res.status >= 500) {
    return "Something went wrong on my side. Please try again in a moment.";
  }
  return data.error ?? "Something went wrong. Please try again.";
}

export default function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState("");
  const [topic, setTopic] = useState<ContactTopicId | "">("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [verifyFailed, setVerifyFailed] = useState(false);

  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const turnstileRef = useRef<TurnstileInstance>(null);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    stepHeadingRef.current?.focus();
  }, [step]);

  const selectedTopic = CONTACT_TOPICS.find((t) => t.id === topic);

  function clearFieldError(key: string) {
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  }

  function resetAll() {
    setName("");
    setTopic("");
    setEmail("");
    setMessage("");
    setStep(1);
    setStatus("idle");
    setErrorMessage("");
    setFieldErrors({});
    setTurnstileToken("");
    setVerifyFailed(false);
  }

  function validateCurrentStep(): Record<string, string> {
    const errors: Record<string, string> = {};

    if (step === 1) {
      if (!name.trim()) {
        errors.name = "Please tell me what to call you.";
      } else if (name.trim().length < 2) {
        errors.name = "Your name needs to be at least 2 characters.";
      }
    }

    if (step === 2) {
      if (!topic) {
        errors.topic = "Please select a topic so I know what this is about.";
      }
    }

    if (step === 3) {
      if (!email.trim()) {
        errors.email = "An email address is required so I can reply.";
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errors.email = "That email address doesn't look quite right.";
      }

      const min = minMessageLength(topic);
      if (!message.trim()) {
        errors.message = "Please write a message.";
      } else if (message.trim().length < min) {
        errors.message = `Your message is a bit too short (minimum ${min} characters).`;
      }

      if (!turnstileToken) {
        errors.turnstile = "Please wait for the verification to finish, then try again.";
      }
    }
    return errors;
  }

  function focusFirstError(errors: Record<string, string>) {
    const firstKey = STEP_FIELDS[step].find((key) => errors[key]);
    if (firstKey) document.getElementById(FOCUS_IDS[firstKey])?.focus();
  }

  function resetTurnstile() {
  turnstileRef.current?.reset();
  setTurnstileToken("");
}

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "submitting") return;
    setErrorMessage("");

    const errors = validateCurrentStep();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    if (step === 1) {
      setName((n) => n.trim());
      setStatus("idle");
      setStep(2);
      return;
    }
    if (step === 2) {
      setStatus("idle");
      setStep(3);
      return;
    }

    setStatus("submitting");
    const website = new FormData(e.currentTarget).get(HONEYPOT_FIELD); // honeypot

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          topic,
          email: email.trim(),
          message: message.trim(),
          turnstileToken,
          [HONEYPOT_FIELD]: website,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        setStatus("error");
        setErrorMessage(getErrorMessage(res, data));
        resetTurnstile();
        return;
      }

      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMessage("Network error. Check your connection and try again.");
      resetTurnstile();
    }
  }

  if (status === "success") {
    const firstName = name.trim().split(" ")[0];
    return (
      <div className="flex min-h-screen w-full items-center justify-center pt-24 pb-16">
        <div className="max-w-md w-full text-center relative animate-fade-in">
          <div className="mx-auto mb-6 h-px w-10 bg-accent" />
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-accent">
            Message sent
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-text-primary">
            Thanks, {firstName}. I&apos;ll get back to you soon.
          </h1>
          <p className="mt-3 text-[15px] text-text-muted leading-relaxed">
            I&apos;ll reply to {email.trim()}.
          </p>
          <Button variant="link" className="mt-8" onClick={resetAll}>
            Send another message
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center pt-24">
      <div className="max-w-xl w-full relative pb-16 animate-fade-in">
        <h1 className="text-3xl sm:text-4xl leading-tight font-semibold tracking-tight text-text-primary">
          Say hello, or pitch me something.
        </h1>
        <p className="mt-3.5 text-[15px] text-text-muted leading-relaxed">
          Roles, projects, technical questions. I read every message myself
          and reply personally.
        </p>

        {/* Form Panel */}
        <div className="rounded-2xl border border-border-color bg-bg-surface p-6 sm:p-8 mt-9 shadow-sm">
          {/* noValidate */}
          <form onSubmit={handleSubmit} noValidate className="relative">
            {/* Honeypot field */}
            <input
              type="text"
              name={HONEYPOT_FIELD}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute left-[9999px] h-0 w-0 overflow-hidden"
            />

            {/* Progress bar */}
            <div className="mb-8 flex gap-2" aria-hidden="true">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
                    s <= step ? "bg-accent" : "bg-border-color"
                  }`}
                />
              ))}
            </div>

            <div key={step} className="min-h-75 animate-fade-in">
              <div className="space-y-2 mb-6">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-accent">
                  Step {step} of 3
                </span>
                <h2
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-2xl font-semibold tracking-tight text-text-primary outline-none"
                >
                  {STEP_TITLES[step]}
                </h2>
              </div>

              <div className="space-y-5">
                {step === 1 && (
                  <div className="animate-fade-in">
                    <label htmlFor="name" className="sr-only">
                      Name
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      maxLength={100}
                      autoComplete="name"
                      value={name}
                      aria-invalid={!!fieldErrors.name}
                      aria-describedby={
                        fieldErrors.name ? "name-error" : undefined
                      }
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError("name");
                      }}
                      className={`${inputStyles} ${fieldErrors.name ? errorInputStyles : ""}`}
                      placeholder="Your name"
                    />
                    {fieldErrors.name && (
                      <p
                        id="name-error"
                        role="alert"
                        className="mt-2 text-sm font-medium text-status-bad animate-fade-in"
                      >
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                )}

                {step === 2 && (
                  <fieldset
                    className="space-y-3 animate-fade-in"
                    aria-describedby={
                      fieldErrors.topic ? "topic-error" : undefined
                    }
                  >
                    <legend className="sr-only">Topic</legend>
                    {CONTACT_TOPICS.map((t) => (
                      <label
                        key={t.id}
                        className="flex cursor-pointer items-center rounded-xl border border-border-color bg-bg-primary px-4 py-3.5 text-[15px] text-text-primary transition-all duration-200 hover:border-accent/40 has-checked:border-accent has-checked:bg-accent/5 has-focus-visible:ring-4 has-focus-visible:ring-accent/15"
                      >
                        <input
                          id={`topic-${t.id}`}
                          type="radio"
                          name="topic"
                          value={t.id}
                          checked={topic === t.id}
                          onChange={() => {
                            setTopic(t.id);
                            clearFieldError("topic");
                          }}
                          className="sr-only"
                        />
                        {t.label}
                      </label>
                    ))}
                    {fieldErrors.topic && (
                      <p
                        id="topic-error"
                        role="alert"
                        className="mt-2 text-sm font-medium text-status-bad animate-fade-in"
                      >
                        {fieldErrors.topic}
                      </p>
                    )}
                  </fieldset>
                )}

                {step === 3 && (
                  <div className="space-y-5 animate-fade-in">
                    <div>
                      <label htmlFor="email" className={labelStyles}>
                        Email
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        maxLength={200}
                        autoComplete="email"
                        value={email}
                        disabled={status === "submitting"}
                        aria-invalid={!!fieldErrors.email}
                        aria-describedby={
                          fieldErrors.email ? "email-error" : undefined
                        }
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError("email");
                        }}
                        className={`${inputStyles} ${fieldErrors.email ? errorInputStyles : ""}`}
                        placeholder="you@example.com"
                      />
                      {fieldErrors.email && (
                        <p
                          id="email-error"
                          role="alert"
                          className="mt-2 text-sm font-medium text-status-bad animate-fade-in"
                        >
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="message" className={labelStyles}>
                        Message
                      </label>
                      {selectedTopic && (
                        <p
                          id="message-hint"
                          className="mb-2 text-sm text-text-muted"
                        >
                          {selectedTopic.hint}
                        </p>
                      )}
                      <textarea
                        id="message"
                        name="message"
                        rows={4}
                        maxLength={5000}
                        value={message}
                        disabled={status === "submitting"}
                        aria-invalid={!!fieldErrors.message}
                        aria-describedby={
                          [
                            selectedTopic ? "message-hint" : "",
                            fieldErrors.message ? "message-error" : "",
                          ]
                            .filter(Boolean)
                            .join(" ") || undefined
                        }
                        onChange={(e) => {
                          setMessage(e.target.value);
                          clearFieldError("message");
                        }}
                        className={`${inputStyles} ${fieldErrors.message ? errorInputStyles : ""} resize-none`}
                        placeholder="Write your message"
                      />
                      {fieldErrors.message && (
                        <p
                          id="message-error"
                          role="alert"
                          className="mt-2 text-sm font-medium text-status-bad animate-fade-in"
                        >
                          {fieldErrors.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <Turnstile
                        ref={turnstileRef}
                        siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                        options={{
                          theme: "dark",
                          appearance: "interaction-only",
                          action: "contact",
                          retry: "auto",
                          retryInterval: 4000,
                        }}
                        onSuccess={(t) => {
                          setTurnstileToken(t);
                          setVerifyFailed(false);
                          clearFieldError("turnstile");
                        }}
                        onExpire={() => setTurnstileToken("")}
                        onError={() => {
                          setTurnstileToken("");
                          setVerifyFailed(true);
                        }}
                      />

                    </div>
                  </div>
                )}
              </div>
            </div>

            {status === "error" && <ErrorNotice>{errorMessage}</ErrorNotice>}
            {step === 3 && verifyFailed && !turnstileToken && (
              <ErrorNotice>
                Verification couldn&apos;t complete. Try turning off extensions or a VPN,
                or use another browser.
              </ErrorNotice>
            )}

            {/* Navigation */}
            <div className="mt-8 flex items-center justify-between gap-4 border-t border-border-color/40 pt-6">
              {step > 1 ? (
                <Button
                  variant="outline"
                  type="button"
                  disabled={status === "submitting"}
                  onClick={() => {
                    setStep((s) => (s - 1) as Step);
                    setFieldErrors({});
                    setErrorMessage("");
                    setStatus("idle");
                    setTurnstileToken("");
                    setVerifyFailed(false);
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M15 19l-7-7 7-7" />
                  </svg>
                  Back
                </Button>
              ) : (
                <div /> // spacer
              )}

              <Button
                variant="solid"
                type="submit"
                disabled={status === "submitting" || (step === 3 && !turnstileToken)}
                aria-busy={status === "submitting"}
                className="inline-flex w-auto items-center justify-center gap-2 px-8"
              >
                {step < 3 ? (
                  "Next"
                ) : status === "submitting" ? (
                  <>
                    <Spinner />
                    Sending…
                  </>
                ) : !turnstileToken ? (
                  <>
                    <Spinner />
                    Verifying…
                  </>
                ) : (
                  "Send message"
                )}
              </Button>
            </div>
          </form>
        </div>

        {/* Social Row */}
        <div className="mt-8 flex items-center justify-center gap-6">
          {SOCIALS.map((social) => (
            <a
              key={social.name}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.name}
              className="group flex items-center gap-2 text-text-muted transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-2 py-1"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-current transition-colors duration-200"
              >
                {social.icon}
              </svg>
              <span className="font-mono text-[11px] tracking-wide transition-colors duration-200">
                {social.name}
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
