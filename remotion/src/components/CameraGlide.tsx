/** Author: Codex | Created: 2026-11-25 20:37:06 +08:00 | Preview continuous camera moves between two fixed cards. */
import React from "react";
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from "remotion";

export const CAMERA_GLIDE_DURATION = 456;
const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const cards = [
  {x: 422, title: "先看全局", note: "建立关系，再推进细节。", number: "01"},
  {x: 1018, title: "再看重点", note: "同一个空间，换一个观察点。", number: "02"},
];

/** Interpolate with zero speed and acceleration at both ends of a camera move. */
const smooth = (t: number) => t ** 3 * (10 + t * (-15 + 6 * t));

/** Keep the two cards in world space while the camera trucks, banks and settles. */
export const CameraGlide: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const options = {...clamp, easing: smooth};
  const enter = interpolate(t, [.42, 1.72], [0, 1], options);
  const cross = interpolate(t, [2.6, 4.58], [0, 1], options);
  const exit = interpolate(t, [5.51, 7.02], [0, 1], options);
  const arc = Math.sin(Math.PI * cross) ** 2;
  const cameraX = 720 + (-298 * enter + 596 * cross) * (1 - exit);
  const cameraY = 540 - 7 * arc;
  const zoom = 1 + .59 * enter * (1 - exit) - .3 * arc;
  const bank = -2.1 * arc;

  return <AbsoluteFill style={{background: "#14171c", overflow: "hidden", color: "#f8f7f5", fontFamily: 'Inter, "Microsoft YaHei", sans-serif'}}>
    <AbsoluteFill style={{transform: `translate(720px, 540px) rotate(${bank}deg) scale(${zoom}) translate(${-cameraX}px, ${-cameraY}px)`, transformOrigin: "0 0"}}>
      <div style={{position: "absolute", inset: -1600, backgroundImage: "radial-gradient(#ffffff21 1px, transparent 1px)", backgroundSize: "32px 32px"}}/>
      <div style={{position: "absolute", left: 400, top: 540, width: 650, height: 1, background: "#777f8d"}}/>
      {cards.map(({x, title, note, number}, i) => {
        const focus = (i === 0 ? 1 - cross : cross) * enter * (1 - exit);
        const other = (i === 0 ? cross : 1 - cross) * enter * (1 - exit);
        return <div key={number} style={{position: "absolute", left: x - 258, top: 361, width: 516, height: 358, boxSizing: "border-box", borderRadius: 26, padding: 38, background: "#f8f7f5", color: "#191c22", opacity: 1 - .46 * other, filter: other > .001 ? `blur(${other * 3}px)` : undefined, boxShadow: `0 12px ${28 + focus * 27}px #0005`}}>
          <div style={{fontSize: 22, fontWeight: 750, letterSpacing: ".16em", color: "#465677"}}>SHOT / {number}</div>
          <div style={{fontSize: 62, fontWeight: 900, marginTop: 64, letterSpacing: "-.04em"}}>{title}</div>
          <div style={{fontSize: 21, marginTop: 14, color: "#535b69"}}>{note}</div>
        </div>;
      })}
    </AbsoluteFill>
    <div style={{position: "absolute", top: 86, left: 96, fontSize: 23, letterSpacing: ".19em", fontWeight: 700}}>MOTION STUDIO / 镜头切换</div>
  </AbsoluteFill>;
};
