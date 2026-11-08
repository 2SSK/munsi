/**
 * Guards the per-weight font families.
 *
 * Android cannot resolve `fontWeight` to another face of a custom font: asked
 * for 600 on a family that only has the Regular file, it fakes a bold. So UI
 * text picks a weight by family (`font-sans-semibold` → Inter_600SemiBold) and
 * the bare Tailwind weight utilities must not come back on sans text. The
 * Tailwind config cannot import TypeScript, so the family names are written
 * twice; this keeps them equal.
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

import { FONT_FAMILY } from "../fonts";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const tailwind = require(join(process.cwd(), "tailwind.config.js")) as {
  theme: { extend: { fontFamily: Record<string, string[]> } };
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe("font families", () => {
  it("tailwind fontFamily matches FONT_FAMILY face for face", () => {
    const fromTailwind = Object.fromEntries(
      Object.entries(tailwind.theme.extend.fontFamily).map(([key, stack]) => [key, stack[0]]),
    );

    expect(fromTailwind).toEqual(FONT_FAMILY);
  });

  it("each family is a single face (no CSS fallback stack on native)", () => {
    for (const stack of Object.values(tailwind.theme.extend.fontFamily)) {
      expect(stack).toHaveLength(1);
    }
  });

  it("no sans text uses a bare weight utility", () => {
    const root = join(process.cwd(), "src");
    // A weight utility in a class string that does not also carry font-mono.
    const bareWeight = /(?:^|[\s"'`:])font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)(?=$|[\s"'`])/;

    const offenders = sourceFiles(root).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((line, i) => ({ line, at: `${relative(root, file)}:${i + 1}` }))
        .filter(({ line }) => bareWeight.test(line) && !/font-mono/.test(line))
        .map(({ at }) => at),
    );

    expect(offenders).toEqual([]);
  });

  it("no source sets fontWeight on a style object", () => {
    // fontWeight with a single-face family is the fake-bold case above.
    const root = join(process.cwd(), "src");
    const offenders = sourceFiles(root)
      .filter((file) => /fontWeight\s*:/.test(readFileSync(file, "utf8")))
      .map((file) => relative(root, file));

    expect(offenders).toEqual([]);
  });
});
