"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

import { GeneratedMusicalTransport } from "@/lib/music/generated-transport";
import type { MusicalScore } from "@/lib/music/timing";

export function useMusicalTransport(score: MusicalScore) {
  const transport = useMemo(() => new GeneratedMusicalTransport(score), [score]);
  const state = useSyncExternalStore(
    transport.subscribe,
    transport.getSnapshot,
    transport.getSnapshot,
  );
  useEffect(() => {
    function pauseWhenHidden() {
      if (document.hidden) transport.pause();
    }
    document.addEventListener("visibilitychange", pauseWhenHidden);
    window.addEventListener("pagehide", transport.pause);
    return () => {
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      window.removeEventListener("pagehide", transport.pause);
      transport.dispose();
    };
  }, [transport]);

  return {
    ...state,
    play: transport.play,
    pause: transport.pause,
    restart: transport.restart,
    seek: transport.seek,
    setTempo: transport.setTempo,
    setLoop: transport.setLoop,
    setMetronome: transport.setMetronome,
    setCountIn: transport.setCountIn,
    setVolume: transport.setVolume,
  };
}
