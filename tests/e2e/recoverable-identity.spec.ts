import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const mailUrl = process.env.SUPABASE_MAIL_URL ?? "http://127.0.0.1:54324";

function confirmationLink(html: string) {
  const decoded = html.replaceAll("&amp;", "&").replaceAll("&#x3D;", "=");
  return decoded.match(/https?:\/\/[^\s"'<>]+\/auth\/confirm\?[^\s"'<>]+/)?.[0] ?? null;
}

async function inbucketHtml(request: APIRequestContext, email: string) {
  const mailbox = encodeURIComponent(email.split("@")[0]);
  const list = await request.get(`${mailUrl}/api/v1/mailbox/${mailbox}`);
  if (!list.ok()) return null;
  const messages = (await list.json()) as Array<{ id?: string; ID?: string }>;
  if (!messages.length) return null;
  const detail = await request.get(
    `${mailUrl}/api/v1/mailbox/${mailbox}/${messages[0].id ?? messages[0].ID}`,
  );
  if (!detail.ok()) return null;
  const message = (await detail.json()) as {
    body?: { html?: string };
    HTML?: string;
    html?: string;
  };
  return message.body?.html ?? message.HTML ?? message.html ?? null;
}

async function mailpitHtml(request: APIRequestContext, email: string) {
  const list = await request.get(
    `${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
  );
  if (!list.ok()) return null;
  const result = (await list.json()) as { messages?: Array<{ ID?: string; id?: string }> };
  const message = result.messages?.[0];
  if (!message) return null;
  const detail = await request.get(`${mailUrl}/api/v1/message/${message.ID ?? message.id}`);
  if (!detail.ok()) return null;
  const body = (await detail.json()) as { HTML?: string; html?: string; Text?: string };
  return body.HTML ?? body.html ?? body.Text ?? null;
}

async function waitForEmailLink(
  request: APIRequestContext,
  email: string,
  type: "email_change" | "magiclink",
) {
  await expect
    .poll(
      async () => {
        const html =
          (await inbucketHtml(request, email)) ?? (await mailpitHtml(request, email)) ?? "";
        const link = confirmationLink(html);
        return link && new URL(link).searchParams.get("type") === type ? link : null;
      },
      { timeout: 15_000 },
    )
    .not.toBeNull();
  const html = (await inbucketHtml(request, email)) ?? (await mailpitHtml(request, email)) ?? "";
  const link = confirmationLink(html);
  if (!link || new URL(link).searchParams.get("type") !== type)
    throw new Error(`Local ${type} email did not contain a confirmation link`);
  return link;
}

async function currentPlayer(page: Page) {
  const response = await page.request.get("/auth/identity");
  expect(response.ok()).toBe(true);
  const { user } = (await response.json()) as {
    user: { id: string; is_anonymous: boolean } | null;
  };
  if (!user) throw new Error("Expected a signed-in Player");
  return { id: user.id, anonymous: user.is_anonymous };
}

test("failed guest protection preserves the starting point and offers separate sign-in", async ({
  page,
}) => {
  await page.goto("/onboarding?next=/generate");
  await page.getByRole("button", { name: "Save and continue" }).click();
  const panel = page.getByRole("region", {
    name: /Protect your progress|Return to a protected Player/,
  });
  const protect = panel.getByRole("button", { name: "Protect your progress" });
  const chooseSignIn = page.getByRole("button", { name: "Sign in to an existing account" });
  await expect(protect).toBeVisible();
  const guest = await currentPlayer(page);
  expect(guest.anonymous).toBe(true);

  let linkRequests = 0;
  await page.route(/\/auth\/v1\/user(?:\?|$)/, async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    linkRequests += 1;
    await route.fulfill({
      status: 429,
      json: { error_code: "over_email_send_rate_limit", message: "private provider detail" },
    });
  });
  await page.getByLabel("Email for recovery").fill("guest@example.test");
  await protect.click();
  await expect(panel.getByRole("alert")).toContainText(/wait/i);
  await expect(page.getByText("private provider detail")).toHaveCount(0);
  expect(linkRequests).toBe(1);
  expect(await currentPlayer(page)).toEqual(guest);

  await chooseSignIn.click();
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await page.getByLabel("Linked email").fill("returning@example.test");
  const send = page.getByRole("button", { name: "Email me a sign-in link" });
  let returnRequests = 0;
  await page.route(/\/auth\/v1\/otp(?:\?|$)/, async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ create_user: false });
    const callback = new URL(new URL(route.request().url()).searchParams.get("redirect_to")!);
    expect(callback.origin).toBe(new URL(page.url()).origin);
    expect(callback.pathname).toBe("/auth/confirm");
    expect(callback.searchParams.get("next")).toBe("/");
    returnRequests += 1;
    await route.fulfill({
      status: 429,
      json: { error_code: "over_request_rate_limit", message: "private provider detail" },
    });
  });
  await send.click();
  await expect(panel.getByRole("alert")).toContainText(/wait/i);
  await expect(panel.getByRole("status").filter({ hasText: "check your inbox" })).toHaveCount(0);
  expect(returnRequests).toBe(1);
  expect(linkRequests).toBe(1);
  expect(await currentPlayer(page)).toEqual(guest);

  await page.reload();
  await expect(page.getByText("PLAYER READY")).toBeVisible();
  expect(await currentPlayer(page)).toEqual(guest);
});

test("guest warning, same-Player protection, sign-out, and passwordless recovery", async ({
  page,
  request,
}) => {
  const email = `data-003-browser-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`;

  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Set your starting point." })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByLabel("Experience background").selectOption("SOME_EXPERIENCE");
  await page.getByLabel("Typical session length (minutes)").fill("27");
  await page.getByLabel("Challenge preference").selectOption("BALANCED");
  await page.getByLabel("Preferred tuning").selectOption({ label: "Standard Tuning" });
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page.getByText("PLAYER READY")).toBeVisible();
  await expect(page.getByText("This guest Player is tied to this browser session")).toBeVisible();
  await expect(page.getByRole("button", { name: "Protect your progress" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue as guest" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);

  await page.getByRole("link", { name: "Continue as guest" }).click();
  await page.goto("/generate");
  await expect(page).toHaveURL(/\/generate$/);
  await expect(page.getByRole("button", { name: "Generate Quest" })).toBeEnabled();
  await page.goto("/profile");
  await expect(page.getByText("Guest Player", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  await page.getByLabel("Display name (optional)").fill("Recovery Riff");
  await page.getByRole("button", { name: "Save Profile" }).click();
  await expect(page.getByRole("status")).toContainText("Profile saved");

  const originalGuest = await currentPlayer(page);
  expect(originalGuest.anonymous).toBe(true);
  await page.goto("/learn/paths/first-notes");
  const firstNotesStep = page.getByRole("article", { name: "Your First Clean Notes" });
  await firstNotesStep
    .getByRole("link", { name: "Open Objective: Your First Clean Notes" })
    .click();
  await expect(page).toHaveURL(/\/quest\/[0-9a-f-]{36}$/);
  const guestQuest = page.url();
  await page.goto("/profile");
  await page.getByLabel("Email for recovery").fill(email);
  await page.getByRole("button", { name: "Protect your progress" }).click();
  await expect(
    page.getByText("Check your inbox to finish protecting this guest Player."),
  ).toBeVisible();
  const guestOrigin = new URL(page.url()).origin;
  const upgradeLink = await waitForEmailLink(request, email, "email_change");
  expect(new URL(upgradeLink).origin).toBe(guestOrigin);
  await page.goto(upgradeLink);
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Protected / recoverable account" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(email, { exact: false })).toBeVisible();
  await expect(page.getByLabel("Display name (optional)")).toHaveValue("Recovery Riff");
  await expect(page.getByText("This guest Player is tied to this browser session")).toHaveCount(0);
  await page.goto("/generate");
  await expect(page).toHaveURL(/\/generate$/);
  await expect(page.getByRole("button", { name: "Generate Quest" })).toBeEnabled();
  await page.goto("/profile");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Return to a protected Player" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start a new guest Player" })).toBeVisible();
  await expect(page.getByLabel("Linked email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible();

  // A returning player may already have completed the questionnaire as another guest.
  await page.getByRole("link", { name: "Start a new guest Player" }).click();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("button", { name: "Sign in to an existing account" }).click();
  const secondGuest = await currentPlayer(page);
  expect(secondGuest.anonymous).toBe(true);
  expect(secondGuest.id).not.toBe(originalGuest.id);
  await page.getByLabel("Linked email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("status")).toContainText(
    "If a linked Sound Uncharted account exists",
  );
  expect(await currentPlayer(page)).toEqual(secondGuest);
  await page.goto(await waitForEmailLink(request, email, "magiclink"));
  await expect(page).toHaveURL(/\/$/);
  expect(await currentPlayer(page)).toEqual({ id: originalGuest.id, anonymous: false });
  await page.goto("/learn/paths/first-notes");
  await firstNotesStep
    .getByRole("link", { name: "Resume Objective: Your First Clean Notes" })
    .click();
  await expect(page).toHaveURL(guestQuest);
  await page.goto("/profile");
  await expect(
    page.getByRole("heading", { name: "Protected / recoverable account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Display name (optional)")).toHaveValue("Recovery Riff");

  const exported = await page.evaluate(async () => {
    const response = await fetch("/api/account/export", { credentials: "include" });
    return {
      ok: response.ok,
      disposition: response.headers.get("content-disposition"),
      cache: response.headers.get("cache-control"),
      body: (await response.json()) as {
        export_version?: string;
        identity?: { email?: string; account_type?: string };
        profile?: { display_name?: string };
      },
    };
  });
  expect(exported.ok).toBe(true);
  expect(exported.disposition).toContain("attachment");
  expect(exported.cache).toContain("no-store");
  expect(exported.body).toMatchObject({
    export_version: "GUITARPG_PLAYER_EXPORT_V1",
    identity: { email, account_type: "RECOVERABLE" },
    profile: { display_name: "Recovery Riff" },
  });

  await page.getByRole("button", { name: "Delete this Player" }).click();
  const deleteHeading = page.getByRole("heading", { name: "Permanently delete this Player?" });
  await expect(deleteHeading).toBeFocused();
  const deleteRegion = page.getByRole("region", { name: "Permanently delete this Player?" });
  await expect(deleteRegion).toHaveAttribute("aria-describedby", "delete-warning");
  await expect(page.getByText(/This action is irreversible/)).toBeVisible();
  const deleteInput = page.getByLabel("Type DELETE to confirm");
  await expect(deleteInput).toBeVisible();
  await expect(deleteInput).toHaveCSS("min-height", "44px");
  await deleteInput.focus();
  await expect(deleteInput).toBeFocused();
  await deleteInput.fill("DELETE");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Delete this Player" })).toBeFocused();
  await page.getByRole("button", { name: "Delete this Player" }).click();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Permanently delete" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Return to a protected Player" })).toBeVisible();
});
