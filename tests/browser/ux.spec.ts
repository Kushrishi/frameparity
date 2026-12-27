import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("has no WCAG 2.1 A/AA violations before and after a run", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./planner/");
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  let results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations).toEqual([]);

  for (const summary of await page.locator("summary").all()) await summary.click();
  await page.getByRole("button", { name: "Plan Path", exact: true }).click();
  results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations).toEqual([]);
});

test("says it is a separate demo and links to the comparison", async ({ page }) => {
  await page.goto("./planner/");
  await expect(page.getByText("A teaching demo, separate from FrameParity's results.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Compare old and new camera code" })).toHaveAttribute(
    "href",
    "https://kushrishi.github.io/frameparity/"
  );
});

test("old route planner links forward from the front page", async ({ page }) => {
  await page.goto("./#scenario=Maze+Navigation+Demo&planner=A*");
  await expect(page).toHaveURL(/\/frameparity\/planner\/#scenario=Maze/);
  await expect(page.getByRole("heading", { name: "Maze Navigation Demo" })).toBeVisible();
});

test("the grid changes only while the editor is open", async ({ page }) => {
  await page.goto("./planner/");
  const cell = page.locator(".grid-cell").nth(5);
  await expect(cell).toHaveAttribute("aria-disabled", "true");
  await cell.click({ force: true });
  await expect(cell).not.toHaveClass(/obstacle/);
  await page.getByText("Draw your own map", { exact: true }).click();
  await cell.click();
  await expect(cell).toHaveClass(/obstacle/);
});

test("does not overflow horizontally and keeps Run reachable", async ({ page }) => {
  await page.goto("./planner/");
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.inner);
  await expect(page.getByRole("button", { name: "Run Simulation", exact: true })).toBeInViewport();
  // Cells are only tap targets in the editor, where they get full size.
  await page.getByText("Draw your own map", { exact: true }).click();
  const cell = await page.locator(".grid-cell").first().boundingBox();
  expect(cell?.width ?? 0).toBeGreaterThanOrEqual(24);
});

test("import errors are shown inline and name the bad field", async ({ page }) => {
  await page.goto("./planner/");
  let dialogShown = false;
  page.on("dialog", (dialog) => {
    dialogShown = true;
    void dialog.dismiss();
  });
  await page.getByText("Draw your own map", { exact: true }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import Scenario" }).click(),
  ]);
  await chooser.setFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ name: "x", rows: 4, cols: 4, start: { row: 0, col: 0 }, goal: { row: 9, col: 0 }, obstacles: [] })
    ),
  });
  await expect(page.getByRole("alert")).toContainText('"goal"');
  expect(dialogShown).toBe(false);
});

test("editor tools are a segmented control with one pressed tool", async ({ page }) => {
  await page.goto("./planner/");
  await page.getByText("Draw your own map", { exact: true }).click();
  const tools = page.getByRole("group", { name: "Editor tool" });
  await expect(tools.locator('[aria-pressed="true"]')).toHaveCount(1);
  await tools.getByRole("button", { name: "Goal" }).click();
  await expect(tools.getByRole("button", { name: "Goal" })).toHaveAttribute("aria-pressed", "true");
  await expect(tools.getByRole("button", { name: "Obstacle" })).toHaveAttribute("aria-pressed", "false");
});

test("pause, step and replay a run", async ({ page }) => {
  const time = new Date("2026-12-03T12:00:00Z");
  await page.clock.install({ time });
  await page.goto("./planner/");
  await page.clock.pauseAt(new Date(time.getTime() + 60_000));

  const status = page.getByRole("status");
  const step = page.locator(".telemetry-pill").filter({ hasText: "Step" }).locator("strong");
  await page.getByRole("button", { name: "Run Simulation", exact: true }).click();
  await page.clock.runFor(800);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(status).toHaveText(/paused/);
  const paused = await step.textContent();

  await page.getByRole("button", { name: "Step back" }).click();
  const back = await step.textContent();
  expect(parseInt(back ?? "0")).toBe(parseInt(paused ?? "0") - 1);
  await page.getByRole("button", { name: "Step forward" }).click();
  await page.getByRole("button", { name: "Step forward" }).click();
  expect(parseInt((await step.textContent()) ?? "0")).toBe(parseInt(paused ?? "0") + 1);

  await page.getByRole("button", { name: "Resume" }).click();
  await page.clock.runFor(20_000);
  await expect(status).toHaveText(/complete/);
  const slider = page.getByRole("slider", { name: "Replay step" });
  await slider.fill("3");
  await expect(step).toHaveText(/^3 \//);
});

test("the URL hash restores the scenario and planner", async ({ page }) => {
  await page.goto("./planner/");
  await page.getByText("Change the map or planner").click();
  await page.getByRole("combobox", { name: "Path planner" }).selectOption("A*");
  await page.getByRole("combobox", { name: "Scenario" }).selectOption("Maze Navigation Demo");
  const url = page.url();
  expect(url).toContain("planner=A*");

  await page.goto("about:blank");
  await page.goto(url);
  await page.getByText("Change the map or planner").click();
  await expect(page.getByRole("combobox", { name: "Path planner" })).toHaveValue("A*");
  await expect(page.getByRole("combobox", { name: "Scenario" })).toHaveValue("Maze Navigation Demo");

  // An edited grid is embedded in the hash.
  await page.getByText("Draw your own map", { exact: true }).click();
  await page.locator(".grid-cell").nth(5).click();
  expect(page.url()).toContain("grid=");
  const edited = page.url();
  await page.goto("about:blank");
  await page.goto(edited);
  await expect(page.locator(".grid-cell").nth(5)).toHaveClass(/obstacle/);
});
