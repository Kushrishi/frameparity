const $ = (id) => document.getElementById(id);
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
const SIDE = 224, VALUES = SIDE * SIDE * 3;
const MAX_PIXELS = 1000000; // the replay tool's own limit
const FULL_ORANGE = 32; // brightness steps, of 255
const NAMES = { 1: "New code", 2: "Shortcut" };

const worker = new Worker("worker.js");
let own = null, busy = false, job = 0;
const chosen = (name) => document.querySelector(`input[name=${name}]:checked`);

function say(text, error = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
}
function setBusy(on) {
  busy = on;
  for (const id of ["run", "other"]) $(id).setAttribute("aria-disabled", String(on));
}
function clearResult() {
  job++; // an answer still on its way is for the old choice
  setBusy(false);
  $("result").hidden = true;
  say("");
}

async function pixels(image) {
  await image.decode();
  const full = image.naturalWidth * image.naturalHeight;
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / full));
  const width = Math.max(1, Math.floor(image.naturalWidth * scale));
  const height = Math.max(1, Math.floor(image.naturalHeight * scale));
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.fillStyle = "#fff"; // behind any see-through parts
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  const rgba = context.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4) {
    rgb[j++] = rgba[i];
    rgb[j++] = rgba[i + 1];
    rgb[j++] = rgba[i + 2];
  }
  return { rgb, width, height };
}

// The 0 to 255 brightness a prepared number stands for.
const level = (tensor, i, c) => (tensor[c * SIDE * SIDE + i] * STD[c] + MEAN[c]) * 255;

const dark = matchMedia("(prefers-color-scheme: dark)");
let shown = null;
function drawChanges({ before, after }) {
  const [base, range] = dark.matches ? [36, 50] : [200, 45];
  draw($("diff"), (i) => {
    const old = [0, 1, 2].map((c) => level(before, i, c));
    const grey = base + ((old[0] + old[1] + old[2]) / 3 / 255) * range;
    const change = Math.max(...old.map((v, c) => Math.abs(v - level(after, i, c))));
    const mix = Math.min(1, change / FULL_ORANGE);
    return [240, 100, 30].map((v) => grey + (v - grey) * mix);
  });
}
dark.addEventListener("change", () => shown && drawChanges(shown));

function draw(canvas, colour) {
  const context = canvas.getContext("2d");
  const picture = context.createImageData(SIDE, SIDE);
  for (let i = 0; i < SIDE * SIDE; i++) {
    const [r, g, b] = colour(i);
    picture.data.set([Math.round(r), Math.round(g), Math.round(b), 255], i * 4);
  }
  context.putImageData(picture, 0, 0);
}

const ms = (value) => `${value < 10 ? value.toFixed(2) : value.toFixed(1)} ms`;

function speedLine(name, before, after) {
  const percent = Math.round((1 - after / before) * 100);
  if (Math.abs(percent) < 5) return `${name}: about the same time.`;
  return `${name}: ${Math.abs(percent)}% ${percent > 0 ? "less" : "more"} time.`;
}

function show({ version, before, after, changed, largest, times }) {
  const name = NAMES[version], same = changed === 0;
  $("verdict").textContent = same ? "Identical" : "Different";
  $("verdict").classList.toggle("same", same);
  $("reason").textContent = same
    ? `All ${VALUES.toLocaleString("en")} numbers match, bit for bit.`
    : `${changed.toLocaleString("en")} of ${VALUES.toLocaleString("en")} numbers changed, by up to ${largest} of 255 brightness steps. A model would be given a different picture.`;

  draw($("old"), (i) => [0, 1, 2].map((c) => level(before, i, c)));
  draw($("new"), (i) => [0, 1, 2].map((c) => level(after, i, c)));
  $("new").setAttribute("aria-label", `Picture prepared by the ${name.toLowerCase()}`);
  $("new-name").textContent = name;
  shown = { before, after };
  drawChanges(shown);
  $("diff-name").textContent = same ? "What changed: nothing" : "What changed: stronger orange, bigger change";
  $("diff").setAttribute("aria-label", same ? "Map of changes: empty" : "Map of changes, in orange");

  $("speed").textContent = speedLine(name, times[0], times[1]);
  $("new-label").textContent = name;
  $("old-time").textContent = ms(times[0]);
  $("new-time").textContent = ms(times[1]);
  const longest = Math.max(...times);
  $("old-bar").style.setProperty("--w", "0%");
  $("new-bar").style.setProperty("--w", "0%");
  $("other").textContent = version === 1 ? "Now try the shortcut" : "Now try the new code";
  $("result").hidden = false;
  $("old-bar").getBoundingClientRect(); // so the bars grow from nothing
  $("old-bar").style.setProperty("--w", `${times[0] / longest * 100}%`);
  $("new-bar").style.setProperty("--w", `${times[1] / longest * 100}%`);
  $("verdict").focus({ preventScroll: true });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  $("result").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

async function run() {
  if (busy) return;
  const frame = chosen("frame").value;
  if (frame === "own" && !own) return $("file").click();
  const id = ++job;
  setBusy(true);
  say("Running both versions…");
  try {
    const image = frame === "own" ? own : document.querySelector(`input[value=${frame}] ~ img`);
    const picture = await pixels(image);
    if (id !== job) return;
    worker.postMessage({ id, ...picture, version: Number(chosen("version").value) }, [picture.rgb.buffer]);
  } catch {
    if (id !== job) return;
    setBusy(false);
    say("That picture could not be opened. Try a JPEG or PNG.", true);
  }
}

worker.onmessage = ({ data }) => {
  if (data.id !== job) return;
  setBusy(false);
  if (data.error) {
    $("result").hidden = true;
    say(data.error === "size" ? "That picture is too long and thin for the replay tool. Try another." : "The code did not load. Check your connection and reload the page.", true);
    return;
  }
  say("");
  show(data);
};
worker.onerror = () => {
  setBusy(false);
  say("This browser could not start the code.", true);
};

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  run();
});
$("form").addEventListener("change", (event) => {
  if (event.target.type === "radio") clearResult();
});
// A tap on the tile asks for a picture. Arrow keys only select it; Run then asks.
document.querySelector(".own").addEventListener("click", (event) => {
  if (event.target.type !== "radio") $("file").click();
});
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  clearResult();
  document.querySelector("input[value=own]").checked = true;
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    if (own) URL.revokeObjectURL(own.src);
    own = image;
    $("own-preview").textContent = "";
    $("own-preview").style.backgroundImage = `url("${image.src}")`;
    $("own-name").textContent = "Yours";
  } catch {
    URL.revokeObjectURL(image.src);
    say("That picture could not be opened. Try a JPEG or PNG.", true);
  }
});
$("other").addEventListener("click", () => {
  if (busy) return;
  document.querySelector(`input[name=version][value="${chosen("version").value === "1" ? 2 : 1}"]`).checked = true;
  run();
});
