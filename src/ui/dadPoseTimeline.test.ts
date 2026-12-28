import { describe, expect, it } from "vitest";
import { DAD_POSE_TIMELINE, poseAt } from "./dadPoseTimeline.ts";

describe("dad pose timeline", () => {
  it("starts on hold, then sips", () => {
    expect(poseAt(DAD_POSE_TIMELINE, 0, true)).toBe("hold");
    expect(poseAt(DAD_POSE_TIMELINE, 799, true)).toBe("hold");
    expect(poseAt(DAD_POSE_TIMELINE, 800, true)).toBe("sip");
    expect(poseAt(DAD_POSE_TIMELINE, 2599, true)).toBe("sip");
  });

  it("pulls the phone out, scrolls, then puts it back", () => {
    expect(poseAt(DAD_POSE_TIMELINE, 2600, true)).toBe("hold");
    expect(poseAt(DAD_POSE_TIMELINE, 3200, true)).toBe("phoneOut");
    expect(poseAt(DAD_POSE_TIMELINE, 3900, true)).toBe("scroll");
    expect(poseAt(DAD_POSE_TIMELINE, 8900, true)).toBe("phoneOut");
    expect(poseAt(DAD_POSE_TIMELINE, 9600, true)).toBe("hold");
  });

  it("flickers to scroll-b only when that frame exists", () => {
    expect(poseAt(DAD_POSE_TIMELINE, 3900 + 900, false)).toBe("scroll");
    expect(poseAt(DAD_POSE_TIMELINE, 3900 + 900, true)).toBe("scrollB");
  });
});
