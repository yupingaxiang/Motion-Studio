/** Author: Codex | Created: 2026-11-25 20:20:28 +08:00 | Outrun motion study in neutral grayscale. */
import React from "react";
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from "remotion";

export const OUTRUN_DURATION_FRAMES = 420;
const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const ease = Easing.bezier(.52, .03, .22, 1);
const palm = "M4 214C16 161 22 101 8 49C-11 27 -38 35 -62 55C-49 25 -15 15 7 34C-3 7 -23 -2 -47 1C-22 -17 3 -7 17 25C27 -4 50 -9 73 2C49 5 38 20 33 36C57 19 87 30 101 54C77 40 54 38 37 49C41 104 35 164 27 214Z";

/** Render a grayscale title beat over a moving road grid; reduced motion keeps the scene still. */
export const OutrunClay: React.FC<{title?: string; reducedMotion?: boolean}> = ({title = "复古未来", reducedMotion = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = reducedMotion ? 3.4 : frame / fps;
  const rise = interpolate(t, [0, 1.55], [88, 0], {...clamp, easing: Easing.out(Easing.cubic)});
  const push = interpolate(t, [2.15, 4.9], [0, 1], {...clamp, easing: ease});
  const titleIn = interpolate(t, [1.55, 2.45], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const titleExit = interpolate(t, [5.15, 6.1], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  const fade = interpolate(t, [0, .32, 6.15, 7], [0, 1, 1, 0], clamp);
  const horizon = 591;
  const phase = (t / 2) % 1;

  return <AbsoluteFill
    style={{
      backgroundColor: "#a62a2a",
      backgroundImage: "none",
      backgroundPosition: "0% 0%",
      backgroundSize: "auto auto",
      backgroundRepeat: "repeat",
      backgroundOrigin: "padding-box",
      backgroundClip: "border-box",
      backgroundAttachment: "scroll",
      overflow: "hidden"
    }}
  >
    <AbsoluteFill style={{opacity: fade}}>
      <svg viewBox="0 0 1440 1080" width="100%" height="100%" style={{transform: `scale(${1 + push * .16})`, transformOrigin: "50% 55%"}}>
        <defs>
          <linearGradient id="outrun-sky" x2="0" y2="1"><stop stopColor="#191919"/><stop offset="1" stopColor="#626262"/></linearGradient>
          <linearGradient id="outrun-sun" x2="0" y2="1"><stop stopColor="#fafafa"/><stop offset="1" stopColor="#a7a7a7"/></linearGradient>
          <radialGradient id="outrun-halo"><stop stopColor="#dedede" stopOpacity=".45"/><stop offset="1" stopColor="#dedede" stopOpacity="0"/></radialGradient>
          <clipPath id="outrun-sky-cut"><rect width="1440" height={horizon}/></clipPath>
          <mask id="outrun-sun-cut"><rect width="1440" height="1080" fill="white"/>{Array.from({length: 8}, (_, i) => <rect key={i} x="480" y={399 + i * 20} width="480" height={3 + i * 1.45} fill="black"/>)}</mask>
        </defs>
        <rect width="1440" height={horizon} fill="url(#outrun-sky)"/>
        <g clipPath="url(#outrun-sky-cut)">
          <g transform={`translate(0 ${rise})`}>
            <ellipse cx="720" cy="415" rx="514" ry="306" fill="url(#outrun-halo)"/>
            <circle cx="720" cy="398" r="205" fill="url(#outrun-sun)" mask="url(#outrun-sun-cut)"/>
          </g>
          <path d="M0 575L118 529 208 553 295 524 403 563 492 548 615 584 779 579 866 552 955 567 1049 528 1130 548 1248 524 1440 571V591H0Z" fill="#383838"/>
          <path d={palm} transform="translate(180 371) scale(1.03)" fill="#191919"/>
          <path d={palm} transform="translate(1238 414) scale(-.84 .84)" fill="#191919"/>
        </g>
        <rect y={horizon} width="1440" height="489" fill="#161616"/>
        <g stroke="#919191" strokeWidth="1.5">
          {Array.from({length: 33}, (_, i) => <line key={i} x1={720 + (i - 16) * 5} y1={horizon} x2={720 + (i - 16) * 118} y2="1080" opacity=".39"/>)}
          {Array.from({length: 16}, (_, i) => {
            const depth = (i + phase) / 16;
            const y = horizon + 489 * depth ** 2.85;
            return <line key={i} x1="0" x2="1440" y1={y} y2={y} opacity={Math.min(depth * .66, (1 - depth) * 4)}/>;
          })}
        </g>
        <path d={`M0 ${horizon}H1440`} stroke="#cfcfcf" strokeOpacity=".74" strokeWidth="2"/>
      </svg>
      {title && <div style={{position: "absolute", top: 678, left: 96, right: 96, textAlign: "center", color: "#f5f5f5", fontFamily: 'Inter, "Microsoft YaHei", sans-serif', opacity: titleIn * (1 - titleExit), transform: `translateY(${(1 - titleIn) * 33 - titleExit * 23}px)`, textShadow: "0 3px 24px #141414"}}>
        <div style={{fontSize: 22, fontWeight: 700, letterSpacing: ".22em"}}>OUTRUN / MOTION STUDY</div>
        <div style={{fontSize: 98, fontWeight: 900, letterSpacing: "-.02em", lineHeight: 1.1, marginTop: 16}}>{title}</div>
      </div>}
    </AbsoluteFill>
  </AbsoluteFill>;
};
