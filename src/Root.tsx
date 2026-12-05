import "./index.css";
import { Composition, Folder, Still } from "remotion";
import { compileFilm } from "./engine/compile/compile";
import { Film, type FilmProps } from "./engine/Film";
import { FILMS } from "./films";
import { savefixStagePlates } from "./films/savefix-stage-plates";
import { GpuProbe } from "./probe/GpuProbe";
import { PLAY_PROMO_DURATION_FRAMES, SaveFixPlayPromo16x9 } from "./savefix/SaveFixPlayPromo16x9";
import { SAVEFIX_CAFE_SHOCK_FRAMES, SaveFixCafeShockFilm } from "./savefix/SaveFixCafeShockFilm";
import { SAVEFIX_NIGHT_SCROLL_FRAMES, SaveFixNightScrollFilm } from "./savefix/SaveFixNightScrollFilm";
import { SAVEFIX_NEURAL_SYNC_FRAMES, SaveFixNeuralSyncFilm } from "./savefix/SaveFixNeuralSyncFilm";
import { SaveFixDecemberSeriesFilm, type DecemberReelSpec } from "./savefix/SaveFixDecemberSeriesFilm";
import decemberSeriesJson from "./savefix/decemberSeriesData.json";
import { SaveFixStoreCardAr, STORE_CARDS_AR } from "./savefix/SaveFixStoreCardsAr";
import {
  WEDDING_DEFAULT_PROPS,
  WEDDING_DURATION_FRAMES,
  WEDDING_FPS,
  WEDDING_HEIGHT,
  WEDDING_WIDTH,
  WeddingComposition,
  WeddingPropsSchema,
} from "./compositions/wedding-youssef-mai";

const DECEMBER_REELS = decemberSeriesJson as DecemberReelSpec[];
import { ASPECTS } from "./stage3d/schema";

/** Films × aspects are registered from data; adding a film never touches this file. */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="VeloraFrame-Studio">
        {FILMS.map((spec) => {
          const compiled = compileFilm(spec);
          return (
            <Folder key={compiled.spec.id} name={compiled.spec.id}>
              {compiled.spec.output.aspects.map((aspect) => (
                <Composition
                  key={aspect}
                  id={`${compiled.spec.id}-${aspect}`}
                  component={Film}
                  durationInFrames={compiled.durationInFrames}
                  fps={compiled.fps}
                  width={ASPECTS[aspect].width}
                  height={ASPECTS[aspect].height}
                  defaultProps={{ spec }}
                />
              ))}
            </Folder>
          );
        })}
        <Composition
          id="FactoryFilm"
          component={Film}
          durationInFrames={1}
          fps={60}
          width={1920}
          height={1080}
          defaultProps={{ spec: FILMS[0] } satisfies FilmProps}
          calculateMetadata={({ props }: { props: FilmProps }) => {
            const compiled = compileFilm(props.spec);
            const aspect = props.aspect ?? compiled.spec.output.aspects[0];
            if (!compiled.spec.output.aspects.includes(aspect)) throw new Error("Aspect is outside the validated factory plan");
            return { ...ASPECTS[aspect], durationInFrames: compiled.durationInFrames, fps: compiled.fps };
          }}
        />
      </Folder>
      <Folder name="SaveFix-Studio">
        <Composition
          id="SaveFix-NightScroll-9x16"
          component={SaveFixNightScrollFilm}
          durationInFrames={SAVEFIX_NIGHT_SCROLL_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="SaveFix-NightScroll-16x9"
          component={SaveFixNightScrollFilm}
          durationInFrames={SAVEFIX_NIGHT_SCROLL_FRAMES}
          fps={60}
          width={1920}
          height={1080}
        />
        <Composition
          id="SaveFix-CafeShock-9x16"
          component={SaveFixCafeShockFilm}
          durationInFrames={SAVEFIX_CAFE_SHOCK_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="SaveFix-CafeShock-16x9"
          component={SaveFixCafeShockFilm}
          durationInFrames={SAVEFIX_CAFE_SHOCK_FRAMES}
          fps={60}
          width={1920}
          height={1080}
        />
        <Composition
          id="SaveFix-NeuralSync-9x16"
          component={SaveFixNeuralSyncFilm}
          durationInFrames={SAVEFIX_NEURAL_SYNC_FRAMES}
          fps={60}
          width={1080}
          height={1920}
        />
        <Composition
          id="SaveFix-NeuralSync-16x9"
          component={SaveFixNeuralSyncFilm}
          durationInFrames={SAVEFIX_NEURAL_SYNC_FRAMES}
          fps={60}
          width={1920}
          height={1080}
        />
        <Composition
          id="SaveFix-PlayPromo-16x9"
          component={SaveFixPlayPromo16x9}
          durationInFrames={PLAY_PROMO_DURATION_FRAMES}
          fps={60}
          width={1920}
          height={1080}
        />
      </Folder>
      <Folder name="SaveFix-Store-Ar">
        {STORE_CARDS_AR.map((card) => (
          <Still
            key={card.id}
            id={`SaveFixStoreCardAr-${card.id}`}
            component={SaveFixStoreCardAr}
            width={1080}
            height={1920}
            defaultProps={{ card }}
          />
        ))}
      </Folder>
      <Folder name="SaveFix-December-Series">
        {DECEMBER_REELS.map((reel) => (
          <Composition
            key={reel.compId}
            id={reel.compId}
            component={SaveFixDecemberSeriesFilm}
            durationInFrames={reel.durationFrames}
            fps={60}
            width={1080}
            height={1920}
            defaultProps={{ spec: reel }}
          />
        ))}
      </Folder>
      <Folder name="SaveFix-Stage-Plates">
        {savefixStagePlates.map((spec) => {
          const compiled = compileFilm(spec);
          return (
            <Composition
              key={compiled.spec.id}
              id={`StagePlate-${compiled.spec.id}`}
              component={Film}
              durationInFrames={compiled.durationInFrames}
              fps={compiled.fps}
              width={1080}
              height={1920}
              defaultProps={{ spec }}
            />
          );
        })}
      </Folder>
      <Folder name="Weddings">
        <Composition
          id="WeddingYoussefMai"
          component={WeddingComposition}
          durationInFrames={WEDDING_DURATION_FRAMES}
          fps={WEDDING_FPS}
          width={WEDDING_WIDTH}
          height={WEDDING_HEIGHT}
          defaultProps={WEDDING_DEFAULT_PROPS}
          schema={WeddingPropsSchema}
          calculateMetadata={({ props }) => ({
            durationInFrames: Math.round(props.durationInSeconds * WEDDING_FPS),
          })}
        />
      </Folder>
      <Folder name="Diagnostics">
        <Composition id="GpuProbe" component={GpuProbe} durationInFrames={60} fps={60} width={1280} height={720} />
      </Folder>
    </>
  );
};
