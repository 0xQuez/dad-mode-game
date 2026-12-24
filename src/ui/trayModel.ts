import { FOOTPRINTS } from "../engine/grid/footprints.ts";
import type { ArchetypeId, DishItem, RackId } from "../engine/grid/types.ts";

export interface DishGroupMeta {
  readonly order: number;
  readonly displayName: string;
  readonly tag?: { readonly text: string; readonly bg: string; readonly color: string };
  readonly hint: string;
}

export const V6_DISH_META: Partial<Record<ArchetypeId, DishGroupMeta>> = {
  smallPlate: {
    order: 0,
    displayName: "Small plate",
    tag: { text: "★ Matching set", bg: "#f5b32e", color: "#4d2f04" },
    hint: "4 units · top rack · upright in slots",
  },
  saucepan: {
    order: 1,
    displayName: "Saucepan",
    tag: { text: "↓ Bottom only", bg: "#f5b32e", color: "#4d2f04" },
    hint: "24 units · upside down · bowl can nest inside",
  },
  bowl: {
    order: 2,
    displayName: "Bowl",
    tag: { text: "Nest", bg: "#d9c4ff", color: "#43227a" },
    hint: "5 units · nests in the saucepan",
  },
  utensil: {
    order: 3,
    displayName: "Spatula",
    hint: "3 units · fits a narrow gap · Tight Fit +40",
  },
};

export interface DishGroup {
  readonly key: string;
  readonly label: string;
  readonly archetype: DishItem["archetype"];
  readonly variantId?: string;
  readonly tag?: { readonly text: string; readonly bg: string; readonly color: string };
  readonly hint: string;
  readonly order: number;
  readonly count: number;
  readonly dirtyItems: DishItem[];
  readonly allowedRacks: readonly RackId[];
  readonly rackTag: "Bottom only" | "Top only" | null;
  readonly wrongRack: boolean;
}

function allowedRacksForArchetype(archetype: ArchetypeId): RackId[] {
  const defs = FOOTPRINTS[archetype] ?? [];
  const set = new Set<RackId>();
  for (const def of defs) {
    for (const r of def.allowedRacks) set.add(r);
  }
  return Array.from(set);
}

/**
 * Group remaining unplaced dirty dishes by archetype + variant, ordered consistently,
 * with counts and rack-restriction flags relative to the active rack.
 */
export function groupDirtyDishes(
  unplacedItems: readonly DishItem[],
  activeRack?: RackId,
): DishGroup[] {
  const map = new Map<string, { items: DishItem[]; sample: DishItem }>();
  for (const item of unplacedItems) {
    const key = `${item.archetype}::${item.variantId ?? ""}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(key, { items: [item], sample: item });
    }
  }

  const groups: DishGroup[] = [];
  for (const [key, { items, sample }] of map.entries()) {
    const meta = V6_DISH_META[sample.archetype];
    const allowedRacks = allowedRacksForArchetype(sample.archetype);
    const rackTag: "Bottom only" | "Top only" | null =
      allowedRacks.length === 1
        ? allowedRacks[0] === "bottom"
          ? "Bottom only"
          : "Top only"
        : null;
    const wrongRack = Boolean(activeRack && allowedRacks.length > 0 && !allowedRacks.includes(activeRack));

    groups.push({
      key,
      label: meta?.displayName ?? sample.label.replace(/\s+#?\d+$/, ""),
      archetype: sample.archetype,
      variantId: sample.variantId,
      tag: meta?.tag,
      hint: meta?.hint ?? "Drag onto rack or tap",
      order: meta?.order ?? 99,
      count: items.length,
      dirtyItems: items,
      allowedRacks,
      rackTag,
      wrongRack,
    });
  }

  return groups.sort((a, b) => a.order - b.order);
}
