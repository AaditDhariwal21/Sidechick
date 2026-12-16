import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const folder = fileURLToPath(new URL(".", import.meta.url));
const sources = readdirSync(folder)
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .map((file) => ({ file, code: readFileSync(folder + file, "utf8") }));

const imports = (code: string) => [...code.matchAll(/from "([^"]+)"/g)].map((match) => match[1]);

describe("the engine stays pure", () => {
  test("has source files to check", () => {
    expect(sources.length).toBeGreaterThan(8);
  });

  test.each(sources)("$file imports only shared and its neighbours", ({ code }) => {
    for (const path of imports(code)) {
      expect(path).toMatch(/^(@sidechick\/shared|\.\/.+)$/);
    }
  });

  test.each(sources)("$file has no clock, timer or unseeded randomness", ({ code }) => {
    expect(code).not.toMatch(
      /Math\.random|Date\.now|new Date\b|performance\.now|setTimeout|setInterval|crypto\./,
    );
  });
});
