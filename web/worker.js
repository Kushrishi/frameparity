// Runs the two versions on one frame: compares the results, then times them.
const VALUES = 224 * 224 * 3;
const ROUNDS = 15;
const BATCH_MS = 20; // some browsers' clocks only tick once a millisecond
const STD = [0.229, 0.224, 0.225];

const ready = fetch("prep.wasm")
  .then((response) => {
    if (!response.ok) throw new Error("prep.wasm did not load");
    return response.arrayBuffer();
  })
  .then((bytes) => WebAssembly.instantiate(bytes))
  .then(({ instance }) => instance.exports);
ready.catch(() => {}); // reported when a run asks for it

const median = (list) => [...list].sort((a, b) => a - b)[(list.length - 1) / 2];

function compare(a, b) {
  // Bits, not values: 0 and -0 would count as different.
  const p = new Uint32Array(a.buffer), q = new Uint32Array(b.buffer);
  let changed = 0, largest = 0;
  for (let i = 0; i < VALUES; i++) {
    if (p[i] === q[i]) continue;
    changed++;
    const steps = Math.abs(a[i] - b[i]) * STD[Math.floor(i / (224 * 224))] * 255;
    if (steps > largest) largest = steps;
  }
  return { changed, largest: Math.round(largest) };
}

function time(code, versions) {
  const batch = (version, repeats) => {
    const start = performance.now();
    code.prepare(version, repeats);
    return performance.now() - start;
  };
  // Doubling also warms each version up before anything is kept.
  const repeats = versions.map((version) => {
    let n = 4;
    while (batch(version, n) < BATCH_MS && n < 4096) n *= 2;
    return n;
  });
  const times = [[], []];
  for (let round = 0; round < ROUNDS; round++) {
    for (const i of round % 2 ? [1, 0] : [0, 1]) times[i].push(batch(versions[i], repeats[i]) / repeats[i]);
  }
  return times.map(median);
}

onmessage = async ({ data: { id, rgb, width, height, version } }) => {
  try {
    const code = await ready;
    const at = code.load(width, height);
    if (!at) throw new RangeError("size");
    new Uint8Array(code.memory.buffer, at, rgb.length).set(rgb);
    const run = (v) => {
      const out = code.prepare(v, 1);
      return new Float32Array(code.memory.buffer, out, VALUES).slice();
    };
    const before = run(0), after = run(version);
    const result = { id, version, before, after, ...compare(before, after), times: time(code, [0, version]) };
    postMessage(result, [before.buffer, after.buffer]);
  } catch (error) {
    postMessage({ id, error: error instanceof RangeError ? "size" : "load" });
  }
};
