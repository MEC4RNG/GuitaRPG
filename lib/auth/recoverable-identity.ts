export type AuthIdentityUser = {
  id: string;
  email?: string;
  email_confirmed_at?: string;
  is_anonymous?: boolean;
};

type AuthError = { message?: string; code?: string; status?: number };
type AuthResult<T> = { data: T; error: AuthError | null };

export type RecoverableIdentityClient = {
  auth: {
    getTrustedIdentity?(): PromiseLike<AuthResult<{ user: AuthIdentityUser | null }>>;
    getUser(): PromiseLike<AuthResult<{ user: AuthIdentityUser | null }>>;
    updateUser(
      attributes: { email: string },
      options: { emailRedirectTo: string },
    ): PromiseLike<AuthResult<{ user: AuthIdentityUser | null }>>;
    signInWithOtp(credentials: {
      email: string;
      options: { emailRedirectTo: string; shouldCreateUser: false };
    }): PromiseLike<AuthResult<{ user: AuthIdentityUser | null }>>;
    signOut(): PromiseLike<{ error: AuthError | null }>;
  };
};

export type IdentityState =
  | {
      status: "UNAUTHENTICATED";
      authenticated: false;
      anonymous: false;
      recoverable: false;
      email: null;
    }
  | { status: "GUEST"; authenticated: true; anonymous: true; recoverable: false; email: null }
  | {
      status: "RECOVERABLE";
      authenticated: true;
      anonymous: false;
      recoverable: true;
      email: string;
    };

export const GUEST_RECOVERY_WARNING =
  "This guest Player is tied to this browser session. Signing out, clearing site data, or losing this session may make it unrecoverable. Link an email to protect access and sign in on another device.";

const recoveryMessages = {
  invalidEmail: "Enter a valid email address.",
  rateLimit: "Too many email requests. Please wait a few minutes before trying again.",
  recipientRestricted:
    "The email service can’t send a confirmation to this address. You can keep practicing here as a guest.",
  linkingDisabled:
    "Email linking is unavailable on this site. You can keep practicing here as a guest.",
  linkDeclined:
    "That email can’t be linked to this guest Player. Your current guest progress has not been changed. To return to an existing Player, use the sign-in option.",
  guestRequired:
    "Only a signed-in guest Player can protect progress this way. Refresh this page to check your account.",
  identityUnavailable: "Account status is unavailable. Please try again.",
  unavailable: "The account service couldn’t complete this request. Please try again.",
} as const;

class AccountRecoveryError extends Error {
  constructor(readonly reason: keyof typeof recoveryMessages) {
    super(recoveryMessages[reason]);
  }
}

export function accountRecoveryErrorMessage(cause: unknown): string {
  return cause instanceof AccountRecoveryError
    ? recoveryMessages[cause.reason]
    : recoveryMessages.unavailable;
}

export function identityStateFromUser(user: AuthIdentityUser | null): IdentityState {
  if (!user)
    return {
      status: "UNAUTHENTICATED",
      authenticated: false,
      anonymous: false,
      recoverable: false,
      email: null,
    };

  if (user.is_anonymous === true)
    return {
      status: "GUEST",
      authenticated: true,
      anonymous: true,
      recoverable: false,
      email: null,
    };

  // With email confirmations enabled, Supabase only clears the authoritative
  // anonymous claim after the email-change token has been verified. The
  // browser user shape does not consistently repeat email_confirmed_at.
  if (user.email)
    return {
      status: "RECOVERABLE",
      authenticated: true,
      anonymous: false,
      recoverable: true,
      email: user.email,
    };

  return {
    status: "GUEST",
    authenticated: true,
    anonymous: true,
    recoverable: false,
    email: null,
  };
}

export async function readIdentityState(client: RecoverableIdentityClient) {
  const result = await (client.auth.getTrustedIdentity?.() ?? client.auth.getUser());
  if (result.error) throw new AccountRecoveryError("identityUnavailable");
  return identityStateFromUser(result.data.user);
}

function normalizedEmail(email: string) {
  const value = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new AccountRecoveryError("invalidEmail");
  return value;
}

function guestLinkError({ code, status }: AuthError) {
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || status === 429)
    return new AccountRecoveryError("rateLimit");
  if (code === "email_address_invalid") return new AccountRecoveryError("invalidEmail");
  if (code === "email_address_not_authorized")
    return new AccountRecoveryError("recipientRestricted");
  if (code === "email_provider_disabled" || code === "manual_linking_disabled")
    return new AccountRecoveryError("linkingDisabled");
  if (
    status === 0 ||
    (status !== undefined && status >= 500) ||
    code === "request_timeout" ||
    code === "unexpected_failure"
  )
    return new AccountRecoveryError("unavailable");
  return new AccountRecoveryError("linkDeclined");
}

export async function beginGuestEmailLink(
  client: RecoverableIdentityClient,
  email: string,
  emailRedirectTo: string,
) {
  const address = normalizedEmail(email);
  const current = await readIdentityState(client);
  if (current.status !== "GUEST") throw new AccountRecoveryError("guestRequired");

  const result = await client.auth.updateUser({ email: address }, { emailRedirectTo });
  if (result.error) throw guestLinkError(result.error);
  return { requested: true as const };
}

export async function sendReturningSignInLink(
  client: RecoverableIdentityClient,
  email: string,
  emailRedirectTo: string,
) {
  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail(email),
    options: { emailRedirectTo, shouldCreateUser: false },
  });

  if (error?.status === 0) throw new AccountRecoveryError("unavailable");
  if (error?.code === "over_request_rate_limit") throw new AccountRecoveryError("rateLimit");
  // Recipient-specific responses, including mail delivery failures, may differ
  // between a registered address and one blocked by shouldCreateUser: false.
  return { accepted: true as const };
}

export async function signOutRecoverableUser(client: RecoverableIdentityClient) {
  const current = await readIdentityState(client);
  if (current.status !== "RECOVERABLE")
    throw new Error(
      "Guest Players cannot sign out because their progress may become unrecoverable.",
    );
  const result = await client.auth.signOut();
  if (result.error) throw new Error("Unable to sign out. Please try again.");
}
