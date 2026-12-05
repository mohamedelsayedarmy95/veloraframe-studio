import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop } from "./components/Backdrop";
import { CoupleHero } from "./components/CoupleHero";
import { DateMoment } from "./components/DateMoment";
import { FrameChrome } from "./components/FrameChrome";
import { ScheduleTimeline } from "./components/ScheduleTimeline";
import { SealOpening } from "./components/SealOpening";
import { VenueCard } from "./components/VenueCard";
import { ensureWeddingFontsLoaded } from "./lib/fonts";
import { masterScroll, sceneWindows, timelineProgress } from "./lib/scroll";
import type { WeddingProps, WeddingSceneProps } from "./schema";
import { FONT_FAMILY } from "./styles";

void ensureWeddingFontsLoaded();

/**
 * Single master scroll: useCurrentFrame → overdamped spring → clamped progress. The
 * five sequences crossfade on a 30-frame overlap at the 1920-frame reference:
 *
 * 01 Seal             0–180      crest draws, opening copy settles
 * 02 Couple Hero    180–540      arch photo, names, date
 * 03 Date & Welcome 540–900      date lockup, welcome, particles
 * 04 Venue          900–1440     gallery photo, venue panel, phone map
 * 05 Schedule       1440–1920    timeline, gift, RSVP, ≥2 s closing hold
 *
 * Every scene uses SceneShell for enter/hold/exit/offscreen; every text block moves
 * as a block, never per letter.
 */
export const WeddingComposition: React.FC<WeddingProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const progress = masterScroll(frame, fps, durationInFrames);
  const elapsed = timelineProgress(frame, durationInFrames);
  const windows = sceneWindows(durationInFrames);

  const sceneProps = (index: number): WeddingSceneProps => ({
    ...props,
    sceneDurationInFrames: windows[index].sequenceLength,
    sceneOverlapInFrames: windows[index].overlap,
  });

  return (
    <AbsoluteFill
      dir="rtl"
      lang="ar"
      style={{
        background: props.palette.ivory,
        color: props.palette.espresso,
        fontFamily: FONT_FAMILY.body,
        overflow: "hidden",
      }}
    >
      <Backdrop palette={props.palette} progress={progress} />
      <Sequence
        from={windows[0].sequenceStart}
        durationInFrames={windows[0].sequenceLength}
        name="01 — Seal"
      >
        <SealOpening {...sceneProps(0)} />
      </Sequence>
      <Sequence
        from={windows[1].sequenceStart}
        durationInFrames={windows[1].sequenceLength}
        name="02 — Couple Hero"
      >
        <CoupleHero {...sceneProps(1)} />
      </Sequence>
      <Sequence
        from={windows[2].sequenceStart}
        durationInFrames={windows[2].sequenceLength}
        name="03 — Date & Welcome"
      >
        <DateMoment {...sceneProps(2)} />
      </Sequence>
      <Sequence
        from={windows[3].sequenceStart}
        durationInFrames={windows[3].sequenceLength}
        name="04 — Venue"
      >
        <VenueCard {...sceneProps(3)} />
      </Sequence>
      <Sequence
        from={windows[4].sequenceStart}
        durationInFrames={windows[4].sequenceLength}
        name="05 — Schedule & Closing"
      >
        <ScheduleTimeline {...sceneProps(4)} />
      </Sequence>
      <FrameChrome
        palette={props.palette}
        progress={elapsed}
        dateLabel={props.weddingDateArabic}
        openingLine={props.openingLine}
      />
    </AbsoluteFill>
  );
};
