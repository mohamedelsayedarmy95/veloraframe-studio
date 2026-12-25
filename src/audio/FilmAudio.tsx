import React from "react";
import { Html5Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import { clipGain, type AudioPlan } from "./mix";

/** Plays the film's sound plan. Each clip sits on the timeline at its own start, so scrubbing stays in sync. */
export const FilmAudio: React.FC<{ plan: AudioPlan }> = ({ plan }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {plan.clips.map((clip) => {
        // A clip that starts before the film skips its own head instead.
        const from = Math.max(0, Math.round(clip.start * fps));
        const skipped = Math.max(0, -clip.start);
        const frames = Math.round(clip.end * fps) - from;
        if (frames <= 0) return null;
        return (
          <Sequence key={clip.key} from={from} durationInFrames={frames} layout="none" name={clip.key}>
            <Html5Audio
              src={staticFile(clip.src)}
              trimBefore={Math.round((clip.trim + skipped) * fps) || undefined}
              volume={(f) => clipGain(plan, clip, (from + f) / fps)}
              useWebAudioApi={clip.gain > 1}
              crossOrigin={clip.gain > 1 ? "anonymous" : undefined}
            />
          </Sequence>
        );
      })}
    </>
  );
};
