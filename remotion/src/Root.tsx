/** Author: Codex | Modified: 2026-11-28 11:51:00 +08:00 | Register templates, approved episodes, and timed workbench previews. */
/**
 * Motion Studio Remotion 入口。
 * 注册四个 4:3 动效组件。
 *
 * 每个 composition 的 props 含 styleId，组件据此适配风格。
 * 默认画幅 4:3，1440x1080，30fps。
 */

import { Composition } from "remotion";
import { TextReveal } from "./components/TextReveal";
import { FlowExpand } from "./components/FlowExpand";
import { ConceptCompare } from "./components/ConceptCompare";
import { DataTrend } from "./components/DataTrend";

import { withSceneBackground } from "./components/SceneBackground";
const TextScene = withSceneBackground(TextReveal);
const FlowScene = withSceneBackground(FlowExpand);
const CompareScene = withSceneBackground(ConceptCompare);
const DataScene = withSceneBackground(DataTrend);
import { FredHighlight, FredStack, FredRetype, FredFocus } from "./components/FredTemplates";
import {NumberCounter,MediaFlash,CounterFlashIntro} from "./components/CounterFlash";
import {StickerExplainer} from "./components/StickerExplainer";
import {PresenterEnter,PresenterReturn} from "./components/PresenterTransition";
import {EditableScene} from "./components/EditableScene";
import {SkillMatrix,PromptLesson,KnowledgeLookup} from "./components/KnowledgeLessons";
import {KeywordOpening} from "./components/KeywordOpening";
import {ApprovedEpisode} from "./components/ApprovedEpisode";
import {LayeredPresenterDemo} from "./components/LayeredPresenterDemo";
import {ScreenshotFocus,screenshotFocusDefaults} from "./components/ScreenshotFocus";
import {AssetShowcase,assetShowcaseDefaults} from "./components/AssetShowcase";
import {FilmReel,filmReelDefaults} from "./components/FilmReel";
import {Scene130SkillShowcase, SKILL_SHOWCASE_DURATION_FRAMES} from './components/Scene130-SkillShowcase';
import {Scene144ProductOverflow, PRODUCT_OVERFLOW_DURATION_FRAMES} from './components/Scene144-ProductOverflow';
import {TrendingHashtags, TRENDING_HASHTAGS_DURATION_FRAMES} from './components/TrendingHashtags';
import {OutrunClay, OUTRUN_DURATION_FRAMES} from './components/OutrunClay';
import {CameraGlide, CAMERA_GLIDE_DURATION} from './components/CameraGlide';
import {MOTION_ATOMS} from './motion/Atoms';
import {WorldCanvasDemo, WORLD_CANVAS_FRAMES} from "./components/WorldCanvasDemo";
import {MotionPlanPreview} from "./components/MotionPlanPreview";
const FPS = 30;

/** Register real previews at their native output dimensions. */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      {MOTION_ATOMS.map(({id,component,seconds,amount})=><Composition key={id} id={id} component={component} durationInFrames={Math.ceil(seconds*60)} fps={60} width={1440} height={1080} defaultProps={{speed:1,amount}}/>)}
      <Composition id="WORLD-CANVAS" component={WorldCanvasDemo} durationInFrames={WORLD_CANVAS_FRAMES} fps={60} width={1440} height={1080} defaultProps={{sound:true}}/>
      <Composition id="CAMERA-GLIDE" component={CameraGlide} durationInFrames={CAMERA_GLIDE_DURATION} fps={60} width={1440} height={1080}/>
      <Composition id="OUTRUN-CLAY" component={OutrunClay} durationInFrames={OUTRUN_DURATION_FRAMES} fps={60} width={1440} height={1080} defaultProps={{title: "复古未来", reducedMotion: false}}/>
      <Composition id="TRENDING-HASHTAGS" component={TrendingHashtags} durationInFrames={TRENDING_HASHTAGS_DURATION_FRAMES} fps={FPS} width={1440} height={1080} defaultProps={{}}/>
      <Composition id="PRODUCT-OVERFLOW" component={Scene144ProductOverflow} durationInFrames={PRODUCT_OVERFLOW_DURATION_FRAMES} fps={FPS} width={1440} height={1080} defaultProps={{assets: {}}}/>
      <Composition id="SKILL-SHOWCASE" component={Scene130SkillShowcase} durationInFrames={SKILL_SHOWCASE_DURATION_FRAMES} fps={FPS} width={1440} height={1080}/>
      <Composition id="APPROVED-EPISODE" component={ApprovedEpisode} durationInFrames={4624} fps={30} width={1440} height={1080} defaultProps={{presenterSrc:"",sections:[],durationFrames:4624,enterAt:13,returnAt:4507}} calculateMetadata={({props})=>({durationInFrames:props.durationFrames})}/>
      <Composition id="LAYERED-PRESENTER-DEMO" component={LayeredPresenterDemo} durationInFrames={192} fps={30} width={1440} height={1080} defaultProps={{presenterSrc:"",cueFrames:[24,61,98,135]}}/>
      <Composition id="FILM-REEL" component={FilmReel} durationInFrames={396} fps={60} width={1440} height={1080} defaultProps={filmReelDefaults}/>
      <Composition id="ASSET-SHOWCASE" component={AssetShowcase} durationInFrames={312} fps={60} width={1440} height={1080} defaultProps={assetShowcaseDefaults}/>
      <Composition id="SCREENSHOT-FOCUS" component={ScreenshotFocus} durationInFrames={384} fps={60} width={1440} height={1080} defaultProps={screenshotFocusDefaults}/>
      <Composition id="KEYWORD-OPEN" component={KeywordOpening} durationInFrames={240} fps={30} width={1440} height={1080}/>
      <Composition id="SKILL-MATRIX" component={SkillMatrix} durationInFrames={240} fps={30} width={1440} height={1080}/>
      <Composition id="PROMPT-LESSON" component={PromptLesson} durationInFrames={300} fps={30} width={1440} height={1080}/>
      <Composition id="KNOWLEDGE-LOOKUP" component={KnowledgeLookup} durationInFrames={270} fps={30} width={1440} height={1080}/>
      <Composition id="MOTION-PLAN" component={MotionPlanPreview} durationInFrames={150} fps={30} width={1440} height={1080} defaultProps={{source:"",sourceStartFrame:0,durationFrames:150,slots:[],choices:{}}} calculateMetadata={({props})=>({durationInFrames:props.durationFrames})}/>
      <Composition id="SCENE-EDIT" component={EditableScene} durationInFrames={150} fps={30} width={1440} height={1080} defaultProps={{templateId:"TEXT-001",content:{keyword:"实时编辑"},layout:{x:0,y:0,scale:1,transparent:false},startMs:0,endMs:5000}} calculateMetadata={({props})=>({durationInFrames:Math.max(1,Math.ceil((props.sceneDurationMs??props.endMs)*.03))})}/>
      <Composition id="PRESENTER-IN" component={PresenterEnter} durationInFrames={180} fps={30} width={1440} height={1080}/>
      <Composition id="PRESENTER-OUT" component={PresenterReturn} durationInFrames={180} fps={30} width={1440} height={1080}/>
      <Composition id="STICKER-001" component={StickerExplainer} durationInFrames={270} fps={30} width={1440} height={1080}/>
      <Composition id="NUMBER-001" component={NumberCounter} durationInFrames={150} fps={30} width={1440} height={1080}/>
      <Composition id="MEDIA-001" component={MediaFlash} durationInFrames={150} fps={30} width={1440} height={1080}/>
      <Composition id="INTRO-001" component={CounterFlashIntro} durationInFrames={150} fps={30} width={1440} height={1080}/>
      <Composition id="FRED-V087" component={FredHighlight} durationInFrames={90} fps={30} width={1440} height={1080}/>
      <Composition id="FRED-STACK" component={FredStack} durationInFrames={204} fps={30} width={1440} height={1080}/>
      <Composition id="FRED-RETYPE" component={FredRetype} durationInFrames={177} fps={30} width={1440} height={1080}/>
      <Composition id="FRED-FOCUS" component={FredFocus} durationInFrames={216} fps={30} width={1440} height={1080}/>
      <Composition
        id="TEXT-001"
        component={TextScene}
        durationInFrames={90}
        fps={FPS}
        width={1440}
        height={1080}
        defaultProps={{
          keyword: "复利",
          subtitle: "大家好，今天介绍一个概念：复利。",
          styleId: "minimal-tech",
        }}
      />
      <Composition
        id="FLOW-001"
        component={FlowScene}
        durationInFrames={120}
        fps={FPS}
        width={1440}
        height={1080}
        defaultProps={{
          nodes: ["本金", "收益", "新本金", "新收益"],
          title: "利滚利的循环",
          styleId: "minimal-tech",
        }}
      />
      <Composition
        id="COMP-001"
        component={CompareScene}
        durationInFrames={120}
        fps={FPS}
        width={1440}
        height={1080}
        defaultProps={{
          leftLabel: "单利",
          rightLabel: "复利",
          leftValue: "线性增长",
          rightValue: "指数增长",
          styleId: "blueprint",
        }}
      />
      <Composition
        id="DATA-001"
        component={DataScene}
        durationInFrames={150}
        fps={FPS}
        width={1440}
        height={1080}
        defaultProps={{
          startValue: "1.00",
          endValue: "37.78",
          caption: "每天进步 1%，一年后 37 倍",
          styleId: "blueprint",
        }}
      />
    </>
  );
};







