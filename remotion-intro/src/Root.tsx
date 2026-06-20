import "./index.css";
import { Composition } from "remotion";
import { Intro } from "./Composition";
import { IntroGsap } from "./IntroGsap";
import { TikTokEdit } from "./TikTokEdit";
import { Edit3, TOTAL_FRAMES } from "./Edit3";
import { Edit4, TOTAL_FRAMES_4 } from "./Edit4";
import { IntroEdit, INTRO_DEFAULTS, buildTimeline, compFpsFor, type IntroProps } from "./IntroEdit";
import words4 from "./words4.json";
import { SolveDe, SOLVE_FRAMES } from "./SolveDe";
import { SolveDe2, SOLVE2_FRAMES } from "./SolveDe2";
import { SolveDe3, SOLVE3_FRAMES } from "./SolveDe3";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Intro"
        component={Intro}
        durationInFrames={340}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="IntroGsap"
        component={IntroGsap}
        durationInFrames={384}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="TikTokEdit"
        component={TikTokEdit}
        durationInFrames={2964}
        fps={25}
        width={1080}
        height={1920}
      />
      <Composition
        id="Edit3"
        component={Edit3}
        durationInFrames={TOTAL_FRAMES}
        fps={30000 / 1001}
        width={1080}
        height={1920}
      />
      <Composition
        id="Edit4"
        component={Edit4}
        durationInFrames={TOTAL_FRAMES_4}
        fps={30000 / 1001}
        width={1080}
        height={1920}
      />
      <Composition
        id="SolveDe"
        component={SolveDe}
        durationInFrames={SOLVE_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="SolveDe2"
        component={SolveDe2}
        durationInFrames={SOLVE2_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="SolveDe3"
        component={SolveDe3}
        durationInFrames={SOLVE3_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="IntroEdit"
        component={IntroEdit}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={300}
        defaultProps={{ ...INTRO_DEFAULTS, words: words4 as IntroProps["words"] }}
        calculateMetadata={({ props }) => {
          const p = { ...INTRO_DEFAULTS, ...props } as IntroProps;
          const fps = compFpsFor(p.srcFps);
          const tl = buildTimeline(p.segs, fps);
          return {
            fps,
            durationInFrames: Math.max(1, tl.total),
            width: 1080,
            height: 1920,
          };
        }}
      />
    </>
  );
};
