import { ORIENTATIONS, type ItemArchetype, type RackId } from "../engine";

export const ARCHETYPE_SHORT_LABEL: Record<ItemArchetype, string> = {
  saucepan: "Saucepan",
  skillet: "Skillet",
  bowl: "Bowl",
  smallPlate: "Small Plate",
  dinnerPlate: "Dinner Plate",
  mug: "Mug",
  tallGlass: "Tall Glass",
  bakingSheet: "Baking Sheet",
  ramekin: "Ramekin",
  silverware: "Silverware",
};

export const ARCHETYPE_ICON: Record<ItemArchetype, string> = {
  saucepan: "🍲",
  skillet: "🍳",
  bowl: "🥣",
  smallPlate: "🍽️",
  dinnerPlate: "⚪",
  mug: "☕",
  tallGlass: "🥛",
  bakingSheet: "▭",
  ramekin: "🧁",
  silverware: "🍴",
};

export function isMetalArchetype(a: ItemArchetype): boolean {
  return a === "saucepan" || a === "skillet" || a === "bakingSheet" || a === "silverware";
}

export function suggestedRack(a: ItemArchetype): RackId {
  if (a === "smallPlate" || a === "dinnerPlate" || a === "mug" || a === "tallGlass" || a === "ramekin") {
    return "top";
  }
  return "bottom";
}

export function shortOrientationLabel(orientation: string): string {
  switch (orientation) {
    case "upsideDown":
      return "Upside-Down";
    case "upsideDownRight":
      return "Upside-Down (Right)";
    case "upsideDownBack":
      return "Upside-Down (Back)";
    case "upsideDownLeft":
      return "Upside-Down (Left)";
    case "mouthUp":
      return "Mouth-Up";
    case "sideLeft":
      return "Wall-Tipped (Left)";
    case "sideRight":
      return "Wall-Tipped (Right)";
    case "sideBack":
      return "Wall-Tipped (Back)";
    case "side":
      return "On Side";
    case "flat":
      return "Flat";
    case "flatTurned":
      return "Flat (90°)";
    case "upright":
      return "Upright";
    case "uprightSide":
      return "Upright (90°)";
    default:
      return orientation;
  }
}

/** Cycle horizontal yaw rotation (90° steps) within the same posture when available. */
export function rotateOrientation(archetype: ItemArchetype, current: string): string {
  const presets = ORIENTATIONS[archetype].map((p) => p.id);
  const yawGroups: string[][] = [
    ["upsideDown", "upsideDownRight", "upsideDownBack", "upsideDownLeft"],
    ["sideLeft", "sideBack", "sideRight"],
    ["upright", "uprightSide"],
    ["flat", "flatTurned"],
  ];
  for (const g of yawGroups) {
    const avail = g.filter((id) => presets.includes(id));
    if (avail.length > 1 && avail.includes(current)) {
      return avail[(avail.indexOf(current) + 1) % avail.length];
    }
  }
  const idx = presets.indexOf(current);
  return presets[(idx + 1) % presets.length];
}

/** Cycle tilt / flip posture (e.g. Upside-Down -> Wall-Tipped -> Mouth-Up). */
export function tiltOrientation(archetype: ItemArchetype, current: string): string {
  const presets = ORIENTATIONS[archetype].map((p) => p.id);
  if (archetype === "saucepan") {
    if (current.startsWith("upsideDown")) return "sideLeft";
    if (current.startsWith("side")) return "mouthUp";
    return "upsideDown";
  }
  if (archetype === "skillet") {
    if (current.startsWith("upsideDown")) return "sideLeft";
    return "upsideDown";
  }
  if (archetype === "smallPlate" || archetype === "dinnerPlate") {
    return current === "flat" ? "upright" : "flat";
  }
  if (archetype === "bakingSheet") {
    return current === "upright" ? "flat" : "upright";
  }
  const idx = presets.indexOf(current);
  return presets[(idx + 1) % presets.length];
}
