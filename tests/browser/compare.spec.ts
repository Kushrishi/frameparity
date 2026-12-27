import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const verdict = (page: Page) => page.locator("#verdict");
const run = (page: Page) => page.getByRole("button", { name: "Run both" }).click();

// Whether any pixel of the change map is orange rather than grey.
const orange = (page: Page) =>
  page.locator("#diff").evaluate((canvas) => {
    const { data } = (canvas as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 224, 224);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] - data[i + 2] > 20) count++;
    return count;
  });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
});

for (const frame of ["Day", "Night"]) {
  test(`${frame}: old and new match, and the shortcut is caught`, async ({ page }) => {
    await page.getByText(frame, { exact: true }).click();
    await run(page);
    await expect(verdict(page)).toHaveText("Identical", { timeout: 30_000 });
    await expect(page.locator("#reason")).toHaveText("All 150,528 numbers match, bit for bit.");
    expect(await orange(page)).toBe(0);
    await expect(page.locator("#old-time")).toHaveText(/^\d+\.\d+ ms$/);

    await page.getByRole("button", { name: "Now try the shortcut" }).click();
    await expect(verdict(page)).toHaveText("Different", { timeout: 30_000 });
    await expect(page.locator("#reason")).toHaveText(/^[\d,]+ of 150,528 numbers changed, by up to \d+ of 255/);
    expect(await orange(page)).toBeGreaterThan(100);
  });
}

test("a person's own picture runs, and stays in the browser", async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.url());
  });
  // Larger than the tool's one-megapixel limit, so it is shrunk first.
  const png = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1200, height: 1600 });
    const context = canvas.getContext("2d")!;
    for (let i = 0; i < 400; i++) {
      context.fillStyle = `hsl(${i * 37} 70% 50%)`;
      context.fillRect((i * 97) % 1200, (i * 61) % 1600, 90, 40);
    }
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const chooser = page.waitForEvent("filechooser");
  await page.getByText("Your own", { exact: true }).click();
  await (await chooser).setFiles({ name: "mine.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByText("Yours", { exact: true })).toBeVisible();
  await run(page);
  await expect(verdict(page)).toHaveText("Identical", { timeout: 30_000 });
  expect(sent).toEqual([]);
});

test("explains a file it cannot open", async ({ page }) => {
  await page.locator("#file").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("no") });
  await expect(page.getByRole("status")).toHaveText("That picture could not be opened. Try a JPEG or PNG.");
});

test("explains a picture the replay tool refuses", async ({ page }) => {
  const png = await page.evaluate(() =>
    Object.assign(document.createElement("canvas"), { width: 6000, height: 20 }).toDataURL("image/png").split(",")[1]
  );
  await page.locator("#file").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByText("Yours", { exact: true })).toBeVisible();
  await run(page);
  await expect(page.getByRole("status")).toContainText("too long and thin");
});

test("says so when the code does not load", async ({ page }) => {
  await page.route("**/prep.wasm", (route) => route.abort());
  await page.reload();
  await run(page);
  await expect(page.getByRole("status")).toContainText("The code did not load");
});

test("changing a choice clears the old result", async ({ page }) => {
  await run(page);
  await expect(verdict(page)).toHaveText("Identical", { timeout: 30_000 });
  await page.getByText("Night", { exact: true }).click();
  await expect(verdict(page)).toBeHidden();
});

test("works from the keyboard", async ({ page }) => {
  await page.getByRole("radio", { name: "Day" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Night" })).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(verdict(page)).toHaveText("Identical", { timeout: 30_000 });
  await expect(verdict(page)).toBeFocused();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`has no WCAG 2.1 A/AA violations and fits the screen, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const press of ["Run both", "Now try the shortcut"]) {
      expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
      await page.getByRole("button", { name: press }).click();
      await expect(page.getByRole("button", { name: press === "Run both" ? "Now try the shortcut" : "Now try the new code" })).toBeVisible({ timeout: 30_000 });
    }
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra).toBeLessThanOrEqual(0);
  });
}
