import {
  PRACTICE_BPM_MAX,
  PRACTICE_BPM_MIN,
  countInBeat,
  countInStart,
  generatedAttacks,
  scorePosition,
  tickAt,
  timeAt,
  type GeneratedAttack,
  type MusicalClock,
  type MusicalLoop,
  type MusicalTimeline,
} from "./generated-timeline";
import {
  claimMusicalPlayback,
  ownsMusicalPlayback,
  releaseMusicalPlayback,
} from "./playback-owner";
import { eventAtTick, scoreEvents, type MusicalEvent, type MusicalScore } from "./timing";

const LOOKAHEAD_SECONDS = 0.12;
const INITIAL_LEAD_SECONDS = 0.035;
const SCHEDULER_INTERVAL_MS = 24;
const TICK_EPSILON = 0.00001;
const MIN_GAIN = 0.0001;
const RELEASE_SECONDS = 0.035;

type Cursor = {
  playing: boolean;
  starting: boolean;
  position: number;
  activeEventId: string | null;
  countInBeat: number | null;
  error: string | null;
};

type Voice = {
  oscillator: OscillatorNode;
  envelope: GainNode;
  start: number;
  attackEnd: number;
  endTick?: number;
};

type Run = {
  clock: MusicalClock;
  previousClocks: MusicalClock[];
  timeline: MusicalTimeline;
  scheduledTo: number;
  timer: number;
  frame: number;
};

function quiet(voice: Voice, now: number) {
  // Clear the graph immediately so an attack already in the render queue cannot leak.
  voice.oscillator.disconnect();
  voice.envelope.disconnect();
  voice.oscillator.stop(now);
}

function releaseAt(voice: Voice, time: number, now: number) {
  const release = Math.max(time, voice.attackEnd + MIN_GAIN);
  voice.envelope.gain.cancelScheduledValues(Math.max(voice.attackEnd + MIN_GAIN, now));
  voice.envelope.gain.setTargetAtTime(MIN_GAIN, release, 0.008);
  voice.oscillator.stop(release + RELEASE_SECONDS);
}

export class GeneratedMusicalTransport {
  private readonly owner = Symbol("generated music transport");
  private readonly events: readonly MusicalEvent[];
  private readonly listeners = new Set<() => void>();
  private readonly voices = new Set<Voice>();
  private context: AudioContext | undefined;
  private output: GainNode | undefined;
  private request = 0;
  private resumePosition = false;
  private run: Run | undefined;
  private tempo: number;
  private loop: MusicalLoop | null = null;
  private metronome = false;
  private countInMeasures = 0;
  private volume = 0.8;
  private state: Cursor = {
    playing: false,
    starting: false,
    position: 0,
    activeEventId: null,
    countInBeat: null,
    error: null,
  };

  constructor(private readonly score: MusicalScore) {
    this.events = scoreEvents(score);
    this.tempo = score.bpm;
  }

  getSnapshot = (): Cursor => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private publish(next: Partial<Cursor>) {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  private currentPosition() {
    const { run, context } = this;
    return run && context
      ? scorePosition(run.timeline, tickAt(run.clock, context.currentTime))
      : this.state.position;
  }

  private get range(): MusicalLoop {
    return this.loop ?? { start: 0, end: this.score.durationTicks };
  }

  private clampPosition(tick: number) {
    const { start, end } = this.range;
    if (this.loop && (tick < start || tick >= end)) return start;
    return Math.min(end, Math.max(start, tick));
  }

  private createContext() {
    const AudioContextClass =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) throw new Error("Web Audio unavailable");
    const context = new AudioContextClass();
    const output = context.createGain();
    output.gain.value = this.volume;
    output.connect(context.destination);
    this.context = context;
    this.output = output;
    context.addEventListener("statechange", this.onContextChange);
    return context;
  }

  private onContextChange = () => {
    if (this.run && this.context?.state !== "running") this.pause();
  };

  play = async (): Promise<void> => {
    if (this.run || this.state.starting) return;
    const request = ++this.request;
    claimMusicalPlayback(this.owner, this.pause);
    this.publish({ starting: true, error: null });
    try {
      const context = this.context ?? this.createContext();
      if (context.state !== "running") await context.resume();
      if (this.request !== request || !ownsMusicalPlayback(this.owner)) return;
      if (context.state !== "running") throw new Error("Web Audio suspended");
      const range = this.range;
      const position = this.clampPosition(this.state.position);
      const countIn = this.resumePosition ? 0 : this.countInMeasures;
      this.startRun(position >= range.end ? range.start : position, countIn);
    } catch {
      if (this.request !== request) return;
      this.pause();
      this.publish({ error: "Synthesized playback is unavailable. You can still read the tab." });
    }
  };

  pause = () => {
    const wasPlaying = this.state.playing || this.state.starting;
    const position = this.currentPosition();
    this.request++;
    this.clearRun();
    releaseMusicalPlayback(this.owner);
    if (!wasPlaying) return;
    this.resumePosition = true;
    this.publish({
      playing: false,
      starting: false,
      position,
      activeEventId: null,
      countInBeat: null,
    });
  };

  restart = async (): Promise<void> => {
    this.pause();
    this.resumePosition = false;
    this.publish({ position: this.range.start });
    await this.play();
  };

  seek = (tick: number) => {
    if (!Number.isFinite(tick)) return;
    const position = this.clampPosition(tick);
    this.resumePosition = false;
    if (this.run && this.context) {
      this.clearRun();
      if (position < this.range.end) {
        this.startRun(position, 0);
        return;
      }
      releaseMusicalPlayback(this.owner);
    }
    this.publish({ position, playing: false, activeEventId: null, countInBeat: null });
  };

  setTempo = (bpm: number) => {
    if (!Number.isFinite(bpm)) return;
    const tempo = Math.min(PRACTICE_BPM_MAX, Math.max(PRACTICE_BPM_MIN, Math.round(bpm)));
    if (tempo === this.tempo) return;
    this.tempo = tempo;
    this.replan();
  };

  setLoop = (range: MusicalLoop | null) => {
    if (
      range &&
      (!Number.isFinite(range.start) ||
        !Number.isFinite(range.end) ||
        range.start < 0 ||
        range.start >= range.end ||
        range.end > this.score.durationTicks)
    )
      return;
    if (this.loop?.start === range?.start && this.loop?.end === range?.end) return;
    const position = this.currentPosition();
    this.loop = range;
    this.seek(position);
  };

  setMetronome = (enabled: boolean) => {
    if (enabled === this.metronome) return;
    this.metronome = enabled;
    this.replan();
  };

  setCountIn = (measures: number) => {
    if (Number.isFinite(measures))
      this.countInMeasures = Math.max(0, Math.min(4, Math.round(measures)));
  };

  setVolume = (volume: number) => {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.context && this.output)
      this.output.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.015);
  };

  dispose = () => {
    this.pause();
    this.output?.disconnect();
    this.output = undefined;
    const context = this.context;
    this.context = undefined;
    if (!context) return;
    context.removeEventListener("statechange", this.onContextChange);
    if (context.state !== "closed") void context.close().catch(() => {});
  };

  private get ticksPerSecond() {
    return (this.tempo * this.score.ticksPerQuarter) / 60;
  }

  private startRun(position: number, countInMeasures: number) {
    if (!this.context) return;
    const timeline: MusicalTimeline = {
      range: this.range,
      looping: this.loop !== null,
      position,
      countInMeasures,
    };
    const beginning = countInStart(this.score, timeline);
    this.run = {
      clock: {
        time: this.context.currentTime + INITIAL_LEAD_SECONDS,
        tick: beginning,
        ticksPerSecond: this.ticksPerSecond,
      },
      previousClocks: [],
      timeline,
      scheduledTo: beginning,
      timer: window.setInterval(this.pump, SCHEDULER_INTERVAL_MS),
      frame: window.requestAnimationFrame(this.paint),
    };
    this.publish({
      playing: true,
      starting: false,
      position,
      activeEventId: null,
      countInBeat: null,
    });
    this.pump();
  }

  private clearRun() {
    if (this.run) {
      window.clearInterval(this.run.timer);
      window.cancelAnimationFrame(this.run.frame);
      this.run = undefined;
    }
    for (const voice of this.voices) quiet(voice, this.context?.currentTime ?? 0);
    this.voices.clear();
  }

  private replan() {
    const { run, context } = this;
    if (!run || !context) return;
    const now = context.currentTime;
    // Carry the unwrapped musical position forward so loop iterations never lose phase.
    const tick = tickAt(run.clock, now);
    if (run.clock.ticksPerSecond !== this.ticksPerSecond && run.clock.time < now)
      run.previousClocks.push(run.clock);
    run.clock = { time: now, tick, ticksPerSecond: this.ticksPerSecond };
    for (const voice of this.voices) {
      if (voice.start > now) {
        quiet(voice, now);
        this.voices.delete(voice);
      } else if (voice.endTick !== undefined && voice.endTick > tick) {
        releaseAt(voice, timeAt(run.clock, voice.endTick), now);
      }
    }
    // A voice starting exactly at the current clock tick is already scheduled.
    run.scheduledTo = tick + TICK_EPSILON;
    this.pump();
  }

  private pump = () => {
    const { run, context } = this;
    if (!run || !context) return;
    const now = context.currentTime;
    const from = Math.max(run.scheduledTo, tickAt(run.clock, now));
    const until = tickAt(run.clock, now + LOOKAHEAD_SECONDS);
    if (until <= from) return;
    for (const attack of generatedAttacks(
      this.score,
      this.events,
      run.timeline,
      from,
      until,
      this.metronome,
    ))
      this.schedule(attack, run.clock);
    run.scheduledTo = until;
  };

  private schedule(attack: GeneratedAttack, clock: MusicalClock) {
    const { context, output } = this;
    if (!context || !output) return;
    const at = Math.max(context.currentTime, timeAt(clock, attack.tick));
    const click = attack.kind === "click";
    const frequencies = click
      ? [attack.accented ? 1120 : 825]
      : attack.event.midi.map((midi) => 440 * 2 ** ((midi - 69) / 12));
    const end = click ? at + 0.035 : timeAt(clock, attack.endTick);
    for (const frequency of frequencies) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = click ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      const attackEnd = at + Math.min(click ? 0.003 : 0.011, Math.max(0.001, (end - at) / 2));
      envelope.gain.setValueAtTime(MIN_GAIN, at);
      envelope.gain.exponentialRampToValueAtTime(
        click ? 0.16 : attack.sustain ? 0.034 : 0.13,
        attackEnd,
      );
      envelope.gain.setTargetAtTime(click ? MIN_GAIN : 0.034, attackEnd, click ? 0.009 : 0.13);
      oscillator.connect(envelope).connect(output);
      const voice: Voice = {
        oscillator,
        envelope,
        start: at,
        attackEnd,
        endTick: click ? undefined : attack.endTick,
      };
      this.voices.add(voice);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
        this.voices.delete(voice);
      };
      oscillator.start(at);
      releaseAt(voice, end, context.currentTime);
    }
  }

  private paint = () => {
    const { run, context } = this;
    if (!run || !context) return;
    const outputTime = context.getOutputTimestamp?.().contextTime;
    const time = outputTime && outputTime > 0 ? outputTime : context.currentTime;
    // Hardware output can lag scheduling. Use the clock that scheduled the samples being heard.
    const historicalClock = run.previousClocks.findLastIndex((clock) => clock.time <= time);
    const audibleClock =
      time < run.clock.time
        ? (run.previousClocks[Math.max(0, historicalClock)] ?? run.clock)
        : run.clock;
    const tick = tickAt(audibleClock, time);
    if (time >= run.clock.time) run.previousClocks.length = 0;
    else if (historicalClock > 0) run.previousClocks.splice(0, historicalClock);
    const position = scorePosition(run.timeline, tick);
    if (!run.timeline.looping && position >= run.timeline.range.end) {
      this.pause();
      this.resumePosition = false;
      return;
    }
    this.publish({
      position,
      activeEventId:
        tick >= run.timeline.position ? (eventAtTick(this.events, position)?.id ?? null) : null,
      countInBeat: countInBeat(this.score, run.timeline, tick),
    });
    run.frame = window.requestAnimationFrame(this.paint);
  };
}
