import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root));
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const lines = read("native/web/expected.txt").toString().split("\n");
const BYTES = 224 * 224 * 3 * 4;

type Code = {
  memory: WebAssembly.Memory;
  load(width: number, height: number): number;
  prepare(version: number, repeats: number): number;
};
let code: Code;
beforeAll(async () => {
  const { instance } = await WebAssembly.instantiate(read("web/prep.wasm"));
  code = instance.exports as Code;
});

// The same synthetic image native/web/reference.cpp makes.
function load(width: number, height: number) {
  const at = code.load(width, height);
  const pixels = new Uint8Array(code.memory.buffer, at, width * height * 3);
  let state = 1;
  for (let i = 0; i < pixels.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    pixels[i] = state >>> 24;
  }
}
const prepare = (version: number) => {
  const at = code.prepare(version, 1);
  return new Uint8Array(code.memory.buffer, at, BYTES).slice();
};

describe("browser build of the preparation code", () => {
  const sources = lines.filter((line) => /^[0-9a-f]{64} {2}/.test(line));
  it("was built from the source files in this commit (if not, run native/web/build.sh)", () => {
    expect(sources.length).toBe(10);
    for (const line of sources) expect(`${sha256(read(line.slice(66)))}  ${line.slice(66)}`).toBe(line);
  });

  it("keeps the original code byte for byte as it was at b010ca0", () => {
    const file = read("native/web/original_center.cpp");
    const blob = createHash("sha1").update(`blob ${file.length}\0`).update(file).digest("hex");
    expect(blob).toBe("89782e6189d931fd853e8498abea198bc907b562");
  });

  const cases = lines.filter((line) => /^\d+ \d+ [012] /.test(line)).map((line) => line.split(" "));
  it("has desktop hashes for eight sizes and three versions", () => expect(cases.length).toBe(24));
  it.each(cases)("matches the desktop build at %s x %s, version %s", (width, height, version, hash) => {
    load(Number(width), Number(height));
    expect(sha256(prepare(Number(version)))).toBe(hash);
  });

  it("finds old and new identical, and the shortcut different, on a full-size frame", () => {
    load(1164, 660);
    const original = prepare(0);
    expect(sha256(prepare(1))).toBe(sha256(original));
    expect(sha256(prepare(2))).not.toBe(sha256(original));
  });

  it("refuses the sizes the replay tool refuses", () => {
    expect(code.load(0, 10)).toBe(0);
    expect(code.load(1200, 900)).toBe(0);
    expect(code.load(5000, 10)).toBe(0);
  });
});
