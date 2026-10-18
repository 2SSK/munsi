/**
 * Guards the ContentColumn tokens against drifting apart.
 *
 * The cap is published twice on purpose: as a class string for components that
 * take `className` (ScrollView, View) and as a style object for ones where
 * `className` is unproven (SectionList). Those two forms are the only place the
 * 680pt cap is written down, so a silent edit to one of them would desync the
 * layout rather than fail anything at runtime.
 *
 * Rendering is deliberately not exercised: this repo's Jest setup mocks
 * NativeWind out (see `jest.config.js` / `jest.setup.js`), so a rendered tree
 * would not exercise real class resolution. The tokens are the testable part.
 */
import {
  CONTENT_COLUMN_CLASS,
  CONTENT_MAX_WIDTH,
  contentColumnStyle,
} from "../ContentColumn";

describe("ContentColumn", () => {
  describe("CONTENT_MAX_WIDTH", () => {
    it("stays below the narrowest common tablet portrait width", () => {
      // 768pt is the iPad mini portrait width; a cap at or above it would run
      // the column edge to edge on that device and defeat the point.
      expect(CONTENT_MAX_WIDTH).toBeLessThan(768);
    });
  });

  describe("CONTENT_COLUMN_CLASS", () => {
    it("derives its cap from CONTENT_MAX_WIDTH", () => {
      expect(CONTENT_COLUMN_CLASS).toContain(`max-w-[${CONTENT_MAX_WIDTH}px]`);
    });

    it("keeps phones full-bleed and centres the capped column", () => {
      expect(CONTENT_COLUMN_CLASS.split(" ")).toEqual(
        expect.arrayContaining(["w-full", "self-center"])
      );
    });
  });

  describe("contentColumnStyle", () => {
    it("mirrors the same cap as the class string", () => {
      expect(contentColumnStyle.maxWidth).toBe(CONTENT_MAX_WIDTH);
    });

    it("preserves the default full-bleed stretch below the cap", () => {
      expect(contentColumnStyle.width).toBe("100%");
      expect(contentColumnStyle.alignSelf).toBe("center");
    });
  });
});
