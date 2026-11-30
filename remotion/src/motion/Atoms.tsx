/** Author: Codex | Created: 2026-11-25 20:47:01 +08:00 | Five first-phase motion atoms and their preview metadata. */
import React from "react";
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from "remotion";
import {clamp01, easing, motionBlur, overshoot, phase, springMotion, squashStretch, stagger} from "./engine";

export type MotionAtomProps = {speed?: number; amount?: number};
const INK = "#262121";
const PAPER = "#f4efe5";
const RUST = "#a63824";
const TEAL = "#225951";
const W = 1440, H = 1080;

/** Read the current frame as seconds for consistent timing across frame rates. */
const useClock = () => {const frame = useCurrentFrame(); const {fps} = useVideoConfig(); return {frame, fps, t: frame / fps};};

/** Provide a quiet 4:3 editorial stage shared by the five independent previews. */
const Stage: React.FC<{name: string; label: string; children: React.ReactNode}> = ({name, label, children}) => <AbsoluteFill style={{background: PAPER, color: INK, fontFamily: 'Inter, "Microsoft YaHei", sans-serif', overflow: "hidden"}}>
  <div style={{position: "absolute", top: 85, left: 94, fontSize: 22, fontWeight: 700, letterSpacing: ".15em"}}>{label}</div>
  <div style={{position: "absolute", top: 123, left: 90, fontSize: 68, fontWeight: 900}}>{name}</div>
  {children}
</AbsoluteFill>;

/** Sample successive ballistic arcs and mark contact for the deformation pass. */
const ballAt = (seconds: number, speed: number, restitution: number) => {
  let local = Math.max(0, (seconds - .45) * speed), height = 390;
  let duration = Math.sqrt(2 * height / 500);
  if (local < duration) return {height: height - 250 * local ** 2, impact: 0};
  local -= duration;
  for (let i = 0; i < 4; i++) {
    height *= restitution ** 2;
    duration = 2 * Math.sqrt(2 * height / 500);
    if (local < duration) {
      const u = local / duration;
      return {height: 4 * height * u * (1 - u), impact: Math.exp(-local / .062) * (.38 - .065 * i)};
    }
    local -= duration;
  }
  return {height: 0, impact: .14 * Math.exp(-local / .07)};
};

/** Show gravity, decreasing bounce height, impact deformation and contact shadow. */
export const BounceBall: React.FC<MotionAtomProps> = ({speed = 1, amount = .62}) => {
  const {fps,t} = useClock();
  const ball = ballAt(t, speed, amount);
  const shape = squashStretch(ball.impact);
  return <Stage name="重力与回弹" label="01 / PHYSICS"><svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
    <path d="M240 830H1200" stroke={INK} strokeWidth="3"/>
    <ellipse cx="720" cy="833" rx={91 - ball.height * .098} ry="14" fill={INK} opacity={.23 - ball.height * .00045}/>
    {motionBlur(t, fps, 1.3).map((sample,i) => <circle key={i} cx="720" cy={758 - ballAt(sample.time,speed,amount).height} r="70" fill={RUST} opacity={sample.opacity * clamp01(ball.height / 70)}/>)}
    <ellipse cx="720" cy={830 - 72 * shape.y - ball.height} rx={72 * shape.x} ry={72 * shape.y} fill={RUST}/>
    <path d="M895 412v402" stroke={INK} strokeDasharray="4 12" opacity=".25"/>
  </svg></Stage>;
};

/** Morph equal-length SVG contours with a shared center and a controlled rotation. */
export const MorphShape: React.FC<MotionAtomProps> = ({speed = 1, amount = .82}) => {
  const {t} = useClock();
  const p = phase(t,.57,1.6,speed), q = phase(t,2.6,1.3,speed);
  const points = Array.from({length: 120}, (_,i) => {
    const theta = i / 120 * Math.PI * 2 - Math.PI / 2;
    const radius = 222 * (1 - .5 * amount * (1 - Math.cos(theta * 5 + Math.PI)) * p * (1 - q));
    return `${720 + radius * Math.cos(theta + .25 * p + .3 * q)},${570 + radius * Math.sin(theta + .25 * p + .3 * q)}`;
  }).join(" ");
  return <Stage name="形状连续变形" label="02 / CONTOUR"><svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
    <circle cx="720" cy="570" r="257" fill="none" stroke={INK} strokeDasharray="3 10" opacity=".35"/>
    <polygon points={points} fill={TEAL}/><circle cx="720" cy="570" r="8" fill={PAPER}/>
  </svg></Stage>;
};

const inkPath = "M225 745 C343 756 367 426 525 489 C650 539 524 815 699 789 C834 769 734 400 924 411 C1027 418 1021 585 1196 454";

/** Draw a continuous ink stroke, then add a staggered arrow tip. */
export const HandDrawnPath: React.FC<MotionAtomProps> = ({speed = 1, amount = 10}) => {
  const {t} = useClock();
  const p = phase(t,.42,2.65,speed), tip = phase(t,.42 + 2.48 / speed,.48,speed,"out");
  const finish = phase(t,.42 + 2.91 / speed,.55,speed);
  return <Stage name="一笔串起路径" label="03 / INK"><svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" fill="none">
    <path d={inkPath} stroke={TEAL} opacity=".2" strokeWidth="3" strokeDasharray="3 11"/>
    <path d={inkPath} stroke={TEAL} strokeWidth={amount} strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0}/>
    <path d="M1139 446 Q1179 454 1196 454 Q1181 479 1176 507" stroke={TEAL} strokeWidth={amount} strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - tip} opacity={tip > 0 ? 1 : 0}/>
    <path d="M263 805Q315 812 361 795" stroke={RUST} strokeWidth="5" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - finish} opacity={finish > 0 ? 1 : 0}/>
  </svg></Stage>;
};

/** Stagger strong typographic beats and settle one accent underline. */
export const KineticText: React.FC<MotionAtomProps> = ({speed = 1, amount = .65}) => {
  const {frame,fps,t} = useClock();
  const line = phase(t,1.95 / speed,.62,speed);
  const final = phase(t,2.9 / speed,.76,speed);
  return <Stage name="文字有轻重" label="04 / TYPE"><div style={{position:"absolute",left:145,top:346}}>
    {["先看", "再懂", "记住"].map((word,i) => {
      const start = stagger(.32,i,.53) / speed;
      const p = springMotion(frame,fps,start,{speed,weight:1,elasticity:1,damping:19 - amount * 5,anticipation:.08});
      return <div key={word} style={{display:"inline-block",marginRight:46,opacity:clamp01(p),transform:`translateY(${64 * (1 - p)}px)`,fontSize:172,fontWeight:900,color:i===2?RUST:INK}}>{word}</div>;
    })}
    <div style={{width:340,height:10,background:RUST,marginLeft:780,transformOrigin:"left",transform:`scaleX(${line})`}}/>
    <p style={{color:TEAL,fontSize:34,fontWeight:700,opacity:final,transform:`translateY(${22 * (1-final)}px)`}}>把一段信息，拆成三个节拍。</p>
  </div></Stage>;
};

/** Join two shots around one circular anchor while surrounding context changes. */
export const MatchTransition: React.FC<MotionAtomProps> = ({speed = 1, amount = .72}) => {
  const {t} = useClock();
  const a = phase(t,.4,1.32,speed), b = phase(t,2.03,1.46,speed), c = phase(t,3.55,.75,speed);
  const travel = overshoot(a,{anticipation: .1 * amount,followThrough: .06 * amount});
  const x = 420 + 300 * travel + 270 * b;
  const r = 110 + 72 * a - 54 * b;
  const dial = easing(b);
  return <Stage name="让形状接住下一镜" label="05 / MATCH CUT"><svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
    <g opacity={1 - dial}><path d="M210 742 Q401 602 547 742T1190 742" fill="none" stroke={TEAL} strokeWidth="8"/><path d="M210 793H1220" stroke={TEAL} opacity=".29" strokeWidth="3"/></g>
    <g opacity={dial}>{Array.from({length:12},(_,i)=><path key={i} d={`M${x} ${564-r-35}v-18`} stroke={INK} strokeWidth="5" transform={`rotate(${i*30} ${x} 564)`}/>)}<path d={`M${x - 42} 570h84`} stroke={PAPER} strokeWidth="4"/></g>
    <circle cx={x} cy="564" r={r} fill={RUST}/>
    <g opacity={dial}><path d={`M${x} 564v-${r*.62} M${x} 564l${r*.44} ${r*.21}`} stroke={PAPER} strokeWidth="9" strokeLinecap="round" transform={`rotate(${62*c} ${x} 564)`}/><circle cx={x} cy="564" r="9" fill={PAPER}/></g>
    <text x="212" y="909" fontSize="29" fontWeight="700" fill={TEAL} opacity={1-dial}>01 / 落日</text><text x="212" y="909" fontSize="29" fontWeight="700" fill={TEAL} opacity={dial}>02 / 表盘</text>
  </svg></Stage>;
};

export const MOTION_ATOMS = [
  {id:"BOUNCE-BALL", name:"物理弹跳", component:BounceBall, seconds:7.2, amount:.62, min:.36, max:.73, step:.01, parameter:"回弹系数", style:"扁平矢量", example:"表现能量损耗、回弹或触地反馈。"},
  {id:"MORPH-SHAPE", name:"SVG 变形", component:MorphShape, seconds:4.8, amount:.82, min:.2, max:1, step:.01, parameter:"轮廓变形幅度", style:"扁平矢量", example:"用一条连续轮廓表达同一事物的状态变化。"},
  {id:"HAND-DRAWN-PATH", name:"手绘路径", component:HandDrawnPath, seconds:5, amount:10, min:3, max:19, step:1, parameter:"笔画粗细", style:"逐帧手绘", example:"沿讲解顺序串联步骤或标注路径。"},
  {id:"KINETIC-TEXT", name:"动态字体", component:KineticText, seconds:4.8, amount:.65, min:0, max:1, step:.01, parameter:"弹性强调", style:"动态字体排版", example:"用停顿和字重强调三次信息落点。"},
  {id:"MATCH-TRANSITION", name:"匹配转场", component:MatchTransition, seconds:5.6, amount:.72, min:0, max:1, step:.01, parameter:"预备与跟随幅度", style:"复古拼贴", example:"沿用圆形锚点，从落日切到表盘。"},
] as const;

