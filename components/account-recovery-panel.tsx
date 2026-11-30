"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  accountRecoveryErrorMessage,
  beginGuestEmailLink,
  GUEST_RECOVERY_WARNING,
  type IdentityState,
  identityStateFromUser,
  sendReturningSignInLink,
  signOutRecoverableUser,
} from "@/lib/auth/recoverable-identity";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { safeErrorMessage } from "@/lib/ux/safe-error";
import { AccountDataControls } from "./account-data-controls";

async function getTrustedIdentity() {
  const response = await fetch("/auth/identity", { cache: "no-store", credentials: "include" });
  if (!response.ok) return { data: { user: null }, error: { message: "Identity lookup failed" } };
  return {
    data: (await response.json()) as {
      user: { id: string; email?: string; is_anonymous?: boolean } | null;
    },
    error: null,
  };
}

const identityClient = () => {
  const client = createBrowserSupabaseClient();
  return {
    auth: {
      getTrustedIdentity,
      getUser: () => client.auth.getUser(),
      updateUser: (...parameters: Parameters<typeof client.auth.updateUser>) =>
        client.auth.updateUser(...parameters),
      signInWithOtp: (...parameters: Parameters<typeof client.auth.signInWithOtp>) =>
        client.auth.signInWithOtp(...parameters),
      signOut: () => client.auth.signOut(),
    },
  };
};
const confirmationRedirect = (next: string) => {
  const url = new URL("/auth/confirm", window.location.origin);
  url.searchParams.set("next", next);
  return url.toString();
};

export function AccountRecoveryPanel({
  onboarding = false,
  confirmationNext = "/profile",
  offerContinue = true,
  continueHref = "/",
  continueLabel = "Continue as guest",
  initialIntent = "protect",
  showDataControls = true,
}: {
  onboarding?: boolean;
  confirmationNext?: string;
  offerContinue?: boolean;
  continueHref?: string;
  continueLabel?: string;
  initialIntent?: "protect" | "signin";
  showDataControls?: boolean;
}) {
  const router = useRouter();
  const [identity, setIdentity] = useState<IdentityState | null>(null);
  const [identityAttempt, setIdentityAttempt] = useState(0);
  const [intent, setIntent] = useState(initialIntent);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let request = 0;
    let previous: { id: string | null; identity: IdentityState } | null = null;
    async function checkIdentity() {
      const currentRequest = ++request;
      try {
        const result = await getTrustedIdentity();
        if (!active || currentRequest !== request) return;
        if (result.error) throw new Error("Identity lookup failed");
        const { user } = result.data;
        const id = user?.id ?? null;
        const current = identityStateFromUser(user);
        if (previous) {
          if (
            previous.id !== id ||
            previous.identity.status !== current.status ||
            previous.identity.email !== current.email
          ) {
            // Reload Player-owned inputs throughout the page when another tab changes the session.
            if (onboarding && previous.id !== id) window.location.replace("/");
            else window.location.reload();
          }
          return;
        }
        previous = { id, identity: current };
        setError("");
        setIdentity(current);
      } catch {
        if (active && currentRequest === request && !previous)
          setError("Account status is unavailable. Please try again.");
      }
    }
    function checkWhenVisible() {
      if (document.visibilityState === "visible") void checkIdentity();
    }
    void checkIdentity();
    document.addEventListener("visibilitychange", checkWhenVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", checkWhenVisible);
    };
  }, [identityAttempt, onboarding]);

  async function requestEmailLink(returning: boolean) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      if (returning) {
        await sendReturningSignInLink(
          identityClient(),
          email,
          confirmationRedirect(onboarding ? "/" : confirmationNext),
        );
        setMessage("If a linked Sound Uncharted account exists for that email, check your inbox.");
      } else {
        await beginGuestEmailLink(identityClient(), email, confirmationRedirect(confirmationNext));
        setMessage("Check your inbox to finish protecting this guest Player.");
      }
    } catch (cause) {
      setError(accountRecoveryErrorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    setError("");
    try {
      await signOutRecoverableUser(identityClient());
      setIdentity({
        status: "UNAUTHENTICATED",
        authenticated: false,
        anonymous: false,
        recoverable: false,
        email: null,
      });
      setPending(false);
      router.push("/profile");
      router.refresh();
    } catch {
      setError(safeErrorMessage("AUTH"));
      setPending(false);
    }
  }

  if (!identity)
    return (
      <section className="panel account-recovery" aria-label="Account access">
        <p role={error ? "alert" : "status"}>{error || "Checking account protection…"}</p>
        {error ? (
          <button
            className="action-button action-button--secondary"
            type="button"
            onClick={() => {
              setError("");
              setIdentityAttempt((attempt) => attempt + 1);
            }}
          >
            Retry account status
          </button>
        ) : null}
      </section>
    );

  if (identity.status !== "RECOVERABLE") {
    const isGuest = identity.status === "GUEST";
    const returning = !isGuest || intent === "signin";
    return (
      <section
        className={
          isGuest ? "panel account-recovery account-recovery--guest" : "panel account-recovery"
        }
        aria-labelledby="account-access-title"
      >
        <div>
          <p className="eyebrow">{isGuest ? "GUEST PLAYER" : "ACCOUNT ACCESS"}</p>
          <h2 id="account-access-title">
            {returning ? "Return to a protected Player" : "Protect your progress"}
          </h2>
          {returning ? (
            <p>Enter the email you already use for Sound Uncharted.</p>
          ) : (
            <p className="guest-warning">{GUEST_RECOVERY_WARNING}</p>
          )}
        </div>
        {isGuest ? (
          <button
            className="action-button action-button--secondary"
            disabled={pending}
            type="button"
            onClick={() => {
              setIntent(returning ? "protect" : "signin");
              setEmail("");
              setMessage("");
              setError("");
            }}
          >
            {returning ? "Back to protecting this guest Player" : "Sign in to an existing account"}
          </button>
        ) : null}
        {isGuest && returning ? (
          <p className="guest-warning" id="guest-switch-warning">
            Opening the sign-in link in this browser switches you to your existing Player. Your
            guest practice stays with this guest Player. To keep the guest available here, open
            Profile in a different browser or browser profile and request and open the link there.
          </p>
        ) : null}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void requestEmailLink(returning);
          }}
        >
          <label className="account-recovery__field">
            {returning ? <span>Linked email</span> : <span>Email for recovery</span>}
            <input
              aria-describedby={isGuest && returning ? "guest-switch-warning" : undefined}
              autoComplete="email"
              disabled={pending}
              inputMode="email"
              placeholder="you@example.com"
              required
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
                setMessage("");
              }}
            />
          </label>
          <button className="action-button action-button--primary" disabled={pending} type="submit">
            {returning ? "Email me a sign-in link" : "Protect your progress"}
          </button>
          {message ? <p role="status">{message}</p> : null}
          {error ? <p role="alert">{error}</p> : null}
        </form>
        {!isGuest ? (
          <Link className="action-button action-button--secondary" href="/onboarding">
            Start a new guest Player
          </Link>
        ) : onboarding && offerContinue ? (
          <Link className="action-button action-button--secondary" href={continueHref}>
            {continueLabel}
          </Link>
        ) : null}
        {isGuest && showDataControls && (offerContinue || !onboarding) ? (
          <AccountDataControls recoverable={false} />
        ) : null}
      </section>
    );
  }

  return (
    <section
      className="panel account-recovery account-recovery--protected"
      aria-labelledby="protected-account-title"
    >
      <div>
        <p className="eyebrow">PROTECTED ACCOUNT</p>
        <h2 id="protected-account-title">Protected / recoverable account</h2>
        <p>
          Linked email: <strong>{identity.email}</strong>. You can recover this Player from another
          browser or device using a passwordless sign-in link.
        </p>
      </div>
      <button
        className="action-button action-button--secondary"
        disabled={pending}
        type="button"
        onClick={() => void signOut()}
      >
        Sign out
      </button>
      {onboarding && offerContinue ? (
        <Link className="action-button action-button--primary" href={continueHref}>
          {continueLabel === "Continue as guest" ? "Enter the app" : continueLabel}
        </Link>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      {showDataControls && (offerContinue || !onboarding) ? (
        <AccountDataControls recoverable />
      ) : null}
    </section>
  );
}
