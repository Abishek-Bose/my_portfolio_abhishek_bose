"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { RevealBlock, RevealLetters, RevealPiece, RevealWords } from "./RevealText";
import StackMark from "./StackMark";
import { useCursorHover, useMagnetic } from "@/lib/CursorContext";
import { REQUEST_CALL_EVENT } from "@/lib/contactEvents";
import { revealViewport } from "@/lib/reveal";
import { siteConfig } from "@/lib/data";
import { sendContactMessage } from "@/lib/contactForm";

const initialFormData = {
  name: "",
  email: "",
  countryCode: "+91",
  phone: "",
  additionalInfo: "",
  requestCallback: false,
};

const countryCodes = [
  { code: "+91", country: "IN", flag: "\u{1F1EE}\u{1F1F3}" },
  { code: "+1", country: "US", flag: "\u{1F1FA}\u{1F1F8}" },
  { code: "+44", country: "UK", flag: "\u{1F1EC}\u{1F1E7}" },
  { code: "+61", country: "AU", flag: "\u{1F1E6}\u{1F1FA}" },
  { code: "+49", country: "DE", flag: "\u{1F1E9}\u{1F1EA}" },
  { code: "+81", country: "JP", flag: "\u{1F1EF}\u{1F1F5}" },
  { code: "+86", country: "CN", flag: "\u{1F1E8}\u{1F1F3}" },
  { code: "+33", country: "FR", flag: "\u{1F1EB}\u{1F1F7}" },
  { code: "+971", country: "AE", flag: "\u{1F1E6}\u{1F1EA}" },
  { code: "+65", country: "SG", flag: "\u{1F1F8}\u{1F1EC}" },
  { code: "+55", country: "BR", flag: "\u{1F1E7}\u{1F1F7}" },
  { code: "+7", country: "RU", flag: "\u{1F1F7}\u{1F1FA}" },
  { code: "+82", country: "KR", flag: "\u{1F1F0}\u{1F1F7}" },
  { code: "+39", country: "IT", flag: "\u{1F1EE}\u{1F1F9}" },
  { code: "+34", country: "ES", flag: "\u{1F1EA}\u{1F1F8}" },
  { code: "+31", country: "NL", flag: "\u{1F1F3}\u{1F1F1}" },
  { code: "+46", country: "SE", flag: "\u{1F1F8}\u{1F1EA}" },
  { code: "+47", country: "NO", flag: "\u{1F1F3}\u{1F1F4}" },
  { code: "+45", country: "DK", flag: "\u{1F1E9}\u{1F1F0}" },
  { code: "+358", country: "FI", flag: "\u{1F1EB}\u{1F1EE}" },
  { code: "+48", country: "PL", flag: "\u{1F1F5}\u{1F1F1}" },
  { code: "+43", country: "AT", flag: "\u{1F1E6}\u{1F1F9}" },
  { code: "+41", country: "CH", flag: "\u{1F1E8}\u{1F1ED}" },
  { code: "+32", country: "BE", flag: "\u{1F1E7}\u{1F1EA}" },
  { code: "+351", country: "PT", flag: "\u{1F1F5}\u{1F1F9}" },
  { code: "+353", country: "IE", flag: "\u{1F1EE}\u{1F1EA}" },
  { code: "+30", country: "GR", flag: "\u{1F1EC}\u{1F1F7}" },
  { code: "+420", country: "CZ", flag: "\u{1F1E8}\u{1F1FF}" },
  { code: "+36", country: "HU", flag: "\u{1F1ED}\u{1F1FA}" },
  { code: "+40", country: "RO", flag: "\u{1F1F7}\u{1F1F4}" },
  { code: "+380", country: "UA", flag: "\u{1F1FA}\u{1F1E6}" },
  { code: "+90", country: "TR", flag: "\u{1F1F9}\u{1F1F7}" },
  { code: "+972", country: "IL", flag: "\u{1F1EE}\u{1F1F1}" },
  { code: "+966", country: "SA", flag: "\u{1F1F8}\u{1F1E6}" },
  { code: "+974", country: "QA", flag: "\u{1F1F6}\u{1F1E6}" },
  { code: "+973", country: "BH", flag: "\u{1F1E7}\u{1F1ED}" },
  { code: "+968", country: "OM", flag: "\u{1F1F4}\u{1F1F2}" },
  { code: "+965", country: "KW", flag: "\u{1F1F0}\u{1F1FC}" },
  { code: "+20", country: "EG", flag: "\u{1F1EA}\u{1F1EC}" },
  { code: "+27", country: "ZA", flag: "\u{1F1FF}\u{1F1E6}" },
  { code: "+234", country: "NG", flag: "\u{1F1F3}\u{1F1EC}" },
  { code: "+254", country: "KE", flag: "\u{1F1F0}\u{1F1EA}" },
  { code: "+255", country: "TZ", flag: "\u{1F1F9}\u{1F1FF}" },
  { code: "+233", country: "GH", flag: "\u{1F1EC}\u{1F1ED}" },
  { code: "+256", country: "UG", flag: "\u{1F1FA}\u{1F1EC}" },
  { code: "+212", country: "MA", flag: "\u{1F1F2}\u{1F1E6}" },
  { code: "+216", country: "TN", flag: "\u{1F1F9}\u{1F1F3}" },
  { code: "+213", country: "DZ", flag: "\u{1F1E9}\u{1F1FF}" },
  { code: "+60", country: "MY", flag: "\u{1F1F2}\u{1F1FE}" },
  { code: "+66", country: "TH", flag: "\u{1F1F9}\u{1F1ED}" },
  { code: "+84", country: "VN", flag: "\u{1F1FB}\u{1F1F3}" },
  { code: "+62", country: "ID", flag: "\u{1F1EE}\u{1F1E9}" },
  { code: "+63", country: "PH", flag: "\u{1F1F5}\u{1F1ED}" },
  { code: "+880", country: "BD", flag: "\u{1F1E7}\u{1F1E9}" },
  { code: "+92", country: "PK", flag: "\u{1F1F5}\u{1F1F0}" },
  { code: "+94", country: "LK", flag: "\u{1F1F1}\u{1F1F0}" },
  { code: "+977", country: "NP", flag: "\u{1F1F3}\u{1F1F5}" },
  { code: "+95", country: "MM", flag: "\u{1F1F2}\u{1F1F2}" },
  { code: "+852", country: "HK", flag: "\u{1F1ED}\u{1F1F0}" },
  { code: "+853", country: "MO", flag: "\u{1F1F2}\u{1F1F4}" },
  { code: "+886", country: "TW", flag: "\u{1F1F9}\u{1F1FC}" },
  { code: "+64", country: "NZ", flag: "\u{1F1F3}\u{1F1FF}" },
  { code: "+679", country: "FJ", flag: "\u{1F1EB}\u{1F1EF}" },
  { code: "+52", country: "MX", flag: "\u{1F1F2}\u{1F1FD}" },
  { code: "+57", country: "CO", flag: "\u{1F1E8}\u{1F1F4}" },
  { code: "+56", country: "CL", flag: "\u{1F1E8}\u{1F1F1}" },
  { code: "+54", country: "AR", flag: "\u{1F1E6}\u{1F1F7}" },
  { code: "+51", country: "PE", flag: "\u{1F1F5}\u{1F1EA}" },
  { code: "+58", country: "VE", flag: "\u{1F1FB}\u{1F1EA}" },
  { code: "+593", country: "EC", flag: "\u{1F1EA}\u{1F1E8}" },
  { code: "+591", country: "BO", flag: "\u{1F1E7}\u{1F1F4}" },
  { code: "+595", country: "PY", flag: "\u{1F1F5}\u{1F1FE}" },
  { code: "+598", country: "UY", flag: "\u{1F1FA}\u{1F1FE}" },
  { code: "+507", country: "PA", flag: "\u{1F1F5}\u{1F1E6}" },
  { code: "+506", country: "CR", flag: "\u{1F1E8}\u{1F1F7}" },
  { code: "+503", country: "SV", flag: "\u{1F1F8}\u{1F1FB}" },
  { code: "+502", country: "GT", flag: "\u{1F1EC}\u{1F1F9}" },
  { code: "+1-876", country: "JM", flag: "\u{1F1EF}\u{1F1F2}" },
  { code: "+1-868", country: "TT", flag: "\u{1F1F9}\u{1F1F9}" },
  { code: "+354", country: "IS", flag: "\u{1F1EE}\u{1F1F8}" },
  { code: "+352", country: "LU", flag: "\u{1F1F1}\u{1F1FA}" },
  { code: "+356", country: "MT", flag: "\u{1F1F2}\u{1F1F9}" },
  { code: "+357", country: "CY", flag: "\u{1F1E8}\u{1F1FE}" },
  { code: "+370", country: "LT", flag: "\u{1F1F1}\u{1F1F9}" },
  { code: "+371", country: "LV", flag: "\u{1F1F1}\u{1F1FB}" },
  { code: "+372", country: "EE", flag: "\u{1F1EA}\u{1F1EA}" },
];

// Filled-input look shared by every field. Width and height are left to each
// field: two utilities for the same property (w-full + w-28) resolve by CSS
// order, not class order, so they must never be combined.
const inputClass =
  "bg-ink text-white placeholder:text-accent-muted px-4 border border-transparent focus:border-accent outline-none transition-colors rounded-none";

export default function ContactSection() {
  const buttonRef = useMagnetic(0.4);
  const buttonHover = useCursorHover("button");
  const textHover = useCursorHover("text");
  const linkHover = useCursorHover("link");
  const [formData, setFormData] = useState(initialFormData);
  // Counter rather than a boolean so every submit re-announces the status.
  const [submitCount, setSubmitCount] = useState(0);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const callbackRef = useRef(null);
  const trapRef = useRef(null);
  // Controller of the request in flight, null when idle.
  const abortRef = useRef(null);
  // Outcome of the last submit; null until the first one.
  const [result, setResult] = useState(null);
  const [sending, setSending] = useState(false);

  // null, "copied" or "failed"; resets itself after 2 seconds.
  const [copyStatus, setCopyStatus] = useState(null);
  const copyTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  const copyEmail = async () => {
    let status = "copied";
    try {
      await navigator.clipboard.writeText(siteConfig.email);
    } catch {
      // Missing API (insecure origin) or a denied permission.
      status = "failed";
    }
    setCopyStatus(status);
    clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyStatus(null), 2000);
  };

  // Drop an in-flight request if the section unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);

  // "Book a call" elsewhere on the page asks this form to switch to callback
  // mode; an event keeps the hero decoupled from the form's state.
  useEffect(() => {
    let focusTimer;
    const onRequestCall = () => {
      setFormData((prev) => ({ ...prev, requestCallback: true }));
      // Focus after the anchor's jump to #contact, which runs once this event
      // returns and resets focus to the page. preventScroll leaves its smooth
      // scroll alone; reading DOM values keeps the listener from going stale.
      // With every field filled, the ticked checkbox takes focus instead, so
      // the switch to callback mode is still announced.
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        const target =
          [nameRef, emailRef, phoneRef].find(
            (ref) => ref.current && !ref.current.value.trim()
          ) ?? callbackRef;
        target.current?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(REQUEST_CALL_EVENT, onRequestCall);
    return () => {
      window.removeEventListener(REQUEST_CALL_EVENT, onRequestCall);
      clearTimeout(focusTimer);
    };
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Subject and body are built from the current input so a mailto: fallback
  // carries the whole message, including edits made after a failed send.
  const buildSubject = () =>
    formData.requestCallback
      ? `Call request from ${formData.name}`
      : `Portfolio enquiry from ${formData.name}`;

  const buildMailtoUrl = () => {
    const phone = formData.phone.trim()
      ? `${formData.countryCode} ${formData.phone.trim()}`
      : "\u2014";
    const body = [
      `Name: ${formData.name}`,
      `Email: ${formData.email}`,
      `Phone: ${phone}`,
      `Call back requested: ${formData.requestCallback ? "Yes" : "No"}`,
      "",
      "Additional info:",
      formData.additionalInfo,
    ].join("\r\n");
    return `mailto:${siteConfig.email}?subject=${encodeURIComponent(
      buildSubject()
    )}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // The only guard against a second send: the button stays enabled to keep
    // focus, and a ref (unlike the sending state) is already set for a second
    // submit in the same tick.
    if (abortRef.current) return;

    // No form key configured: hand the message to the visitor's email app.
    // Fields are kept: if no mail app picks up the link, the visitor can still
    // copy their message instead of losing it.
    if (!siteConfig.contactFormKey) {
      setResult({ kind: "mailto" });
      setSubmitCount((n) => n + 1);
      window.location.href = buildMailtoUrl();
      return;
    }

    const firstName = formData.name.trim().split(/\s+/)[0];
    const callback = formData.requestCallback;

    // Spam trap: bots tick the hidden box. They get the same thanks, no email.
    if (trapRef.current?.checked) {
      setResult({ kind: "sent", firstName, callback });
      setSubmitCount((n) => n + 1);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);
    // Clear the last outcome so an old "Thanks" or failure line is not shown
    // next to a retry that is still running.
    setResult(null);
    const outcome = await sendContactMessage(
      {
        accessKey: siteConfig.contactFormKey,
        subject: buildSubject(),
        name: formData.name,
        email: formData.email,
        phone: formData.phone.trim()
          ? `${formData.countryCode} ${formData.phone.trim()}`
          : "",
        message: formData.additionalInfo,
        requestCallback: formData.requestCallback,
      },
      { signal: controller.signal }
    );
    if (controller.signal.aborted) return;
    abortRef.current = null;
    setSending(false);
    setSubmitCount((n) => n + 1);
    if (outcome.ok) {
      // Text fields are read-only while sending, so this clears only what
      // was actually sent.
      setFormData(initialFormData);
      setResult({ kind: "sent", firstName, callback });
    } else {
      setResult({ kind: outcome.reason });
    }
  };

  return (
    <section id="contact" className="py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Explicit grid-cols-1 (minmax(0,1fr)): an implicit auto column would
            grow to the form's min-content width and overflow phones. */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-start">
          <div>
          <RevealBlock>
            <h2 className="text-display font-medium leading-tight text-white">
              {/* nowrap keeps the mark glued to "Let's", so it never starts a
                  line. The lg half-width column fits the full phrase only
                  around 1100-1300px, so "Talk" always takes its own line there
                  instead of jumping between layouts as the window resizes.
                  Real spaces keep the accessible text "Let's Talk". */}
              <span className="whitespace-nowrap">
                <RevealLetters
                  text="Let's"
                  from="left"
                  delay={0.1}
                  className="inline-block"
                />{" "}
                <RevealPiece delay={0.2} className="inline-block align-baseline mx-[0.04em]">
                  <StackMark className="inline-block h-[0.95em] w-auto align-baseline" />
                </RevealPiece>
              </span>{" "}
              <RevealLetters
                text="Talk"
                from="right"
                delay={0.25}
                className="inline-block lg:block"
              />
              {/* The arrow's own line. Its window stays inline-block inside
                  it: as a block, the window's negative margin would leak out
                  of the heading instead of giving the line its height back. */}
              <span className="block">
                <RevealPiece delay={0.4}>{"\u2192"}</RevealPiece>
              </span>
            </h2>
          </RevealBlock>

          {/* Direct details, for visitors who would rather not use the form. */}
          <motion.dl
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport(0.2)}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-10 lg:mt-14 space-y-6"
          >
            <div>
              <dt className="text-xs uppercase tracking-widest text-accent-muted mb-2">
                Email
              </dt>
              <dd className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <a
                  href={`mailto:${siteConfig.email}`}
                  {...linkHover}
                  className="text-base lg:text-lg text-white break-all hover:text-accent transition-colors"
                >
                  {siteConfig.email}
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  {...linkHover}
                  className="text-xs uppercase tracking-wider text-accent-muted hover:text-accent transition-colors touch-ui:min-h-11"
                >
                  {/* Live region exists before its text changes, so the new
                      status is announced. */}
                  <span aria-live="polite">
                    {copyStatus === "copied"
                      ? "[Copied]"
                      : copyStatus === "failed"
                        ? "[Copy failed]"
                        : "[Copy]"}
                  </span>
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-accent-muted mb-2">
                Based in
              </dt>
              <dd className="text-base lg:text-lg text-white">
                {`${siteConfig.location} · ${siteConfig.timezone}`}
              </dd>
            </div>
          </motion.dl>
          </div>

          <motion.form
            onSubmit={handleSubmit}
            aria-busy={sending}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={revealViewport(0.2)}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="bg-dark-tertiary p-6 sm:p-8 lg:p-10 rounded-sm space-y-6"
          >
            <RevealBlock as="h3" className="text-xl lg:text-2xl font-medium mb-8 text-white">
              <RevealWords text="Have a project in mind?" />
            </RevealBlock>

            <div {...textHover}>
              <label htmlFor="name" className="text-sm text-foreground block mb-2">
                Your name
              </label>
              <input
                type="text"
                ref={nameRef}
                id="name"
                name="name"
                autoComplete="name"
                value={formData.name}
                onChange={handleChange}
                readOnly={sending}
                required
                className={`${inputClass} w-full h-14`}
                placeholder="Your name"
              />
            </div>

            <div {...textHover}>
              <label htmlFor="email" className="text-sm text-foreground block mb-2">
                Your email
              </label>
              <input
                type="email"
                ref={emailRef}
                id="email"
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                readOnly={sending}
                required
                className={`${inputClass} w-full h-14`}
                placeholder="your@email.com"
              />
            </div>

            <div>
              <label htmlFor="phone" className="text-sm text-foreground block mb-2">
                Phone number
              </label>
              <div className="flex gap-2">
                <select
                  id="countryCode"
                  aria-label="Country code"
                  name="countryCode"
                  value={formData.countryCode}
                  onChange={handleChange}
                  className={`${inputClass} w-28 h-14 shrink-0`}
                >
                  {countryCodes.map((c) => (
                    <option key={c.code} value={c.code} className="bg-dark">
                      {c.flag} {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  ref={phoneRef}
                  id="phone"
                  name="phone"
                  autoComplete="tel-national"
                  inputMode="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  readOnly={sending}
                  required={formData.requestCallback}
                  aria-describedby={
                    formData.requestCallback ? "phone-hint" : undefined
                  }
                  className={`${inputClass} flex-1 min-w-0 h-14`}
                  placeholder="Phone number"
                />
              </div>
              {formData.requestCallback && (
                <p id="phone-hint" className="text-sm text-accent-muted mt-2">
                  Needed so I can call you back
                </p>
              )}
            </div>

            <div {...textHover}>
              <label
                htmlFor="additionalInfo"
                className="text-sm text-foreground block mb-2"
              >
                Anything else you&apos;d like me to know?
              </label>
              <textarea
                id="additionalInfo"
                name="additionalInfo"
                value={formData.additionalInfo}
                onChange={handleChange}
                readOnly={sending}
                rows={4}
                className={`${inputClass} w-full py-4 resize-none`}
                placeholder="Anything else you'd like to share..."
              />
            </div>

            {/* Spam trap: off-screen and out of the tab order, so only bots
                tick it. */}
            <div
              aria-hidden="true"
              className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
            >
              <input
                type="checkbox"
                ref={trapRef}
                name="botcheck"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                ref={callbackRef}
                id="requestCallback"
                name="requestCallback"
                checked={formData.requestCallback}
                onChange={handleChange}
                className="w-4 h-4 accent-accent"
              />
              <label htmlFor="requestCallback" className="text-sm text-accent-muted">
                Call me back
              </label>
            </div>

            {/* Wrapper keeps the always-present (empty) status region from
                adding space-y gap under the button before any submit. */}
            <div>
              <div className="flex justify-end">
                {/* aria-disabled rather than disabled: disabling the focused
                    button would drop keyboard focus to the page while the
                    message sends. handleSubmit ignores repeat submits. */}
                <motion.button
                  ref={buttonRef}
                  type="submit"
                  aria-disabled={sending}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                  className="bg-accent text-ink font-medium px-8 py-4 rounded-sm hover:bg-accent/85 active:bg-accent/85 transition-colors aria-disabled:opacity-60"
                  {...buttonHover}
                >
                  {sending ? "Sending..." : "Send message"}
                </motion.button>
              </div>

              {/* Live region must exist before its content changes or screen
                  readers may skip the announcement; the keyed span is swapped
                  on each submit so repeats are announced too. */}
              <p
                role="status"
                aria-live="polite"
                className="text-sm text-accent-muted"
              >
                {/* The button label already says so on screen; this tells
                    screen readers the send has started. */}
                {sending && <span className="sr-only">Sending your message.</span>}
                {result && (
                  <span key={submitCount} className="block mt-8 wrap-break-word">
                    {result.kind === "mailto" && (
                      <>
                        Your email app should open with your message ready to
                        send. If it doesn&apos;t, email me directly at{" "}
                        <a
                          href={`mailto:${siteConfig.email}`}
                          {...linkHover}
                          className="text-accent underline"
                        >
                          {siteConfig.email}
                        </a>
                        .
                      </>
                    )}
                    {result.kind === "sent" && (
                      <>
                        {/* A name of only spaces passes `required`. */}
                        Thanks{result.firstName ? `, ${result.firstName}` : ""}.
                        Your message is on its way
                        {result.callback
                          ? ", and I will call you back."
                          : ", and I will reply by email."}
                      </>
                    )}
                    {/* Failure links are built at render time so they carry
                        any edits made after the failed send. They stay on one
                        line so the cursor frames the link, not both lines. */}
                    {result.kind === "rate-limited" && (
                      <>
                        Too many messages from your connection just now. Your
                        message is still here, so you can try again later or{" "}
                        <a
                          href={buildMailtoUrl()}
                          {...linkHover}
                          className="text-accent underline whitespace-nowrap"
                        >
                          email me directly
                        </a>
                        .
                      </>
                    )}
                    {(result.kind === "rejected" ||
                      result.kind === "network") && (
                      <>
                        That did not send, but your message is still here. You
                        can{" "}
                        <a
                          href={buildMailtoUrl()}
                          {...linkHover}
                          className="text-accent underline whitespace-nowrap"
                        >
                          email me directly
                        </a>{" "}
                        instead.
                      </>
                    )}
                  </span>
                )}
              </p>
            </div>
          </motion.form>
        </div>
      </div>
    </section>
  );
}
