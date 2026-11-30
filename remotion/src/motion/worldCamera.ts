/** Author: Codex | Created: 2026-11-25 21:01:27 +08:00 | Sample a continuous camera over fixed world positions. */
import {easing} from "./engine";

export type WorldCamera = {x:number; y:number; zoom:number; roll:number};
export type CameraMove = {start:number; end:number; to:WorldCamera; arcY?:number; pullback?:number; bank?:number};

/** Sample a sorted, nonoverlapping move plan in seconds, keeping the current pose between moves. */
export const sampleWorldCamera = (time:number, initial:WorldCamera, moves:readonly CameraMove[]):WorldCamera => {
  let from = initial;
  for (const move of moves) {
    if (time < move.start) break;
    if (time >= move.end) {from = move.to;continue;}
    const p = easing((time - move.start) / (move.end - move.start));
    const arc = Math.sin(Math.PI * p) ** 2;
    return {
      x:from.x + (move.to.x - from.x) * p,
      y:from.y + (move.to.y - from.y) * p + (move.arcY ?? 0) * arc,
      zoom:Math.max(.1, from.zoom + (move.to.zoom - from.zoom) * p - (move.pullback ?? 0) * arc),
      roll:from.roll + (move.to.roll - from.roll) * p + (move.bank ?? 0) * arc,
    };
  }
  return from;
};

/** Map a world point to the center of a screen-sized viewport. */
export const worldTransform = (pose:WorldCamera, width:number, height:number) =>
  `translate(${width/2}px, ${height/2}px) rotate(${pose.roll}deg) scale(${pose.zoom}) translate(${-pose.x}px, ${-pose.y}px)`;

export type SceneCameraCue = {target:string; startMs:number; endMs:number; x:number; y:number; zoom:number; motion:"straight"|"arc"};

/** Convert saved editor coordinates and scene-relative milliseconds to camera moves. */
export const sampleSceneCamera = (time:number, cues:readonly SceneCameraCue[], width:number, height:number) => sampleWorldCamera(time,{x:width/2,y:height/2,zoom:1,roll:0},cues.map(cue=>({start:cue.startMs/1000,end:cue.endMs/1000,to:{x:cue.x,y:cue.y,zoom:cue.zoom,roll:0},...(cue.motion==="arc"?{arcY:-38,pullback:.12,bank:2.6}:{})})));
