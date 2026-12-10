import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { e2eOrigin, seedStudioSession, setThemeChecked } from "./studio-session";

const tinyImage = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#e9a23b"/></svg>';

test("overlay reserves Twitch GIF height until its mocked image loads", async ({ page }) => {
  const imageUrl = "https://media4.giphy.com/media/mock/giphy.gif?cid=a,b&ep=v1_gifs&rid=x.gif";
  let releaseImage!: () => void;
  let imageRequested!: () => void;
  const imageGate = new Promise<void>((resolve) => { releaseImage = resolve; });
  const requested = new Promise<void>((resolve) => { imageRequested = resolve; });

  await page.setViewportSize({ width: 800, height: 500 });
  await page.route("https://media4.giphy.com/**", async (route) => {
    imageRequested();
    await imageGate;
    await route.fulfill({ contentType: "image/svg+xml", body: tinyImage });
  });
  await page.routeWebSocket("wss://irc-ws.chat.twitch.tv/**", (socket) => {
    socket.onMessage((message) => {
      if (String(message).startsWith("JOIN #gifs")) {
        socket.send(`@id=gif;display-name=Viewer;gifs=0-2|mock|${imageUrl} :viewer!viewer@host PRIVMSG #gifs :GIF stays here`);
      }
    });
  });
  await page.goto("/overlay#channel=gifs&client=browser");

  const row = page.locator(".chat-line");
  const image = page.locator("img.chat-gif");
  await expect(row).toHaveCount(1);
  await requested;
  const before = await row.evaluate((line) => {
    const slot = line.querySelector<HTMLElement>(".chat-gif-slot")!;
    const imageElement = line.querySelector<HTMLImageElement>("img.chat-gif")!;
    const name = line.querySelector<HTMLElement>(".chat-name")!;
    const lineStyle = getComputedStyle(line);
    const lineRect = line.getBoundingClientRect();
    return {
      row: line.getBoundingClientRect().toJSON(),
      slot: slot.getBoundingClientRect().toJSON(),
      gifLeft: imageElement.getBoundingClientRect().left,
      contentLeft: lineRect.left + Number.parseFloat(lineStyle.borderLeftWidth) + Number.parseFloat(lineStyle.paddingLeft),
      nameBottom: name.getBoundingClientRect().bottom,
      complete: imageElement.complete,
      naturalWidth: imageElement.naturalWidth,
      src: imageElement.getAttribute("src"),
      alt: imageElement.alt,
      hasGifClass: line.classList.contains("chat-has-gif"),
    };
  });
  expect(before.slot.height).toBeGreaterThan(100);
  expect(before.hasGifClass).toBe(true);
  expect(before.gifLeft).toBeCloseTo(before.contentLeft, 1);
  expect(before.slot.top).toBeGreaterThan(before.nameBottom);
  expect(before.complete).toBe(false);
  expect(before.naturalWidth).toBe(0);
  expect(before.src).toBe(imageUrl);
  expect(before.alt).toBe("GIF");

  releaseImage();
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBe(2);
  const after = await row.evaluate((line) => ({
    row: line.getBoundingClientRect().toJSON(),
    slot: line.querySelector<HTMLElement>(".chat-gif-slot")!.getBoundingClientRect().toJSON(),
  }));
  expect(after.row.height).toBe(before.row.height);
  expect(after.row.top).toBe(before.row.top);
  expect(after.slot.height).toBe(before.slot.height);
  expect(after.slot.top).toBe(before.slot.top);
});

test("Studio GIF controls show a local sample in the Emotes & Effects preview", async ({ page }) => {
  await page.route("**/*", (route) => {
    try {
      if (new URL(route.request().url()).origin !== e2eOrigin) return route.abort();
    } catch {
      return route.abort();
    }
    return route.continue();
  });
  await page.setViewportSize({ width: 1_680, height: 1_100 });
  await seedStudioSession(page);
  await page.goto("/studio");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await page.getByRole("tab", { name: "Emotes & Effects", exact: true }).click();

  const settings = page.locator('.settings-group[data-group="Emotes & Effects"]');
  await expect(settings.locator('[data-theme-field="showGifs"]')).toBeVisible();
  await expect(settings.locator('[data-theme-field="gifHeight"]')).toBeVisible();
  const preview = page.frameLocator("#studio-preview").locator("#chat");
  const sampleGif = preview.locator('img.chat-gif[alt="[Happy dance GIF by sample]"]');
  await expect(sampleGif).toBeVisible();

  const screenshots = process.env.CHATWERK_SHOTS_DIR ?? path.join(".tmp", "shots72");
  mkdirSync(screenshots, { recursive: true });
  await page.screenshot({ path: path.join(screenshots, "gifs-fixed.png") });
  await setThemeChecked(page, "showGifs", false);
  await expect(sampleGif).toHaveCount(0);
  await expect(preview.locator(".chat-line").filter({ hasText: "[Happy dance GIF by sample]" })).toBeVisible();
  await page.screenshot({ path: path.join(screenshots, "emotes-effects-gifs-off.png") });
});
