/** Author: Codex | Modified: 2026-11-25 19:56:05 +08:00 | Adapt the supplied four-skill showcase to the Motion Studio canvas. */
import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";

export const SKILL_SHOWCASE_DURATION_FRAMES = 600;

const SKILLS = [
  { name: "Superpowers", number: "01", color: "#82B4FF", hold: 64 },
  { name: "shadcn/ui Skills", number: "02", color: "#64DDB6", hold: 86 },
  { name: "OWASP", number: "03", color: "#FFAA68", hold: 60 },
  { name: "Trail of Bits", number: "04", color: "#B5A0FF", hold: 90 },
];

const WIDTH = 1440;
const HEIGHT = 1080;
const GAP = 20;
const GRID_WIDTH = 1248;
const GRID_LEFT = (WIDTH - GRID_WIDTH) / 2;
const GRID_TOP = 110;
const TOP_HEIGHT = 350;
const LOWER_HEIGHT = 490;
const LOWER_WIDTH = (GRID_WIDTH - 2 * GAP) / 3;

/** Return the starting bounds of the full-width card or one of the three lower cards. */
const getCellRect = (index: number) => index === 0
  ? {x: GRID_LEFT, y: GRID_TOP, w: GRID_WIDTH, h: TOP_HEIGHT}
  : {x: GRID_LEFT + (index - 1) * (LOWER_WIDTH + GAP), y: GRID_TOP + TOP_HEIGHT + GAP, w: LOWER_WIDTH, h: LOWER_HEIGHT};

const GRID_INTRO = 40;
const ZOOM_IN = 25;
const ZOOM_OUT = 30;
const TOOL_STARTS = SKILLS.map((_, index) => GRID_INTRO + SKILLS.slice(0, index).reduce((total, skill) => total + ZOOM_IN + skill.hold + ZOOM_OUT, 0));
const FADE_OUT_START = SKILL_SHOWCASE_DURATION_FRAMES - 30;

/** Play the original staggered grid entry and zoom sequence with per-skill hold times. */
export const Scene130SkillShowcase: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const globalFadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const globalFadeOut = interpolate(frame, [FADE_OUT_START, SKILL_SHOWCASE_DURATION_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const masterOpacity = frame < FADE_OUT_START ? globalFadeIn : globalFadeOut;

  const gridSpring = spring({ frame, fps, config: { damping: 14, mass: 0.6, stiffness: 120 } });
  const gridScale = interpolate(gridSpring, [0, 1], [0.88, 1]);
  const gridOpacity = interpolate(gridSpring, [0, 0.4], [0, 1], { extrapolateRight: "clamp" });

  let activeIndex = -1;
  let zoomProgress = 0;
  for (let i = 0; i < SKILLS.length; i++) {
    const toolStart = TOOL_STARTS[i];
    const toolEnd = toolStart + ZOOM_IN + SKILLS[i].hold + ZOOM_OUT;
    if (frame >= toolStart && frame < toolEnd) {
      activeIndex = i;
      const localFrame = frame - toolStart;
      if (localFrame < ZOOM_IN) {
        zoomProgress = interpolate(localFrame, [0, ZOOM_IN], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      } else if (localFrame < ZOOM_IN + SKILLS[i].hold) {
        zoomProgress = 1;
      } else {
        zoomProgress = interpolate(localFrame, [ZOOM_IN + SKILLS[i].hold, ZOOM_IN + SKILLS[i].hold + ZOOM_OUT], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      }
      break;
    }
  }

  let labelOpacity = 0;
  let labelScale = 0;
  if (activeIndex >= 0) {
    const toolStart = TOOL_STARTS[activeIndex];
    const localFrame = frame - toolStart;
    const labelSpring = spring({ frame: Math.max(0, localFrame - ZOOM_IN - 5), fps, config: { damping: 10, mass: 0.4, stiffness: 200 } });
    labelScale = interpolate(labelSpring, [0, 1], [0.3, 1]);
    labelOpacity = interpolate(labelSpring, [0, 0.35], [0, 1], { extrapolateRight: "clamp" });
    if (localFrame >= ZOOM_IN + SKILLS[activeIndex].hold) {
      labelOpacity *= interpolate(localFrame, [ZOOM_IN + SKILLS[activeIndex].hold, ZOOM_IN + SKILLS[activeIndex].hold + 15], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    }
  }

  return (
    <AbsoluteFill style={{ background: "#0A0E14", opacity: masterOpacity }}>
      {/* Grid */}
      <div
        style={{
          position: "absolute", top: 0, left: 0, width: WIDTH, height: HEIGHT,
          transform: `scale(${gridScale})`, transformOrigin: "center center", opacity: gridOpacity,
        }}
      >
        {SKILLS.map((skill, i) => {
          const cell = getCellRect(i);
          const cellDelay = 5 + i * 5;
          const cellSpring = spring({ frame: Math.max(0, frame - cellDelay), fps, config: { damping: 12, mass: 0.4, stiffness: 180 } });
          const cellScale = interpolate(cellSpring, [0, 1], [0.8, 1]);
          const cellOpacity = interpolate(cellSpring, [0, 0.3], [0, 1], { extrapolateRight: "clamp" });
          const isActive = i === activeIndex;
          const dimAmount = !isActive && zoomProgress > 0 ? interpolate(zoomProgress, [0, 1], [1, 0.15]) : 1;

          return (
            <div
              key={i}
              style={{
                position: "absolute", left: cell.x, top: cell.y, width: cell.w, height: cell.h,
                borderRadius: 12, overflow: "hidden", transform: `scale(${cellScale})`,
                opacity: cellOpacity * dimAmount, border: "1px solid rgba(255,255,255,0.1)",
                boxSizing: "border-box", background: `${skill.color}08`,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16,
              }}
            >
              <div style={{ fontSize: 96, fontWeight: 900, color: skill.color, fontFamily: "'Inter', sans-serif" }}>
                {skill.number}
              </div>
              <div style={{ fontSize: 48, fontWeight: 800, color: "#FFFFFF", fontFamily: "'Inter', sans-serif", textAlign: "center", padding: "0 20px" }}>
                {skill.name}
              </div>
              <div
                style={{
                  position: "absolute", top: 10, left: 10, width: 36, height: 36, borderRadius: "50%",
                  background: skill.color, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 20, fontWeight: 800, color: "#FFFFFF",
                  opacity: zoomProgress > 0.3 && isActive ? 0 : 0.9,
                }}
              >
                {skill.number}
              </div>
            </div>
          );
        })}
      </div>

      {/* Zoomed overlay */}
      {activeIndex >= 0 && zoomProgress > 0 && (() => {
        const cell = getCellRect(activeIndex);
        const x = interpolate(zoomProgress, [0, 1], [cell.x, 0]);
        const y = interpolate(zoomProgress, [0, 1], [cell.y, 0]);
        const w = interpolate(zoomProgress, [0, 1], [cell.w, WIDTH]);
        const h = interpolate(zoomProgress, [0, 1], [cell.h, HEIGHT]);
        const borderRadius = interpolate(zoomProgress, [0, 1], [12, 0]);
        const skill = SKILLS[activeIndex];
        return (
          <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius, overflow: "hidden", zIndex: 10, background: `${skill.color}08`, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 24 }}>
            <div style={{ fontSize: 200, fontWeight: 900, color: skill.color, fontFamily: "'Inter', sans-serif" }}>{skill.number}</div>
            <div style={{ fontSize: 96, fontWeight: 800, color: "#FFFFFF", fontFamily: "'Inter', sans-serif", textAlign: "center" }}>{skill.name}</div>
          </div>
        );
      })()}

      {/* Label overlay */}
      {activeIndex >= 0 && labelOpacity > 0 && (
        <div
          style={{
            position: "absolute", bottom: 50, left: "50%",
            transform: `translateX(-50%) scale(${labelScale})`, opacity: labelOpacity,
            display: "flex", alignItems: "center", gap: 24, background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(12px)", borderRadius: 24, padding: "20px 44px",
            border: `2px solid ${SKILLS[activeIndex].color}50`,
            zIndex: 20,
          }}
        >
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 72, fontWeight: 800, color: SKILLS[activeIndex].color }}>
            {SKILLS[activeIndex].number}.
          </span>
          <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 78, fontWeight: 700, color: "#FFFFFF" }}>
            {SKILLS[activeIndex].name}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};
