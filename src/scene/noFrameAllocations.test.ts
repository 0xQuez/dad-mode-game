import { describe, expect, it } from "vitest";

// Every scene/UI source file, loaded as text by Vite (no Node fs typings needed).
const sources = import.meta.glob(["./**/*.tsx", "../ui/**/*.tsx"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

/** Returns the body of each useFrame(...) callback in a source file, using brace matching. */
export function useFrameBodies(source: string): string[] {
  const bodies: string[] = [];
  const re = /\buseFrame\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    const open = source.indexOf("{", m.index);
    if (open < 0) continue;
    let depth = 0;
    let i = open;
    for (; i < source.length; i++) {
      const ch = source[i];
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    bodies.push(source.slice(open, i + 1));
  }
  return bodies;
}

const ALLOC = /\bnew\s+(?:THREE\.)?(?:Vector[234]|Quaternion|Euler|Matrix[34]|Color)\s*\(|\.clone\s*\(\s*\)/g;

describe("perf: no per-frame allocations in useFrame", () => {
  it("finds the useFrame callbacks it is meant to guard", () => {
    const total = Object.values(sources).reduce((n, s) => n + useFrameBodies(s).length, 0);
    expect(total).toBeGreaterThan(0);
  });

  it("does not construct Vector3 or other three.js objects inside useFrame callbacks", () => {
    const offenders: string[] = [];
    for (const [file, source] of Object.entries(sources)) {
      for (const body of useFrameBodies(source)) {
        for (const hit of body.match(ALLOC) ?? []) offenders.push(file + ": " + hit.trim());
      }
    }
    expect(offenders).toEqual([]);
  });
});
