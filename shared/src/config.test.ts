import { expect, test } from "vitest";
import { HEARTBREAK_LINE, LINK_LINE } from "./index.js";

test("the link line is 40 and the heartbreak line is 70", () => {
  expect(LINK_LINE).toBe(40);
  expect(HEARTBREAK_LINE).toBe(70);
});
