import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3000);
const externalBaseURL = process.env.E2E_BASE_URL;
const baseURL = externalBaseURL ?? `http://127.0.0.1:${port}`;
const musicalPlayerSpec = "**/interactive-musical-player.spec.ts";
const adaptiveWorkspaceSpec = "**/adaptive-workspace.spec.ts";
const contextualLearningSpec = "**/contextual-learning-references.spec.ts";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["line"]] : "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? "chrome" : undefined },
    },
    {
      name: "mobile-chromium",
      testMatch: [
        musicalPlayerSpec,
        adaptiveWorkspaceSpec,
        contextualLearningSpec,
        "**/workshop-flow.spec.ts",
        "**/core-loop.spec.ts",
        "**/generate-player-bootstrap.spec.ts",
        "**/phase5-launch-package.spec.ts",
        "**/quest-journey.spec.ts",
        "**/quest-library.spec.ts",
        "**/recoverable-identity.spec.ts",
        "**/workbook-prototype.spec.ts",
        "**/workbook-persistence.spec.ts",
      ],
      use: { ...devices["Pixel 7"], channel: process.env.CI ? "chrome" : undefined },
    },
    {
      name: "firefox",
      testMatch: [
        musicalPlayerSpec,
        adaptiveWorkspaceSpec,
        contextualLearningSpec,
        "**/browser-compatibility.spec.ts",
        "**/quest-journey.spec.ts",
        "**/quest-library.spec.ts",
        "**/workbook-prototype.spec.ts",
        "**/workbook-persistence.spec.ts",
      ],
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      testMatch: [
        musicalPlayerSpec,
        adaptiveWorkspaceSpec,
        contextualLearningSpec,
        "**/browser-compatibility.spec.ts",
        "**/quest-journey.spec.ts",
        "**/quest-library.spec.ts",
        "**/workbook-prototype.spec.ts",
        "**/workbook-persistence.spec.ts",
      ],
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "small-phone",
      testMatch: [
        musicalPlayerSpec,
        adaptiveWorkspaceSpec,
        "**/responsive.spec.ts",
        "**/quest-journey.spec.ts",
        "**/quest-library.spec.ts",
        "**/workbook-prototype.spec.ts",
        "**/workbook-persistence.spec.ts",
      ],
      use: { browserName: "chromium", viewport: { width: 320, height: 700 } },
    },
    {
      name: "tablet",
      testMatch: [
        musicalPlayerSpec,
        adaptiveWorkspaceSpec,
        "**/responsive.spec.ts",
        "**/quest-journey.spec.ts",
        "**/quest-library.spec.ts",
      ],
      use: { ...devices["iPad (gen 7)"] },
    },
    {
      name: "mobile-webkit",
      testMatch: [
        musicalPlayerSpec,
        adaptiveWorkspaceSpec,
        contextualLearningSpec,
        "**/advanced-arpeggio-builder.spec.ts",
        "**/workshop-flow.spec.ts",
        "**/codex-workbook-activities.spec.ts",
        "**/responsive.spec.ts",
        "**/generate-player-bootstrap.spec.ts",
        "**/quest-journey.spec.ts",
        "**/quest-library.spec.ts",
        "**/workbook-prototype.spec.ts",
        "**/workbook-persistence.spec.ts",
      ],
      use: { ...devices["iPhone 15"] },
    },
    {
      name: "mobile-landscape",
      testMatch: [musicalPlayerSpec, adaptiveWorkspaceSpec, "**/workbook-prototype.spec.ts"],
      grep: /uses mobile landscape|workspace keeps the selected Workbook reference/,
      use: { ...devices["Pixel 7 landscape"] },
    },
  ],
  webServer: externalBaseURL
    ? undefined
    : {
        command: `npm run start -- -p ${port}`,
        // The built Next.js app runs in production mode during E2E. Only this
        // isolated local server gets the draft-preview opt-in.
        env: { CODEX_V2_PREVIEW_ENABLED: "true", STUDIO_ATLAS_PREVIEW_ENABLED: "true" },
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
});
