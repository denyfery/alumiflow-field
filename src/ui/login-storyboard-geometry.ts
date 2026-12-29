export type SceneRect = { x: number; y: number; width: number; height: number };
export function storyboardBeat(ms: number, start: number, duration: number) {
  'worklet';
  const p = Math.max(0, Math.min(1, (ms - start) / duration));
  return p * p * (3 - 2 * p);
}
export function storyboardGeometry(root: SceneRect, priority: SceneRect, slot: SceneRect) {
  const size = Math.min(150, Math.max(120, root.width * 0.35));
  return {
    size,
    start: { x: size / 2, y: Math.min(root.height - size / 2, priority.y - root.y + priority.height * 0.8) },
    delivery: { x: Math.min(root.width - size / 2, priority.x - root.x + priority.width * 0.8), y: priority.y - root.y + Math.min(68, priority.height * 0.22) },
    slot: { x: slot.x - root.x + slot.width / 2, y: slot.y - root.y + slot.height / 2 },
    slotSize: 120,
  };
}
export type StoryboardGeometry = ReturnType<typeof storyboardGeometry>;
export function mascotAt(ms: number, g: StoryboardGeometry) {
  'worklet';
  if (ms <= 820) {
    const p = storyboardBeat(ms, 250, 430), q = 1 - p;
    const control = { x: g.start.x + (g.delivery.x - g.start.x) * 0.2, y: g.delivery.y + (g.start.y - g.delivery.y) * 0.1 };
    return { x: q*q*g.start.x+2*q*p*control.x+p*p*g.delivery.x, y: q*q*g.start.y+2*q*p*control.y+p*p*g.delivery.y, size: g.size };
  }
  const p = storyboardBeat(ms, 820, 280);
  return { x: g.delivery.x+(g.slot.x-g.delivery.x)*p, y: g.delivery.y+(g.slot.y-g.delivery.y)*p, size: g.size+(g.slotSize-g.size)*p };
}

/** Native Image needs explicit dimensions; absoluteFill alone retains PNG intrinsic size. */
export function mascotImageBox(size:number) {
  return {position:'absolute' as const,left:0,top:0,width:size,height:size};
}
export function loginGhostFrame(root:SceneRect,top:number,bottom:number):SceneRect {
  return {...root,y:root.y+top,height:Math.max(0,root.height-top-bottom)};
}
