import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoHorizontalOverflow } from "./helpers/accessibility";

const lesson = "/learn/first-notes?part=melody";
const cursor = "th[data-playhead]";
const melodyFrequencies = [329.6276, 369.9944, 415.3047];
const scheduledBeatToleranceSeconds = 0.012;
const generatedCursorToleranceSeconds = 0.125;
const recordingCueToleranceSeconds = 0.16;
const nativeRateToleranceSeconds = 0.25;

type Attack = {
  when: number;
  frequency: number;
  kind: OscillatorType;
  cancelled: boolean;
};

type CursorSample = {
  column: number;
  wallSeconds: number;
  generatedSeconds: number | null;
  mediaSeconds: number | null;
};

type PlaybackProbe = {
  attacks: Attack[];
  cursorSamples: CursorSample[];
  closed: number;
  hasAudioContext: boolean;
};

type ProbeWindow = typeof window & {
  webkitAudioContext?: typeof AudioContext;
  musicalProbe: PlaybackProbe;
};

function observePlayback() {
  const scope = window as ProbeWindow;
  const Context = window.AudioContext ?? scope.webkitAudioContext;
  const probe: PlaybackProbe = {
    attacks: [],
    cursorSamples: [],
    closed: 0,
    hasAudioContext: Boolean(Context),
  };
  scope.musicalProbe = probe;
  const contexts: AudioContext[] = [];
  if (Context) {
    const createOscillator = Context.prototype.createOscillator;
    Context.prototype.createOscillator = function (this: AudioContext) {
      if (contexts.at(-1) !== this) contexts.push(this);
      const oscillator = createOscillator.call(this);
      const start = oscillator.start.bind(oscillator);
      const stop = oscillator.stop.bind(oscillator);
      let attack: Attack | undefined;
      oscillator.start = (when = 0) => {
        attack = {
          when,
          frequency: oscillator.frequency.value,
          kind: oscillator.type,
          cancelled: false,
        };
        probe.attacks.push(attack);
        start(when);
      };
      oscillator.stop = (when = 0) => {
        if (attack && when <= attack.when) attack.cancelled = true;
        stop(when);
      };
      return oscillator;
    };
    const close = Context.prototype.close;
    Context.prototype.close = function (this: AudioContext) {
      probe.closed++;
      return close.call(this);
    };
  }
  const observer = new MutationObserver(() => {
    const heading = document.querySelector("th[data-playhead]");
    const column = Number(heading?.getAttribute("aria-label")?.replace("Column ", ""));
    if (!column) return;
    const activeContext = contexts.at(-1);
    const outputTime = activeContext?.getOutputTimestamp?.().contextTime;
    probe.cursorSamples.push({
      column,
      wallSeconds: performance.now() / 1000,
      generatedSeconds:
        outputTime && outputTime > 0 ? outputTime : (activeContext?.currentTime ?? null),
      mediaSeconds: document.querySelector<HTMLAudioElement>("main audio")?.currentTime ?? null,
    });
  });
  observer.observe(document, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-playhead"],
  });
}

async function probe(page: Page) {
  return page.evaluate(() => (window as ProbeWindow).musicalProbe);
}

async function resetProbe(page: Page) {
  await page.evaluate(() => {
    const observation = (window as ProbeWindow).musicalProbe;
    observation.attacks.length = 0;
    observation.cursorSamples.length = 0;
  });
}

function player(page: Page) {
  return page.getByRole("region", { name: "Objective recording" });
}

async function setBpm(page: Page, tempo: number) {
  const control = player(page).getByRole("spinbutton", { name: "Practice BPM" });
  await control.fill(String(tempo));
  await control.press("Enter");
  await expect(control).toHaveValue(String(tempo));
  await expect(player(page).getByRole("slider", { name: "Practice tempo" })).toHaveValue(
    String(tempo),
  );
}

function soundingNotes(attacks: Attack[]) {
  return attacks
    .filter(({ kind, cancelled }) => kind === "triangle" && !cancelled)
    .sort((left, right) => left.when - right.when);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(observePlayback);
  await page.goto(lesson);
  await expect(
    page.getByRole("heading", { name: "Play the opening of Frère Jacques" }),
  ).toBeVisible();
  await expect(player(page).getByRole("button", { name: "Recorded example" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("uses mobile landscape and keeps recording, tempo, loop and seek controls readable", async ({
  page,
}, testInfo) => {
  const controls = player(page);
  const media = controls.locator("audio");
  await expect(media).toHaveAttribute("src", "/audio/first-notes/melody.mp3");
  const seek = controls.getByLabel("Seek to event");
  await expect(seek.locator("option")).toHaveCount(9);
  await seek.selectOption({ label: "7 · Measure 2" });
  await expect
    .poll(() => media.evaluate((audio: HTMLAudioElement) => audio.currentTime))
    .toBeCloseTo(4.2, 1);
  await expect(page.getByRole("button", { name: "Seek to column 3" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await controls.getByRole("checkbox", { name: "Loop recording" }).check();
  await expect(media).toHaveJSProperty("loop", true);
  await controls.getByLabel("Loop range").selectOption("measures");
  await controls.getByLabel("First measure").selectOption({ label: "2" });
  await expect(controls.getByLabel("Last measure")).toHaveValue("1");
  await expect(media).toHaveJSProperty("loop", false);

  await controls.getByRole("button", { name: "Synthesized example" }).click();
  await expect(controls.getByRole("spinbutton", { name: "Practice BPM" })).toHaveValue("86");
  await controls.getByRole("slider", { name: "Practice tempo" }).press("ArrowRight");
  await expect(controls.getByRole("spinbutton", { name: "Practice BPM" })).toHaveValue("87");
  await controls.getByRole("button", { name: "Reset to 86 BPM" }).click();
  await expect(controls.getByRole("slider", { name: "Practice tempo" })).toHaveValue("86");
  await setBpm(page, 30);
  await setBpm(page, 240);
  await controls.getByRole("button", { name: "Reset to 86 BPM" }).click();
  await expect(controls.getByLabel("First measure")).toHaveValue("1");

  for (const { name, width, height } of [
    { name: "small-phone", width: 320, height: 700 },
    { name: "mobile-landscape", width: 740, height: 390 },
    { name: "tablet", width: 768, height: 1024 },
  ]) {
    await page.setViewportSize({ width, height });
    await expectNoHorizontalOverflow(page);
    await expect(controls.getByLabel("Count-in")).toBeVisible();
    await expect(page.getByRole("table", { name: "Guitar tablature system 1" })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`player-${name}.png`), fullPage: true });
  }
  await expectAccessible(page, "interactive First Notes player at tablet width");
});

test("measures original media alignment at half, original and accelerated speed", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(
    browserName === "webkit" && process.platform === "win32",
    "Windows Playwright WebKit showed an unstable native MP3 clock at altered rates",
  );
  const controls = player(page);
  const media = controls.locator("audio");
  const slider = controls.getByRole("slider", { name: "Recording speed" });
  await expect(slider).toBeEnabled();
  await expect(controls.getByLabel("Seek to event")).toBeVisible();
  const evidence: { rate: number; cueDeviations: number[]; wallInterval: number }[] = [];
  for (const rate of [0.5, 1, 1.5]) {
    await test.step(`Sample the native ${rate}× media clock`, async () => {
      if (rate === 1) await controls.getByRole("button", { name: "Reset recording speed" }).click();
      else await slider.press(rate < 1 ? "Home" : "End");
      await expect(media).toHaveJSProperty("playbackRate", rate);
      await expect(media).toHaveJSProperty("preservesPitch", true);
      await resetProbe(page);
      await controls.getByRole("button", { name: "Restart" }).click();
      await expect
        .poll(async () => (await probe(page)).cursorSamples.find(({ column }) => column === 3), {
          timeout: 6000,
        })
        .toBeDefined();
      await media.evaluate((audio: HTMLAudioElement) => audio.pause());

      const samples = (await probe(page)).cursorSamples;
      const second = samples.find(({ column }) => column === 2)!;
      const third = samples.find(({ column }) => column === 3)!;
      expect(second).toBeDefined();
      const cueDeviations = [Number(second.mediaSeconds) - 0.7, Number(third.mediaSeconds) - 1.4];
      const wallInterval = third.wallSeconds - second.wallSeconds;
      expect(second.mediaSeconds).not.toBeNull();
      expect(third.mediaSeconds).not.toBeNull();
      for (const deviation of cueDeviations)
        expect(Math.abs(deviation)).toBeLessThan(recordingCueToleranceSeconds);
      expect(Math.abs(wallInterval - 0.7 / rate)).toBeLessThan(nativeRateToleranceSeconds);
      evidence.push({ rate, cueDeviations, wallInterval });
      await expect(page.locator(cursor)).toHaveCount(0);
    });
  }
  await testInfo.attach("native-media-clock-seconds", {
    body: JSON.stringify({ recordingCueToleranceSeconds, nativeRateToleranceSeconds, evidence }),
    contentType: "application/json",
  });
});

test("measures synthesized attacks, pitch and visual cues at three practice tempos", async ({
  page,
}, testInfo) => {
  test.skip(!(await probe(page)).hasAudioContext, "This browser exposes no Web Audio context");
  const controls = player(page);
  await controls.getByRole("button", { name: "Synthesized example" }).click();
  await controls.getByLabel("Count-in").selectOption("0");
  const evidence: {
    tempo: number;
    frequencyError: number[];
    intervalError: number[];
    cursorError: number[];
  }[] = [];
  for (const tempo of [48, 86, 150]) {
    await test.step(`Measure synthesized playback at ${tempo} BPM`, async () => {
      await setBpm(page, tempo);
      await resetProbe(page);
      await controls.getByRole("button", { name: "Restart" }).click();
      await expect
        .poll(async () => (await probe(page)).cursorSamples.find(({ column }) => column === 3), {
          timeout: 6500,
        })
        .toBeDefined();
      await controls.getByRole("button", { name: "Pause" }).click();

      const snapshot = await probe(page);
      const firstNotes = soundingNotes(snapshot.attacks).slice(0, 3);
      expect(firstNotes).toHaveLength(3);
      const frequencyError = firstNotes.map((note, index) =>
        Math.abs(note.frequency - melodyFrequencies[index]),
      );
      for (const deviation of frequencyError) expect(deviation).toBeLessThan(0.1);
      const intervalError = firstNotes
        .slice(1)
        .map(({ when }, index) => Math.abs(when - firstNotes[index].when - 60 / tempo));
      for (const deviation of intervalError)
        expect(deviation).toBeLessThan(scheduledBeatToleranceSeconds);
      const cursorError = firstNotes.map((note, index) => {
        const sample = snapshot.cursorSamples.find(({ column }) => column === index + 1);
        expect(sample?.generatedSeconds).not.toBeNull();
        expect(sample?.generatedSeconds).toBeDefined();
        return Math.abs(Number(sample?.generatedSeconds) - note.when);
      });
      for (const deviation of cursorError)
        expect(deviation).toBeLessThan(generatedCursorToleranceSeconds);
      evidence.push({ tempo, frequencyError, intervalError, cursorError });
      await expect(controls.getByRole("button", { name: "Resume" })).toBeVisible();
    });
  }
  await testInfo.attach("synthesized-clock-seconds-and-hertz", {
    body: JSON.stringify({
      generatedCursorToleranceSeconds,
      scheduledBeatToleranceSeconds,
      evidence,
    }),
    contentType: "application/json",
  });
});

test("counts in, holds the selected phrase through live tempo edits and cleans up on navigation", async ({
  page,
}, testInfo) => {
  const controls = player(page);
  await controls.getByRole("button", { name: "Synthesized example" }).click();
  if (!(await probe(page)).hasAudioContext) {
    await controls.getByRole("button", { name: "Play", exact: true }).click();
    await expect(controls.getByRole("status")).toContainText("Synthesized playback is unavailable");
    await expect(page.getByRole("table", { name: "Guitar tablature system 1" })).toBeVisible();
    await controls.getByRole("button", { name: "Recorded example" }).click();
    await expect(controls.locator("audio")).toBeVisible();
    return;
  }

  await setBpm(page, 120);
  await controls.getByRole("checkbox", { name: "Loop synthesized example" }).check();
  await expect(controls.getByLabel("Loop range")).toHaveValue("all");
  await controls.getByLabel("Loop range").selectOption("events");
  await controls.getByLabel("First event").selectOption({ label: "6" });
  await controls.getByLabel("Last event").selectOption({ label: "7" });
  await controls.getByRole("checkbox", { name: "Metronome" }).check();
  await controls.getByLabel("Count-in").selectOption("1");
  const volume = controls.getByRole("slider", { name: "Synthesized volume" });
  await volume.press("Home");
  await volume.press("ArrowRight");
  await expect(volume).toHaveValue("0.05");
  await controls.getByRole("button", { name: "Restart" }).click();
  await expect(controls.getByRole("status")).toHaveText(/Count-in beat/);
  await expect(page.locator(cursor)).toHaveCount(0);
  await expect
    .poll(async () => soundingNotes((await probe(page)).attacks).length)
    .toBeGreaterThanOrEqual(2);

  await setBpm(page, 150);
  await expect(controls.getByLabel("First event")).toHaveValue("5");
  await expect(controls.getByLabel("Last event")).toHaveValue("6");
  await expect
    .poll(async () => soundingNotes((await probe(page)).attacks).length)
    .toBeGreaterThanOrEqual(8);
  await controls.getByRole("button", { name: "Pause" }).click();
  const stopped = await probe(page);
  const notes = soundingNotes(stopped.attacks);
  for (const [index, note] of notes.entries())
    expect(note.frequency).toBeCloseTo(melodyFrequencies[1 + (index % 2)], 1);
  for (const note of notes.slice(-4)) {
    const click = stopped.attacks.find(
      (attack) =>
        attack.kind === "sine" && !attack.cancelled && Math.abs(attack.when - note.when) < 0.012,
    );
    expect(click).toBeDefined();
  }
  const intro = stopped.attacks.filter(({ kind, when }) => kind === "sine" && when < notes[0].when);
  expect(intro.map(({ frequency }) => frequency)).toEqual([1120, 825, 825, 825]);
  await expect(page.locator(cursor)).toHaveCount(0);

  await setBpm(page, 96);
  await expect(controls.getByRole("button", { name: "Resume" })).toBeVisible();
  expect(soundingNotes((await probe(page)).attacks)).toHaveLength(notes.length);
  await controls.getByRole("button", { name: "Resume" }).click();
  await expect(page.locator(cursor)).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath("synthesized-playhead.png"), fullPage: true });
  await page.getByRole("link", { name: "Fretted note", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Make the note go higher" })).toBeVisible();
  await expect.poll(async () => (await probe(page)).closed).toBeGreaterThan(stopped.closed);
  await expect(player(page).locator("audio")).toHaveAttribute("src", "/audio/first-notes/fret.mp3");
});
