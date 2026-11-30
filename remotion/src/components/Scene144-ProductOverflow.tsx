/** Author: Codex | Modified: 2026-11-25 20:09:15 +08:00 | Adapt the supplied product overflow scene and add per-tile media. */
import React from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";

export const PRODUCT_OVERFLOW_DURATION_FRAMES = 150;
const WIDTH = 1440;
const HEIGHT = 1080;
const TILE_SIZE = 102;
const GAP = 14;
const WAVE_DELAY_PER_PIXEL = 0.042;
const MAX_SCALE = 1.24;
const FIELD_HALF_WIDTH = 475;
const FIELD_HALF_HEIGHT = 295;

export type ProductOverflowAsset = {
  type: "image" | "video";
  src: string;
  fit?: "cover" | "contain";
};

export interface ProductOverflowProps {
  /** Cycle through these assets to fill every visible tile. */
  media?: readonly ProductOverflowAsset[];
  /** Override a tile by its original zero-based grid index. */
  assets?: Record<number, ProductOverflowAsset>;
}

const DEMO_MEDIA: readonly ProductOverflowAsset[] = [
  ...["TEXT-001", "FLOW-001", "DATA-001", "COMP-001"].map((id) => ({type: "image" as const, src: `fred-examples/${id}.jpg`})),
  {type: "image", src: "scene-assets/3c981b8118e94a2d0fd23d4f6159f4f03467d6ce3f7d1ff03974440e8d2480bf.jpg"},
];

/** Resolve a public-folder path while preserving already resolved or remote URLs. */
const resolveAsset = (src: string) => /^(?:https?:\/\/|\/)/.test(src) ? src : staticFile(src);

const COLS = Math.ceil(WIDTH / (TILE_SIZE + GAP)) + 2;
const ROWS = Math.ceil(HEIGHT / (TILE_SIZE + GAP)) + 2;

/** Generate stable tile variation across seeks and renders. */
const seeded = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const PRODUCTS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const r = seeded(i + 1), r2 = seeded(i * 7 + 3), r3 = seeded(i * 13 + 5);
  const x = -TILE_SIZE / 2 + col * (TILE_SIZE + GAP) + (r - 0.5) * 6;
  const y = -TILE_SIZE / 2 + row * (TILE_SIZE + GAP) + (r2 - 0.5) * 6;
  const dx = x + TILE_SIZE / 2 - WIDTH / 2, dy = y + TILE_SIZE / 2 - HEIGHT / 2;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return { i, x, y, rotation: (r3 - 0.5) * 16, delay: dist * WAVE_DELAY_PER_PIXEL + r * 8, size: TILE_SIZE };
}).filter(({x, y, size}) => Math.abs(x + size / 2 - WIDTH / 2) <= FIELD_HALF_WIDTH && Math.abs(y + size / 2 - HEIGHT / 2) <= FIELD_HALF_HEIGHT);

/** Reveal a bounded central tile field with the original pop and wobble, then push in. */
export const Scene144ProductOverflow: React.FC<ProductOverflowProps> = ({media, assets = {}}) => {
  const frame = useCurrentFrame();
  const pool = media?.length ? media : DEMO_MEDIA;
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [135, PRODUCT_OVERFLOW_DURATION_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const masterOpacity = Math.min(fadeIn, fadeOut);
  const overflowScale = interpolate(frame, [80, 130], [1, MAX_SCALE], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: "#0A0E14", display: "flex", alignItems: "center", justifyContent: "center", opacity: masterOpacity }}>
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ transform: `scale(${overflowScale})` }}>
        {PRODUCTS.map((p, slot) => {
          const i = p.i;
          const popFrame = Math.max(0, frame - 5 - p.delay);
          if (popFrame <= 0) return null;
          const popSpring = spring({ frame: popFrame, fps, config: { damping: 10, stiffness: 160, mass: 0.6 } });
          const scale = popSpring;
          const half = p.size / 2;
          const cx = p.x + half;
          const cy = p.y + half;
          const asset = assets[i] ?? pool[slot % pool.length];
          const wobble = popSpring >= 0.95 ? Math.sin(frame * 0.05 + i * 1.7) * 1.5 : 0;
          return (
            <g key={i} transform={`translate(${cx + wobble},${cy}) scale(${scale}) translate(${-cx},${-cy}) rotate(${p.rotation * (1 - popSpring * 0.5)} ${cx} ${cy})`}>
              <foreignObject x={p.x + 2} y={p.y + 2} width={p.size - 4} height={p.size - 4}>
                <div style={{width: "100%", height: "100%", borderRadius: p.size * 0.22, overflow: "hidden"}}>
                  {asset.type === "image" ? (
                    <Img src={resolveAsset(asset.src)} style={{width: "100%", height: "100%", objectFit: asset.fit ?? "cover"}} />
                  ) : (
                    <OffthreadVideo muted src={resolveAsset(asset.src)} style={{width: "100%", height: "100%", objectFit: asset.fit ?? "cover"}} />
                  )}
                </div>
              </foreignObject>
            </g>
          );
        })}
        {frame > 60 && (() => {
          const glowOp = interpolate(frame, [60, 90], [0, 0.25], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const glowR = interpolate(frame, [60, 130], [100, 500], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return <circle cx={WIDTH / 2} cy={HEIGHT / 2} r={glowR} fill="url(#s144centerGlow)" opacity={glowOp} />;
        })()}
        <defs>
          <radialGradient id="s144centerGlow">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </radialGradient>
        </defs>
      </svg>
    </AbsoluteFill>
  );
};
