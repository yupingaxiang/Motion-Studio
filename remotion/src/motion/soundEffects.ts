/** Author: Codex | Created: 2026-11-25 21:01:27 +08:00 | Shared sound effects with editable usage notes. */
export const SOUND_EFFECTS = [
  {id:"click", name:"轻点击", use:"选中或确认一个小操作", file:"click_001.wav"},
  {id:"drop", name:"落点", use:"卡片、图标或物体落稳", file:"drop_001.wav"},
  {id:"pluck", name:"拨弦提示", use:"新细节或关键词揭示", file:"pluck_001.wav"},
  {id:"confirmation", name:"完成提示", use:"结果出现或操作结束", file:"confirmation_001.wav"},
  {id:"push", name:"展开滑音", use:"镜头加速、推近或展开", file:"maximize_004.wav"},
  {id:"pull", name:"收束滑音", use:"镜头拉远或结束一段", file:"minimize_004.wav"},
] as const;

export type SoundCue = {soundId: (typeof SOUND_EFFECTS)[number]["id"]; atMs: number; volume: number};

/** Return the path shared by Remotion staticFile and the workbench media mount. */
export const soundPath = (file: typeof SOUND_EFFECTS[number]["file"]) => `sfx/kenney/${file}`;
