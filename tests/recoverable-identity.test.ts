import { describe, expect, it, vi } from "vitest";

import {
  accountRecoveryErrorMessage,
  beginGuestEmailLink,
  identityStateFromUser,
  readIdentityState,
  sendReturningSignInLink,
  signOutRecoverableUser,
  type RecoverableIdentityClient,
} from "@/lib/auth/recoverable-identity";

const guest = {
  id: "11111111-1111-4111-8111-111111111111",
  is_anonymous: true,
};
const permanent = {
  id: guest.id,
  email: "player@example.test",
  email_confirmed_at: "2026-10-01T12:00:00Z",
  is_anonymous: false,
};
const confirmation = "https://example.test/auth/confirm?next=/profile";

function clientFor(user: typeof guest | typeof permanent | null) {
  return {
    auth: {
      getTrustedIdentity: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      updateUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      signInWithOtp: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  } as unknown as RecoverableIdentityClient;
}

describe("DATA-003 recoverable identity boundary", () => {
  it("derives unauthenticated, guest, and verified recoverable state from trusted Auth users", () => {
    expect(identityStateFromUser(null).status).toBe("UNAUTHENTICATED");
    expect(identityStateFromUser(guest)).toMatchObject({ status: "GUEST", recoverable: false });
    expect(identityStateFromUser(permanent)).toEqual({
      status: "RECOVERABLE",
      authenticated: true,
      anonymous: false,
      recoverable: true,
      email: "player@example.test",
    });
    expect(identityStateFromUser({ ...permanent, email_confirmed_at: undefined }).status).toBe(
      "RECOVERABLE",
    );
    expect(identityStateFromUser({ id: guest.id, email: permanent.email }).status).toBe(
      "RECOVERABLE",
    );
    expect(identityStateFromUser({ id: guest.id, is_anonymous: false }).status).toBe("GUEST");
  });

  it("prefers the trusted same-origin identity read in browser flows", async () => {
    const client = clientFor(permanent);
    await expect(readIdentityState(client)).resolves.toMatchObject({
      status: "RECOVERABLE",
      email: permanent.email,
    });
    expect(client.auth.getUser).not.toHaveBeenCalled();
  });

  it("links an email through updateUser in the current guest context", async () => {
    const client = clientFor(guest);
    await expect(
      beginGuestEmailLink(
        client,
        " Player@Example.Test ",
        "http://localhost:3000/auth/confirm?next=/profile",
      ),
    ).resolves.toEqual({ requested: true });
    expect(client.auth.updateUser).toHaveBeenCalledWith(
      { email: "player@example.test" },
      { emailRedirectTo: "http://localhost:3000/auth/confirm?next=/profile" },
    );
  });

  it("uses no-create semantics for returning passwordless sign-in", async () => {
    const client = clientFor(null);
    await sendReturningSignInLink(
      client,
      "player@example.test",
      "http://localhost:3000/auth/confirm?next=/profile",
    );
    expect(client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: "player@example.test",
      options: {
        emailRedirectTo: "http://localhost:3000/auth/confirm?next=/profile",
        shouldCreateUser: false,
      },
    });
  });

  it("allows sign-out only for a verified recoverable account", async () => {
    const protectedClient = clientFor(permanent);
    await signOutRecoverableUser(protectedClient);
    expect(protectedClient.auth.signOut).toHaveBeenCalledOnce();

    const guestClient = clientFor(guest);
    await expect(signOutRecoverableUser(guestClient)).rejects.toThrow(
      "Guest Players cannot sign out",
    );
    expect(guestClient.auth.signOut).not.toHaveBeenCalled();
  });

  it("normalizes a linking conflict without exposing provider details or changing session", async () => {
    const client = clientFor(guest);
    vi.mocked(client.auth.updateUser).mockResolvedValue({
      data: { user: null },
      error: { message: "A user with this email address has already been registered" },
    });
    await expect(
      beginGuestEmailLink(
        client,
        "used@example.test",
        "http://localhost:3000/auth/confirm?next=/profile",
      ),
    ).rejects.toThrow("Your current guest progress has not been changed");
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: "email_address_not_authorized" }, "can’t send a confirmation to this address"],
    [{ code: "email_provider_disabled" }, "Email linking is unavailable"],
    [{ code: "manual_linking_disabled" }, "Email linking is unavailable"],
    [{ code: "over_email_send_rate_limit" }, "wait a few minutes"],
    [{ status: 429 }, "wait a few minutes"],
    [{ code: "email_address_invalid" }, "valid email address"],
    [{ code: "email_exists" }, "To return to an existing Player"],
    [{ status: 503 }, "account service couldn’t complete this request"],
    [{ status: 0 }, "account service couldn’t complete this request"],
  ] as const)("gives safe guest guidance for %o", async (error, message) => {
    const client = clientFor(guest);
    vi.mocked(client.auth.updateUser).mockResolvedValue({
      data: { user: null },
      error: { ...error, message: "Internal provider diagnostics about player@example.test" },
    });
    const result = await beginGuestEmailLink(client, permanent.email, confirmation).catch(
      accountRecoveryErrorMessage,
    );
    expect(result).toEqual(expect.stringContaining(message));
    expect(result).not.toMatch(/provider diagnostics|player@example\.test/i);
    expect(client.auth.signOut).not.toHaveBeenCalled();
    expect(client.auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { code: "otp_disabled" },
    { code: "user_not_found" },
    { code: "user_banned" },
    { code: "email_provider_disabled" },
    { code: "email_address_not_authorized" },
    { code: "over_email_send_rate_limit", status: 429 },
    { code: "unexpected_failure", status: 500 },
  ])("returns the same sign-in result across recipient-dependent responses: %o", async (error) => {
    const client = clientFor(guest);
    vi.mocked(client.auth.signInWithOtp).mockResolvedValue({ data: { user: null }, error });
    await expect(sendReturningSignInLink(client, permanent.email, confirmation)).resolves.toEqual({
      accepted: true,
    });
    expect(client.auth.updateUser).not.toHaveBeenCalled();
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: "over_request_rate_limit", status: 429 }, "wait a few minutes"],
    [{ status: 0 }, "account service couldn’t complete this request"],
  ] as const)(
    "reports a returning sign-in failure independent of account existence: %o",
    async (error, message) => {
      const client = clientFor(null);
      vi.mocked(client.auth.signInWithOtp).mockResolvedValue({ data: { user: null }, error });
      await expect(
        sendReturningSignInLink(client, permanent.email, confirmation).catch(
          accountRecoveryErrorMessage,
        ),
      ).resolves.toEqual(expect.stringContaining(message));
    },
  );

  it("validates the address before either request", async () => {
    const client = clientFor(guest);
    for (const request of [beginGuestEmailLink, sendReturningSignInLink]) {
      await expect(
        request(client, "an@address@example.test", confirmation).catch(accountRecoveryErrorMessage),
      ).resolves.toBe("Enter a valid email address.");
    }
    expect(client.auth.updateUser).not.toHaveBeenCalled();
    expect(client.auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("keeps unexpected exceptions out of account messages", async () => {
    const client = clientFor(guest);
    vi.mocked(client.auth.signInWithOtp).mockRejectedValue(
      new TypeError("Sensitive transport detail"),
    );
    const message = await sendReturningSignInLink(client, permanent.email, confirmation).catch(
      accountRecoveryErrorMessage,
    );
    expect(message).toEqual(
      expect.stringContaining("account service couldn’t complete this request"),
    );
    expect(message).not.toMatch(/transport detail/i);
  });
});
