export type DadPoseId = "sip" | "hold" | "phoneOut" | "scroll" | "scrollB";

export interface DadPoseBeat {
  readonly pose: DadPoseId;
  readonly holdMs: number;
  /** If set, alternate with this pose while the beat holds. */
  readonly flickerPose?: DadPoseId;
  /** Flicker windows in ms, cycled for the length of the beat. Each value is 800–1500. */
  readonly flickerMs?: readonly number[];
}

/**
 * Owner loop: hold → sip → hold → phone out → scroll → phone away → repeat.
 * The closing hold is the opening hold of the next cycle.
 */
export const DAD_POSE_TIMELINE: readonly DadPoseBeat[] = [
  { pose: "hold", holdMs: 800 },
  { pose: "sip", holdMs: 1800 },
  { pose: "hold", holdMs: 600 },
  { pose: "phoneOut", holdMs: 700 },
  { pose: "scroll", holdMs: 5000, flickerPose: "scrollB", flickerMs: [900, 1400, 800, 1200, 1500, 1000] },
  { pose: "phoneOut", holdMs: 700 },
];

export const DAD_POSE_CROSSFADE_MS = 320;

function flickerPoseAt(beat: DadPoseBeat, t: number, hasScrollB: boolean): DadPoseId {
  if (!beat.flickerPose || !beat.flickerMs?.length || !hasScrollB) return beat.pose;
  let cursor = 0;
  let step = 0;
  while (cursor < beat.holdMs) {
    const windowMs = beat.flickerMs[step % beat.flickerMs.length] ?? 1000;
    if (t < cursor + windowMs) return step % 2 === 1 ? beat.flickerPose : beat.pose;
    cursor += windowMs;
    step += 1;
  }
  return beat.pose;
}

export function poseAt(
  timeline: readonly DadPoseBeat[],
  elapsedMs: number,
  hasScrollB: boolean,
): DadPoseId {
  const total = timeline.reduce((sum, beat) => sum + beat.holdMs, 0);
  let t = ((elapsedMs % total) + total) % total;
  for (const beat of timeline) {
    if (t < beat.holdMs) return flickerPoseAt(beat, t, hasScrollB);
    t -= beat.holdMs;
  }
  return timeline[0]?.pose ?? "hold";
}
