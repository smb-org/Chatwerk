import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { BOX_STYLE_IDS } from "../../src/shared/box-styles";
import { DEFAULTS } from "../../src/shared/theme";
import { e2eOrigin, seedStudioSession, setThemeChecked } from "./studio-session";

const tinyImage = '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#e9a23b"/></svg>';

test("sample GIFs stay below the name at their set height for every box style and scope", async ({ page }) => {
  test.setTimeout(90_000);
  await seedStudioSession(page);
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await page.locator("#preview-size-preset").selectOption("custom");
  await page.locator("#preview-custom-width").fill("400");
  await page.locator("#preview-custom-height").fill("2160");
  await page.locator("#preview-custom-apply").click();
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerHeight)).toBe(2160);

  const chat = page.frameLocator("#studio-preview").locator("#chat");
  const previewTheme: typeof DEFAULTS = {
    ...DEFAULTS,
    layout: "stack",
    lineOrder: "name-first",
    panelEnabled: false,
    boxScope: "message",
    boxStyle: "kante",
    boxNamePlate: true,
    boxWidth: "full",
    fontSize: 24,
    gifHeight: 6,
    maxLines: 6,
    maxChatHeight: 2160,
    motion: "none",
    showGifs: true,
  };
  await page.evaluate((theme) => {
    const preview = document.querySelector<HTMLIFrameElement>("#studio-preview");
    preview?.contentWindow?.postMessage({ type: "chatwerk:studio-theme", theme }, "*");
  }, previewTheme);
  await expect(chat).toHaveAttribute("data-box-style", "kante");
  await page.evaluate(() => {
    document.querySelector<HTMLIFrameElement>("#studio-preview")?.contentWindow?.postMessage({
      type: "chatwerk:studio-scenario", scenario: "quiet", includeSharedChat: true,
    }, "*");
  });
  const gifRow = chat.locator(".chat-line.chat-has-gif");
  await expect(gifRow).toHaveCount(1);
  await expect(gifRow.locator("img.chat-gif")).toBeVisible();
  await expect.poll(() => gifRow.locator("img.chat-gif").evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  for (const boxScope of ["message", "chat"] as const) {
    for (const boxStyle of BOX_STYLE_IDS) {
      await page.evaluate(({ theme, boxScope, boxStyle }) => {
        const preview = document.querySelector<HTMLIFrameElement>("#studio-preview");
        preview?.contentWindow?.postMessage({
          type: "chatwerk:studio-theme", theme: { ...theme, boxScope, boxStyle },
        }, "*");
      }, { theme: previewTheme, boxScope, boxStyle });
      await expect.poll(() => chat.evaluate((root) => `${root.dataset.boxScope}/${root.dataset.boxStyle ?? "none"}`))
        .toBe(`${boxScope}/${boxStyle}`);

      await chat.evaluate(() => new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }));
      const geometry = await chat.evaluate((root) => {
        const line = root.querySelector<HTMLElement>(".chat-line.chat-has-gif");
        if (!line) return null;
        const name = line.querySelector<HTMLElement>(".chat-name")!;
        const badges = line.querySelector<HTMLElement>(".chat-badges")!;
        const slot = line.querySelector<HTMLElement>(".chat-gif-slot")!;
        const image = line.querySelector<HTMLImageElement>("img.chat-gif");
        const lineRect = line.getBoundingClientRect();
        const slotRect = slot.getBoundingClientRect();
        const chatRect = root.getBoundingClientRect();
        const chatStyle = getComputedStyle(root);
        return {
          nameBottom: name.getBoundingClientRect().bottom,
          badgeDisplay: getComputedStyle(badges).display,
          naturalWidth: image?.naturalWidth ?? 0,
          slotHeight: slotRect.height,
          slotTop: slotRect.top,
          slotBottom: slotRect.bottom,
          lineBottom: lineRect.bottom,
          slotLeft: slotRect.left,
          lineLeft: lineRect.left,
          lineRight: lineRect.right,
          slotRight: slotRect.right,
          chatContentLeft: chatRect.left + (Number.parseFloat(chatStyle.paddingLeft) || 0),
          chatContentRight: chatRect.right - (Number.parseFloat(chatStyle.paddingRight) || 0),
        };
      });
      expect(geometry, `${boxStyle}/${boxScope} keeps the sample GIF in the chat`).not.toBeNull();
      if (!geometry) continue;
      expect(geometry.badgeDisplay, `${boxStyle}/${boxScope} hides the empty badges element`).toBe("none");
      expect(geometry.naturalWidth, `${boxStyle}/${boxScope} keeps the GIF image`).toBeGreaterThan(0);
      expect(geometry.slotHeight, `${boxStyle}/${boxScope} keeps the configured GIF height`).toBeCloseTo(144, 0);
      expect(geometry.slotTop, `${boxStyle}/${boxScope} places the GIF below the name`).toBeGreaterThan(geometry.nameBottom);
      expect(geometry.slotBottom, `${boxStyle}/${boxScope} keeps the GIF inside its row`).toBeLessThanOrEqual(geometry.lineBottom + 0.5);
      if (boxScope === "message") {
        expect(geometry.slotLeft, `${boxStyle} keeps the GIF inside the message box`).toBeGreaterThanOrEqual(geometry.lineLeft);
        expect(geometry.slotRight, `${boxStyle} keeps the GIF inside the message box`).toBeLessThanOrEqual(geometry.lineRight);
      } else {
        expect(geometry.slotLeft, `${boxStyle} keeps the GIF inside the chat box`).toBeGreaterThanOrEqual(geometry.chatContentLeft - 1);
        expect(geometry.slotRight, `${boxStyle} keeps the GIF inside the chat box`).toBeLessThanOrEqual(geometry.chatContentRight + 1);
      }
    }
  }
});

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
