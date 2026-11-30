import { expect, test } from "@playwright/test";

test("a failed Profile read is safe and recoverable", async ({ page }) => {
  await page.route("**/auth/identity", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" } }),
    }),
  );
  await page.route("**/rest/v1/**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: '{"message":"provider secret detail"}',
    }),
  );
  await page.goto("/profile");
  await expect(page.getByText("Profile data is unavailable. Please try again.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry Profile" })).toBeVisible();
  await expect(page.getByText(/provider secret detail/i)).toHaveCount(0);
});

test("the account panel preserves a draft until the trusted Player changes in another tab", async ({
  page,
}) => {
  let user = { id: "guest-one", is_anonymous: true, email: "" };
  await page.route("**/auth/identity", (route) => route.fulfill({ json: { user } }));
  await page.goto("/profile?account=protect");
  const field = page.getByLabel("Email for recovery");
  await field.fill("my-practice@example.test");
  await expect(page.getByRole("button", { name: "Delete this Player" })).toHaveCount(0);

  const returnToTab = () =>
    page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await Promise.all([page.waitForResponse("**/auth/identity"), returnToTab()]);
  await expect(field).toHaveValue("my-practice@example.test");

  // A different anonymous Player has the same label but must not inherit this draft.
  user = { id: "guest-two", is_anonymous: true, email: "" };
  await Promise.all([page.waitForEvent("domcontentloaded"), returnToTab()]);
  await expect(field).toHaveValue("");

  user = { id: "guest-two", is_anonymous: false, email: "verified@example.test" };
  await Promise.all([page.waitForEvent("domcontentloaded"), returnToTab()]);
  await expect(
    page.getByRole("heading", { name: "Protected / recoverable account" }),
  ).toBeVisible();
  await expect(page.getByText("verified@example.test", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete this Player" })).toHaveCount(0);
});

test("offline navigation retains a truthful browser failure state", async ({ page, context }) => {
  await page.goto("/");
  await context.setOffline(true);
  await page.goto("/codex").catch(() => undefined);
  await context.setOffline(false);
  await page.goto("/");
  await page.goto("/codex");
  await expect(page.getByRole("heading", { name: "Musical reference" })).toBeVisible();
});

test("onboarding recovers from unavailable tuning options without showing an empty form", async ({
  page,
}) => {
  let unavailable = true;
  let rejected = 0;
  let recovered = 0;
  await page.route(/\/rest\/v1\/taxonomy_entities(?:\?|$)/, async (route) => {
    if (!unavailable) {
      recovered += 1;
      return route.continue();
    }
    rejected += 1;
    // A one-shot 503 can be retried transparently by the data client.
    // Keep the failure active until explicit UI recovery, and use a
    // non-retryable HTTP error to exercise the application error boundary.
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: '{"message":"provider diagnostic detail"}',
    });
  });
  await page.goto("/onboarding");
  const retry = page.getByRole("button", { name: "Retry Player setup" });
  await expect(retry).toBeVisible({ timeout: 15_000 });
  expect(rejected).toBeGreaterThan(0);
  await expect(page.getByLabel("Preferred tuning")).toHaveCount(0);
  await expect(page.getByText("provider diagnostic detail")).toHaveCount(0);

  unavailable = false;
  await retry.click();
  const tuning = page.getByLabel("Preferred tuning");
  await expect(tuning).toBeVisible({ timeout: 15_000 });
  expect(recovered).toBeGreaterThan(0);
  await tuning.selectOption({ label: "Standard Tuning" });
  await expect(retry).toHaveCount(0);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("PLAYER READY")).toBeVisible();
});
