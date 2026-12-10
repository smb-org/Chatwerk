import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { BOX_STYLE_IDS, BOX_STYLE_REGISTRY, type BoxStyleId } from "../../src/shared/box-styles";
import { DEFAULTS } from "../../src/shared/theme";
import { fillThemeControl, seedStudioSession, setRange, setThemeChecked, setThemeChoice } from "./studio-session";

const styleIds = BOX_STYLE_IDS;
const boxStyleIds = styleIds.filter((id) => id !== "none");
const presetStyleIds = styleIds.filter((id) => id !== "none" && id !== "custom");
const styleLabels: Readonly<Record<BoxStyleId, string>> = {
  none: "No box", custom: "Custom kit", kante: "Clean edge", neon: "Neon", tech: "Glitch / Tech",
  stick: "Patch", hologramm: "Hologram", hud: "Ship HUD", terminal: "Terminal", platine: "Circuit board",
  warnband: "Hazard stripe", runenstein: "Runestone", elfenranke: "Elven vine", pixel: "Pixel dialog",
  fenster: "Retro window", synthwave: "Synthwave", comic: "Comic",
};

interface OverlayScreenshot {
  id: string;
  label: string;
  width: 400;
  height: 420;
  theme: typeof DEFAULTS;
}

const screenshotBackground = "radial-gradient(ellipse at 18% 12%, rgba(116,89,73,.55), transparent 34%),radial-gradient(ellipse at 83% 74%, rgba(44,81,83,.65), transparent 38%),linear-gradient(142deg,#202a2d,#515b5e 48%,#29383a)";

async function captureOverlayScreenshotSheet(
  page: Page,
  outputPath: string,
  items: readonly OverlayScreenshot[],
  columns: number,
): Promise<void> {
  const itemWidth = items[0]!.width;
  await page.evaluate(({ items, columns, itemWidth, screenshotBackground }) => {
    document.documentElement.style.cssText = "height:auto;overflow:visible;background:#707b78";
    document.body.style.cssText = [
      "position:relative", "width:max-content", "height:auto", "min-height:100vh", "margin:0", "overflow:visible",
      "padding:22px", "box-sizing:border-box", "color:#f5f0e8", "font-family:Arial,sans-serif",
      `background:${screenshotBackground}`,
    ].join(";");
    document.body.replaceChildren();
    const sheet = document.createElement("main");
    sheet.id = "overlay-style-shot-sheet";
    sheet.style.cssText = "display:grid;align-content:start;gap:12px;width:max-content";
    const heading = document.createElement("h1");
    heading.textContent = "Real overlay · quiet sample · Chromium preview";
    heading.style.cssText = "margin:0;color:#fff4e8;font-size:19px;line-height:24px;text-shadow:0 1px 5px #242a2c";
    const grid = document.createElement("div");
    grid.style.cssText = `display:grid;grid-template-columns:repeat(${columns},${itemWidth}px);align-content:start;gap:14px`;
    for (const item of items) {
      const card = document.createElement("article");
      card.style.cssText = `display:grid;grid-template-rows:20px ${item.height}px;gap:6px;width:${item.width}px`;
      const label = document.createElement("span");
      label.textContent = item.label;
      label.style.cssText = "overflow:hidden;color:#fff8ef;font-size:12px;font-weight:700;line-height:18px;text-shadow:0 1px 4px #202629;white-space:nowrap";
      const frame = document.createElement("iframe");
      frame.id = item.id;
      frame.title = item.label;
      frame.style.cssText = `display:block;width:${item.width}px;height:${item.height}px;border:0;background:transparent`;
      frame.src = `${location.origin}/overlay#client=studio`;
      card.appendChild(label);
      card.appendChild(frame);
      grid.appendChild(card);
    }
    sheet.appendChild(heading);
    sheet.appendChild(grid);
    document.body.appendChild(sheet);
  }, { items, columns, itemWidth, screenshotBackground });

  await Promise.all(items.map((item) => page.frameLocator(`#${item.id}`).locator("#chat").waitFor()));
  await page.waitForTimeout(100);
  for (const item of items) {
    const frame = page.frameLocator(`#${item.id}`);
    const chat = frame.locator("#chat");
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await page.evaluate(({ id, theme }) => {
        const target = document.querySelector<HTMLIFrameElement>(`#${id}`)!;
        target.contentWindow?.postMessage({ type: "chatwerk:studio-theme", theme }, "*");
        target.contentWindow?.postMessage({
          type: "chatwerk:studio-scenario", scenario: "quiet", includeSharedChat: true,
        }, "*");
      }, { id: item.id, theme: item.theme });
      const ready = await chat.evaluate((root, expected) => root.dataset.boxScope === expected.scope && root.dataset.boxStyle === expected.style &&
        Boolean(root.querySelector('.chat-line:not(.chat-box-frame) .chat-name')?.textContent?.includes("sample_")),
      { scope: item.theme.boxScope, style: item.theme.boxStyle });
      if (ready) break;
      await page.waitForTimeout(100);
    }
    await expect(chat).toHaveAttribute("data-box-scope", item.theme.boxScope);
    await expect(chat).toHaveAttribute("data-box-style", item.theme.boxStyle);
    await expect.poll(() => chat.locator('.chat-line:not(.chat-box-frame) .chat-name').filter({ hasText: /sample_/u }).count())
      .toBeGreaterThan(0);
    await frame.locator("body").evaluate(() => document.fonts.ready);
    await frame.locator("body").evaluate((body, background) => {
      body.ownerDocument.documentElement.style.background = background;
      body.style.background = background;
    }, screenshotBackground);
  }
  await page.waitForTimeout(250);
  await page.locator("#overlay-style-shot-sheet").screenshot({ path: outputPath });
}

async function setSourceWidth(page: Page, width: 400 | 150): Promise<void> {
  if (width === 400) {
    await page.locator("#preview-size-preset").selectOption("400x600");
  } else {
    await page.locator("#preview-size-preset").selectOption("custom");
    await page.locator("#preview-custom-width").fill("150");
    await page.locator("#preview-custom-height").fill("1000");
    await page.locator("#preview-custom-apply").click();
  }
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerWidth)).toBe(width);
}

async function setSourceSize(page: Page, width: 400 | 150, height: number): Promise<void> {
  await page.locator("#preview-size-preset").selectOption("custom");
  await page.locator("#preview-custom-width").fill(String(width));
  await page.locator("#preview-custom-height").fill(String(height));
  await page.locator("#preview-custom-apply").click();
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerWidth)).toBe(width);
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerHeight)).toBe(height);
}

async function setPreviewTheme(page: Page, theme: typeof DEFAULTS): Promise<void> {
  await page.evaluate((theme) => {
    document.querySelector<HTMLIFrameElement>("#studio-preview")?.contentWindow?.postMessage({
      type: "chatwerk:studio-theme", theme,
    }, "*");
  }, theme);
}

async function setPreviewScenario(page: Page, scenario: "quiet" | "flood"): Promise<void> {
  await page.evaluate((scenario) => {
    document.querySelector<HTMLIFrameElement>("#studio-preview")?.contentWindow?.postMessage({
      type: "chatwerk:studio-scenario", scenario,
    }, "*");
  }, scenario);
}

async function chooseBoxStyle(page: Page, style: BoxStyleId): Promise<void> {
  if (!(await page.locator("#settings-tabpanel-boxes").isVisible())) {
    await page.locator("#settings-tab-boxes").click();
  }
  await page.locator(`[data-box-style-option="${style}"]`).evaluate((element) => (element as HTMLButtonElement).click());
  const firstLine = page.frameLocator("#studio-preview").locator(".chat-line").first();
  if (style === "none") await expect(firstLine).not.toHaveAttribute("data-box-style", /.+/u);
  else await expect(firstLine).toHaveAttribute("data-box-style", style);
}

async function expectNoOverflowOrOverlap(page: Page, width: number, style: BoxStyleId): Promise<void> {
  const chat = page.frameLocator("#studio-preview").locator("#chat");
  const expectedChatWidth = style === "none" ? "" : `${width}px`;
  await expect.poll(() => chat.evaluate((root) => root.style.getPropertyValue("--t-chat-width"))).toBe(expectedChatWidth);
  const geometry = await chat.evaluate((root) => {
    const lines = [...root.querySelectorAll<HTMLElement>(".chat-line:not(.chat-box-frame)")];
    const visualOrder = lines.map((line) => {
      const bounds = line.getBoundingClientRect();
      const message = line.querySelector<HTMLElement>(".chat-message");
      const content = [...line.querySelectorAll<HTMLElement>(".chat-meta, .chat-message")]
        .map((element) => element.getBoundingClientRect());
      const contentHeight = content.length > 0
        ? Math.max(...content.map((rect) => rect.bottom)) - Math.min(...content.map((rect) => rect.top))
        : 0;
      const computed = getComputedStyle(line);
      const verticalInsets = [computed.paddingTop, computed.paddingBottom, computed.borderTopWidth, computed.borderBottomWidth]
        .reduce((sum, value) => sum + (Number.parseFloat(value) || 0), 0);
      return {
        top: bounds.top,
        bottom: bounds.bottom,
        width: bounds.width,
        height: bounds.height,
        contentHeight,
        verticalInsets,
        scrollWidth: line.scrollWidth,
        clientWidth: line.clientWidth,
        messageWidth: message?.clientWidth ?? 0,
        messageScrollWidth: message?.scrollWidth ?? 0,
        rect: { left: bounds.left, right: bounds.right },
        css: { width: getComputedStyle(line).width, maxWidth: getComputedStyle(line).maxWidth,
          flexWrap: getComputedStyle(line).flexWrap, flexDirection: getComputedStyle(line).flexDirection },
        meta: line.querySelector<HTMLElement>(".chat-meta")?.getBoundingClientRect().toJSON(),
        message: message?.getBoundingClientRect().toJSON(),
      };
    }).sort((left, right) => left.top - right.top);
    return {
      width: root.ownerDocument.defaultView?.innerWidth,
      chatWidth: root.style.getPropertyValue("--t-chat-width"),
      rootWidth: root.clientWidth,
      rootScrollWidth: root.scrollWidth,
      documentWidth: root.ownerDocument.documentElement.scrollWidth,
      lines: visualOrder,
      overlaps: visualOrder.slice(1).flatMap((line, index) => {
        const previous = visualOrder[index]!;
        return line.top < previous.bottom - 0.5 ? [[previous.bottom, line.top]] : [];
      }),
      selected: lines[0]?.dataset.boxStyle ?? "none",
    };
  });
  expect(geometry.width, `${style} at ${width}px: frame width`).toBe(width);
  expect(geometry.chatWidth, `${style} at ${width}px: chat width variable`).toBe(expectedChatWidth);
  expect(geometry.rootScrollWidth, `${style} at ${width}px: chat overflow (${JSON.stringify(geometry.lines)})`).toBeLessThanOrEqual(geometry.rootWidth);
  expect(geometry.documentWidth, `${style} at ${width}px: source overflow`).toBeLessThanOrEqual(width);
  expect(geometry.lines.length, `${style} at ${width}px: sample messages`).toBeGreaterThan(0);
  expect(geometry.lines.every((line) => line.scrollWidth <= line.clientWidth + 1), `${style} at ${width}px: line overflow`).toBe(true);
  expect(geometry.lines.every((line) => line.messageScrollWidth <= line.messageWidth + 1), `${style} at ${width}px: message overflow`).toBe(true);
  expect(geometry.lines.every((line) => line.height <= line.contentHeight + line.verticalInsets + 2),
    `${style} at ${width}px: box height should follow its contents (${JSON.stringify(geometry.lines)})`).toBe(true);
  expect(geometry.overlaps, `${style} at ${width}px: neighbouring messages`).toEqual([]);
  expect(geometry.selected).toBe(style);
}

test("message boxes render at 400px and 150px and keep the Studio picker steady", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  const identity = await seedStudioSession(page);
  const failedFontRequests: string[] = [];
  page.on("requestfailed", (request) => {
    if (request.url().endsWith(".woff2")) failedFontRequests.push(`${request.url()}: ${request.failure()?.errorText ?? "failed"}`);
  });
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({
    json: { role: "owner", connected: false, ownerLogin: identity.login },
  }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await setSourceSize(page, 400, 2_160);

  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await expect(chat.locator(".chat-line")).toHaveCount(10);
  const initial = await chat.evaluate((root) => ({
    scope: root.dataset.boxScope,
    attrs: [...root.querySelectorAll<HTMLElement>(".chat-line")].map((line) => line.dataset.boxStyle),
    classedLines: root.querySelectorAll(".chat-line.chat-box-name-plate").length,
    accentVariable: root.style.getPropertyValue("--t-box-accent-mid"),
    inlineAccentVariable: root.querySelector<HTMLElement>(".chat-line")!.style.getPropertyValue("--t-box-accent-mid"),
    rootStyle: root.getAttribute("style") ?? "",
  }));
  expect(initial.attrs.every((value) => value === undefined)).toBe(true);
  expect(initial.scope).toBe("message");
  expect(initial.classedLines).toBe(0);
  expect(initial.accentVariable).toBe("");
  expect(initial.inlineAccentVariable).toBe("");
  expect(initial.rootStyle).not.toContain("--t-box-");
  expect(initial.rootStyle).not.toContain("--t-chat-width");

  const boxTab = page.getByRole("tab", { name: "Boxes", exact: true });
  await boxTab.click();
  await expect(page.locator("#box-style-options [role=radio]")).toHaveCount(17);
  const controls = page.locator(".box-settings-controls");
  const pickerRegion = page.locator(".box-picker-region");
  const fixedGeometry = async () => ({ controls: await controls.boundingBox(), picker: await pickerRegion.boundingBox() });
  expect(await pickerRegion.evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");
  await expect.poll(() => pickerRegion.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  expect(await page.locator("#settings-scroll").evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");

  for (const width of [400, 150] as const) {
    await setSourceWidth(page, width);
    const before = await fixedGeometry();
    for (const style of styleIds) {
      await chooseBoxStyle(page, style);
      if (style === "none") {
        await expect(chat.locator(".chat-line").first()).not.toHaveAttribute("data-box-style", /.+/u);
      } else {
        await expect(chat.locator(".chat-line").first()).toHaveAttribute("data-box-style", style);
      }
      await expectNoOverflowOrOverlap(page, width, style);
      const after = await fixedGeometry();
      expect(after).toEqual(before);
    }
  }

  const beforeFilter = await fixedGeometry();
  await page.locator('[data-box-category="scifi"]').evaluate((element) => (element as HTMLButtonElement).click());
  await expect(page.locator('[data-box-style-option="neon"]')).toBeVisible();
  await expect(page.locator('[data-box-style-option="stick"]')).toBeHidden();
  expect(await fixedGeometry()).toEqual(beforeFilter);
  await page.locator('[data-box-category="all"]').evaluate((element) => (element as HTMLButtonElement).click());

  await page.setViewportSize({ width: 1_024, height: 960 });
  const narrowControls = await page.locator(".box-primary-choices").evaluate((parent) => {
    const bounds = parent.getBoundingClientRect();
    const children = [...parent.children].map((child) => child.getBoundingClientRect());
    return children.map(({ left, right }) => ({ left, right, parentLeft: bounds.left, parentRight: bounds.right }));
  });
  expect(narrowControls.every(({ left, right, parentLeft, parentRight }) => left >= parentLeft - 0.5 && right <= parentRight + 0.5))
    .toBe(true);
  await page.setViewportSize({ width: 1_440, height: 960 });

  await setThemeChoice(page, "lineOrder", "message-first");
  await expect(chat).toHaveAttribute("data-line-order", "message-first");
  await chooseBoxStyle(page, "tech");
  await expectNoOverflowOrOverlap(page, 150, "tech");
  await setThemeChoice(page, "lineOrder", "name-first");
  await setThemeChoice(page, "boxAccentSource", "name");
  await chooseBoxStyle(page, "kante");
  const perNameAccents = await chat.locator(".chat-line").evaluateAll((lines) =>
    lines.slice(0, 3).map((line) => (line as HTMLElement).style.getPropertyValue("--t-box-accent-mid")));
  expect(new Set(perNameAccents).size).toBeGreaterThan(1);
  await setThemeChoice(page, "boxAccentSource", "fixed");
  await setThemeChecked(page, "nameOnOwnLine", true);
  await chooseBoxStyle(page, "neon");
  await expectNoOverflowOrOverlap(page, 150, "neon");
  await setThemeChecked(page, "hideNames", true);
  await expect(chat.locator(".chat-line.chat-box-name-plate")).toHaveCount(0);
  await setThemeChecked(page, "hideNames", false);
  await setThemeChecked(page, "nameOnOwnLine", false);
  await setThemeChoice(page, "motion", "none");
  await chooseBoxStyle(page, "terminal");
  await expect(chat.locator(".chat-line-newest")).toHaveCount(1);
  await setThemeChoice(page, "layout", "ticker");
  await expect(chat).toHaveAttribute("data-layout", "ticker");
  await expect(chat.locator(".chat-line")).toHaveCount(1);
  await expect(chat.locator(".chat-line.chat-box-name-plate")).toHaveCount(0);
  await setThemeChoice(page, "layout", "stack");
  await setThemeChoice(page, "motion", "fade");
  await setSourceWidth(page, 400);
  await setSourceSize(page, 400, 2_160);
  await page.locator("#rehearse-quiet").click();
  await expect.poll(() => chat.locator(".chat-line").count()).toBeGreaterThan(0);

  const highlighted = chat.locator(".chat-highlighted").first();
  await expect(highlighted).toBeVisible();
  for (const style of ["kante", "neon", "tech", "stick", "hologramm", "terminal", "platine", "elfenranke", "pixel", "comic"] as const) {
    await chooseBoxStyle(page, style);
    if (style === "neon") {
      await expect.poll(() => highlighted.evaluate((line) => getComputedStyle(line, "::before").backgroundColor)).toBe("rgb(255, 230, 128)");
      await expect.poll(() => highlighted.locator(".chat-meta").evaluate((meta) => getComputedStyle(meta).backgroundColor)).toBe("rgb(255, 230, 128)");
    } else {
      await expect.poll(() => highlighted.evaluate((line) => getComputedStyle(line).backgroundColor)).toBe("rgb(255, 230, 128)");
    }
    if (["neon", "hologramm", "terminal"].includes(style)) {
      await expect.poll(() => highlighted.locator(".chat-name").evaluate((name) => getComputedStyle(name).textShadow)).toBe("none");
      await expect.poll(() => highlighted.locator(".chat-name").evaluate((name) => getComputedStyle(name).filter)).toBe("none");
    }
    if (style === "platine") {
      await expect.poll(() => highlighted.evaluate((line) => getComputedStyle(line, "::after").backgroundColor)).toBe("rgb(23, 24, 27)");
    }
    if (style === "elfenranke") {
      await expect.poll(() => highlighted.evaluate((line) => getComputedStyle(line, "::before").backgroundColor)).toBe("rgb(23, 24, 27)");
    }
  }

  await chooseBoxStyle(page, "neon");
  await chat.evaluate((root) => { root.dataset.layout = "ticker"; });
  await expect.poll(() => highlighted.evaluate((line) => ({
    background: getComputedStyle(line).backgroundColor,
    color: getComputedStyle(line).color,
  }))).toEqual({ background: "rgb(255, 230, 128)", color: "rgb(23, 24, 27)" });

  await setPreviewTheme(page, {
    ...DEFAULTS, boxScope: "chat", boxStyle: "kante", fontSize: 18, maxChatHeight: 0,
  });
  await setPreviewScenario(page, "quiet");
  await expect(chat.locator(".chat-highlighted")).toBeVisible();
  const highlightedChatLayout = await chat.evaluate((root) => {
    const rows = [...root.querySelectorAll<HTMLElement>(".chat-line:not(.chat-box-frame)")];
    const highlighted = rows.find((row) => row.classList.contains("chat-highlighted"))!;
    const highlightedName = highlighted.querySelector<HTMLElement>(".chat-name")!;
    const rowStyle = getComputedStyle(highlighted);
    const rootRect = root.getBoundingClientRect();
    const rowRect = highlighted.getBoundingClientRect();
    const highlightedNameLeft = highlightedName.getBoundingClientRect().left;
    highlighted.classList.remove("chat-highlighted");
    const plainNameLeft = highlightedName.getBoundingClientRect().left;
    highlighted.classList.add("chat-highlighted");
    return {
      paddingLeft: Number.parseFloat(rowStyle.paddingLeft),
      paddingTop: Number.parseFloat(rowStyle.paddingTop),
      marginLeft: Number.parseFloat(rowStyle.marginLeft),
      highlightedNameLeft,
      plainNameLeft,
      rowLeft: rowRect.left,
      rowRight: rowRect.right,
      rootLeft: rootRect.left,
      rootRight: rootRect.right,
    };
  });
  expect(highlightedChatLayout.paddingLeft).toBeGreaterThan(0);
  expect(highlightedChatLayout.paddingTop).toBeGreaterThan(0);
  expect(highlightedChatLayout.marginLeft).toBeLessThan(0);
  expect(highlightedChatLayout.highlightedNameLeft).toBeCloseTo(highlightedChatLayout.plainNameLeft, 0);
  expect(highlightedChatLayout.rowLeft).toBeGreaterThanOrEqual(highlightedChatLayout.rootLeft);
  expect(highlightedChatLayout.rowRight).toBeLessThanOrEqual(highlightedChatLayout.rootRight);

  await fillThemeControl(page, "textColor", "#111111", ".hex-control");
  await fillThemeControl(page, "backgroundColor", "#111111", ".hex-control");
  await setRange(page, "backgroundOpacity", 1);
  const readabilityWarning = page.locator("#warning-row");
  await chooseBoxStyle(page, "none");
  await expect(readabilityWarning).toContainText("May be hard to read over video.");
  await chooseBoxStyle(page, "custom");
  await expect(readabilityWarning).toContainText("May be hard to read over video.");
  for (const style of presetStyleIds) {
    await chooseBoxStyle(page, style);
    if (style === "hologramm") await expect(readabilityWarning).toContainText("May be hard to read over video.");
    else await expect(readabilityWarning).not.toContainText("May be hard to read over video.");
  }

  await page.addInitScript(() => {
    if (window.top === window) {
      try { localStorage.setItem("chatwerk-language", "de"); } catch { /* The Studio root is the only storage context. */ }
    }
  });
  await page.reload();
  await expect(page.getByRole("tab", { name: "Boxen", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Boxen", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Klare Kante", exact: true })).toBeVisible();
  const studioFontChecks = await page.evaluate(async () => {
    const fonts = document.fonts;
    await fonts.ready;
    return Promise.all(["Schibsted Grotesk", "Commit Mono"].map(async (family) => {
      const loaded = await fonts.load(`14px "${family}"`);
      const declared = [...fonts].some((face) => face.family === family);
      return { family, loaded: declared && loaded.some((face) => face.family === family && face.status === "loaded") && fonts.check(`14px "${family}"`) };
    }));
  });
  const overlayFontChecks = await page.frameLocator("#studio-preview").locator("#chat").evaluate(async (root) => {
    const fonts = root.ownerDocument.fonts;
    await fonts.ready;
    const expected = ["Oxanium", "Baloo 2", "Share Tech Mono", "Pixelify Sans", "Cinzel", "Comic Neue"];
    return Promise.all(expected.map(async (family) => {
      const loaded = await fonts.load(`14px "${family}"`);
      const declared = [...fonts].some((face) => face.family === family);
      return { family, loaded: declared && loaded.some((face) => face.family === family && face.status === "loaded") && fonts.check(`14px "${family}"`) };
    }));
  });
  expect([...studioFontChecks, ...overlayFontChecks].filter(({ loaded }) => !loaded), "every font is declared and loads in its rendering document").toEqual([]);
  expect(failedFontRequests).toEqual([]);
  await expect(page.locator("#warning-row")).not.toContainText("Ersatzschrift");

  const outputDirectory = process.env.CHATWERK_BOX_SHOTS ?? testInfo.outputPath("shots69");
  mkdirSync(outputDirectory, { recursive: true });
  await setSourceWidth(page, 400);
  await page.locator("#rehearse-quiet").click();
  await expect(chat.locator(".chat-highlighted")).toBeVisible();
  await setRange(page, "backgroundOpacity", 0);
  await chooseBoxStyle(page, "neon");
  await setThemeChoice(page, "boxScope", "message");
  await setThemeChoice(page, "boxWidth", "fit");
  await setRange(page, "fontSize", DEFAULTS.fontSize);
  await page.setViewportSize({ width: 1_680, height: 1_100 });
  await page.locator("#settings-scroll").evaluate((element) => { element.scrollTop = 0; });
  const boxesTab = page.locator("#settings-tab-boxes");
  await boxesTab.click();
  await expect(boxesTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-box-style-option="neon"]')).toHaveAttribute("aria-checked", "true");
  await page.screenshot({ path: path.join(outputDirectory, "studio.png"), fullPage: false });
  await chooseBoxStyle(page, "runenstein");
  await page.screenshot({ path: path.join(outputDirectory, "studio-light.png"), fullPage: false });

  await chooseBoxStyle(page, "custom");
  await setThemeChoice(page, "boxScope", "chat");
  await setThemeChoice(page, "layout", "ticker");
  await setRange(page, "boxPadding", 24);
  await expect.poll(() => chat.evaluate((root) => getComputedStyle(root).paddingLeft)).toBe("24px");

  const screenshotTheme = (style: BoxStyleId, scope: "chat" | "message"): typeof DEFAULTS => ({
    ...DEFAULTS,
    boxScope: scope,
    boxStyle: style,
    backgroundOpacity: 0,
  });
  const screenshotStyleIds = [...presetStyleIds, "custom" as const];
  const screenshotsForScope = (scope: "chat" | "message"): OverlayScreenshot[] => screenshotStyleIds.map((id) => ({
    id: `${scope}-${id}`,
    label: `${styleLabels[id]} · ${scope === "message" ? "each message" : "whole chat"}`,
    width: 400,
    height: 420,
    theme: screenshotTheme(id, scope),
  }));
  await page.setViewportSize({ width: 1_720, height: 2_200 });
  await captureOverlayScreenshotSheet(page, path.join(outputDirectory, "message.png"), screenshotsForScope("message"), 4);
  await captureOverlayScreenshotSheet(page, path.join(outputDirectory, "chat.png"), screenshotsForScope("chat"), 4);
});

test("message text stays clear of plates and badges at every box font size", async ({ page }) => {
  test.setTimeout(120_000);
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await page.getByRole("tab", { name: "Boxes", exact: true }).click();
  await page.locator("#preview-size-preset").selectOption("custom");
  await page.locator("#preview-custom-width").fill("400");
  await page.locator("#preview-custom-height").fill("2160");
  await page.locator("#preview-custom-apply").click();
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerHeight)).toBe(2_160);
  await setThemeChoice(page, "boxWidth", "fit");
  await setThemeChecked(page, "boxStyleFont", true);
  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await chat.evaluate((root) => {
    const line = root.querySelector<HTMLElement>(".chat-line")!;
    root.replaceChildren(line);
  });

  const inspectStressLine = async (style: BoxStyleId, fontSize: number): Promise<void> => {
    const geometry = await chat.evaluate((root, fontSize) => {
      const line = root.querySelector<HTMLElement>(".chat-line")!;
      const name = line.querySelector<HTMLElement>(".chat-name")!;
      const message = line.querySelector<HTMLElement>(".chat-message")!;
      const badges = line.querySelector<HTMLElement>(".chat-badges")!;
      const badge = root.querySelector<HTMLImageElement>(".chat-badge")!;
      line.classList.remove("chat-has-gif");
      name.textContent = "LongChatterName_WithWords_ThatWrap";
      message.textContent = "A long message wraps below badges while staying clear.";
      badges.replaceChildren();
      for (let index = 0; index < 5; index += 1) badges.appendChild(badge.cloneNode(true));
      const bounds = (element: Element) => {
        const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
        return { left, right, top, bottom, width, height };
      };
      const rootRect = bounds(root);
      const lineRect = bounds(line);
      const meta = line.querySelector<HTMLElement>(".chat-meta")!;
      const metaRect = bounds(meta);
      const messageRange = document.createRange();
      messageRange.selectNodeContents(message);
      const messageRects = [...messageRange.getClientRects()].map((rect) => ({
        left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height,
      }));
      const checkRects = [name, badges, ...badges.querySelectorAll(".chat-badge"), ...(line.classList.contains("chat-box-name-plate") ? [meta] : [])]
        .map((element) => ({ className: (element as HTMLElement).className, rect: bounds(element) }));
      const overlaps = checkRects.flatMap(({ className, rect }) => messageRects
        .filter((messageRect) => rect.left < messageRect.right - 0.5 && rect.right > messageRect.left + 0.5 &&
          rect.top < messageRect.bottom - 0.5 && rect.bottom > messageRect.top + 0.5)
        .map((messageRect) => ({ className, element: rect, message: messageRect })));
      const visibleRects = [line, meta, name, badges, ...badges.querySelectorAll(".chat-badge"), message]
        .map((element) => ({ className: (element as HTMLElement).className, rect: bounds(element),
          scrollWidth: (element as HTMLElement).scrollWidth, clientWidth: (element as HTMLElement).clientWidth }));
      return {
        rootRect, lineRect, metaRect, messageRects, checkRects, overlaps, visibleRects,
        style: line.dataset.boxStyle ?? "none", fontSize,
        computed: {
          layout: getComputedStyle(line).flexDirection,
          lineWrap: getComputedStyle(line).flexWrap,
          lineOrder: [...line.children].map((element) => [element.className, getComputedStyle(element).order]),
          messageBasis: message ? getComputedStyle(message).flexBasis : "missing",
          messageMaxWidth: message ? getComputedStyle(message).maxWidth : "missing",
          metaPosition: getComputedStyle(line.querySelector<HTMLElement>(".chat-meta")!).position,
        },
      };
    }, fontSize);
    expect(geometry.style, `${style} at ${fontSize}px should be selected`).toBe(style);
    expect(geometry.overlaps, `${style} at ${fontSize}px has message overlap (${JSON.stringify(geometry.computed)})`).toEqual([]);
    expect(geometry.visibleRects.filter(({ rect }) => rect.left < geometry.rootRect.left - 0.5 || rect.right > geometry.rootRect.right + 0.5 ||
      rect.width > geometry.rootRect.width + 0.5), `${style} at ${fontSize}px exceeds the chat width (${JSON.stringify({ rootRect: geometry.rootRect, lineRect: geometry.lineRect, metaRect: geometry.metaRect })})`).toEqual([]);
    expect(geometry.visibleRects.filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth + 1),
      `${style} at ${fontSize}px has horizontal overflow`).toEqual([]);
    if (geometry.checkRects.some(({ className }) => className === "chat-meta")) {
      expect(geometry.metaRect.top, `${style} at ${fontSize}px plate is above the visible area (${JSON.stringify({ root: geometry.rootRect, line: geometry.lineRect, children: geometry.visibleRects.filter(({ className }) => ["chat-meta", "chat-name", "chat-badges", "chat-message"].includes(className)) })})`)
        .toBeGreaterThanOrEqual(geometry.rootRect.top - 0.5);
      expect(geometry.metaRect.bottom, `${style} at ${fontSize}px plate is below the visible area (${JSON.stringify({ root: geometry.rootRect, line: geometry.lineRect, meta: geometry.metaRect })})`)
        .toBeLessThanOrEqual(geometry.rootRect.bottom + 0.5);
    }
  };

  for (const fontSize of [14, 24, 48, 72]) {
    await setRange(page, "fontSize", fontSize);
    await expect.poll(() => chat.locator(".chat-line").first().evaluate((line) =>
      getComputedStyle(line).fontSize)).toBe(`${fontSize}px`);
    for (const style of boxStyleIds) {
      await chooseBoxStyle(page, style);
      if (style === "custom") await setThemeChecked(page, "boxNamePlate", true);
      await inspectStressLine(style, fontSize);
    }
  }

  await setThemeChoice(page, "lineOrder", "message-first");
  await setThemeChecked(page, "nameOnOwnLine", true);
  await setRange(page, "fontSize", 72);
  await chooseBoxStyle(page, "neon");
  await inspectStressLine("neon", 72);
  await setThemeChoice(page, "lineOrder", "name-first");
  await setThemeChecked(page, "nameOnOwnLine", false);
});

test("the real overlay uses the default message scope for the quiet Studio sample", async ({ page }) => {
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await setSourceSize(page, 400, 2_160);
  const preview = page.locator("#studio-preview");
  await expect(preview).toHaveAttribute("src", /\/overlay#client=studio/u);
  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await expect(chat).toHaveAttribute("data-box-scope", "message");
  await expect(chat).not.toHaveAttribute("data-box-style", /.+/u);
  await expect(chat.locator(".chat-box-frame")).toHaveCount(0);
  await expect.poll(() => chat.locator(".chat-line").count()).toBe(10);
});

test("preset text and name plates stay readable on the real overlay", async ({ page }) => {
  test.setTimeout(180_000);
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await setPreviewScenario(page, "quiet");
  await expect.poll(() => chat.locator(".chat-line:not(.chat-box-frame)").count()).toBeGreaterThan(0);

  for (const backgroundOpacity of [DEFAULTS.backgroundOpacity, 0]) {
    for (const boxScope of ["message", "chat"] as const) {
      for (const boxStyle of presetStyleIds) {
        const theme = { ...DEFAULTS, boxScope, boxStyle, backgroundOpacity, showPaints: false };
        await setPreviewTheme(page, theme);
        await expect(chat).toHaveAttribute("data-box-scope", boxScope);
        await expect(chat).toHaveAttribute("data-box-style", boxStyle);
        await expect.poll(() => chat.evaluate((root, expected) => {
          const row = root.querySelector<HTMLElement>(".chat-line:not(.chat-box-frame)");
          const rowStyle = expected.scope === "chat" ? row?.dataset.boxChatStyle : row?.dataset.boxStyle;
          return rowStyle === expected.style && root.style.getPropertyValue("--t-outline") === expected.outline;
        }, {
          scope: boxScope,
          style: boxStyle,
          outline: backgroundOpacity === 0 ? "1px" : "0px",
        })).toBe(true);
        const result = await chat.evaluate((root, styleSurface) => {
          const channels = (color: string): number[] => {
            const values = color.match(/[\d.]+/gu)?.map(Number) ?? [];
            if (color.startsWith("#")) {
              const hex = color.slice(1);
              return [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
            }
            return values.slice(0, 3);
          };
          const luminance = (rgb: number[]): number => {
            const linear = rgb.map((value) => {
              const channel = value / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
          };
          const ratio = (foreground: string, background: string): number => {
            const foregroundChannels = channels(foreground);
            const backgroundChannels = channels(background);
            const alpha = foreground.match(/[\d.]+/gu)?.[3];
            const opacity = alpha === undefined ? 1 : Number(alpha);
            const visible = foregroundChannels.map((value, index) => value * opacity + backgroundChannels[index]! * (1 - opacity));
            const left = luminance(visible);
            const right = luminance(backgroundChannels);
            return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
          };
          const rows = [...root.querySelectorAll<HTMLElement>(".chat-line:not(.chat-box-frame)")];
          const failures: string[] = [];
          const highlightBackground = getComputedStyle(root).getPropertyValue("--t-highlight-background-color").trim();
          for (const row of rows) {
            const message = row.querySelector<HTMLElement>(".chat-message");
            const name = row.querySelector<HTMLElement>(".chat-name");
            if (!message || !name) continue;
            const highlighted = row.classList.contains("chat-highlighted") || row.classList.contains("chat-reaction-highlight");
            const messageSurface = highlighted ? highlightBackground : styleSurface;
            const messageColor = getComputedStyle(message).color;
            const stroke = getComputedStyle(message).getPropertyValue("-webkit-text-stroke-width");
            if (stroke !== "0px") failures.push(`${row.dataset.boxStyle ?? row.dataset.boxChatStyle}: stroke ${stroke}`);
            if (ratio(messageColor, messageSurface) < 7) failures.push(`${row.dataset.boxStyle ?? row.dataset.boxChatStyle}: message contrast ${ratio(messageColor, messageSurface).toFixed(2)}`);

            const metadata = row.querySelector<HTMLElement>(".chat-meta");
            const metadataBackground = metadata ? getComputedStyle(metadata).backgroundColor : "transparent";
            const nameSurface = highlighted ? highlightBackground
              : metadataBackground !== "rgba(0, 0, 0, 0)" ? metadataBackground : styleSurface;
            const nameColor = getComputedStyle(name).color;
            if (ratio(nameColor, nameSurface) < 4.5) failures.push(`${row.dataset.boxStyle ?? row.dataset.boxChatStyle}: name contrast ${ratio(nameColor, nameSurface).toFixed(2)}`);
            if (row.classList.contains("chat-box-name-plate") && metadata) {
              const rowRect = row.getBoundingClientRect();
              const plateRect = metadata.getBoundingClientRect();
              if (plateRect.left < rowRect.left - 0.5 || plateRect.right > rowRect.right + 0.5 ||
                plateRect.top < rowRect.top - 0.5 || plateRect.bottom > rowRect.bottom + 0.5) {
                failures.push(`${row.dataset.boxStyle}: plate outside row`);
              }
            }
          }
          return { rows: rows.length, failures };
        }, BOX_STYLE_REGISTRY[boxStyle].surface);
        expect(result.rows, `${boxStyle}/${boxScope}/${backgroundOpacity} has sample rows`).toBeGreaterThan(0);
        expect(result.failures, `${boxStyle}/${boxScope}/${backgroundOpacity}`).toEqual([]);
      }
    }
  }
});

test("light preset styles keep 7TV paints off their names", async ({ page }) => {
  test.setTimeout(120_000);
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await setSourceSize(page, 400, 2_000);
  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await setPreviewScenario(page, "quiet");

  for (const boxScope of ["message", "chat"] as const) {
    for (const boxStyle of presetStyleIds.filter((id) => BOX_STYLE_REGISTRY[id].tone === "light")) {
      await setPreviewTheme(page, {
        ...DEFAULTS, boxScope, boxStyle, backgroundOpacity: 0, showPaints: true,
        maxLines: 20, maxChatHeight: 0,
      });
      await expect.poll(() => chat.locator(".chat-line:not(.chat-box-frame)").count()).toBeGreaterThan(0);
      const result = await chat.evaluate((root, expected) => {
        const channels = (color: string): number[] => {
          if (color.startsWith("#")) {
            const hex = color.slice(1);
            return [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
          }
          return color.match(/[\d.]+/gu)?.slice(0, 3).map(Number) ?? [];
        };
        const luminance = (color: string): number => {
          const linear = channels(color).map((value) => {
            const channel = value / 255;
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
        };
        const ratio = (foreground: string, background: string): number => {
          const left = luminance(foreground);
          const right = luminance(background);
          return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
        };
        const highlight = getComputedStyle(root).getPropertyValue("--t-highlight-background-color").trim();
        const rows = [...root.querySelectorAll<HTMLElement>(".chat-line:not(.chat-box-frame)")];
        const matchingRows = rows.filter((row) => (expected.scope === "chat" ? row.dataset.boxChatStyle : row.dataset.boxStyle) === expected.style);
        const nameTexts = rows.map((row) => row.querySelector<HTMLElement>(".chat-name")?.textContent?.trim() ?? "");
        const paintFixtures = ["sample_amber", "sample_mira", "sample_tobi"].filter((fixture) =>
          nameTexts.some((name) => name.includes(fixture)),
        );
        const failures = matchingRows.flatMap((row) => {
          const name = row.querySelector<HTMLElement>(".chat-name");
          if (!name) return [];
          const painted = name.classList.contains("chat-name-painted");
          const metadata = row.querySelector<HTMLElement>(".chat-meta");
          const plate = metadata ? getComputedStyle(metadata).backgroundColor : "transparent";
          const background = row.classList.contains("chat-highlighted") || row.classList.contains("chat-reaction-highlight")
            ? highlight : plate !== "rgba(0, 0, 0, 0)" ? plate : expected.surface;
          const color = getComputedStyle(name).color;
          return painted || ratio(color, background) < 4.5
            ? [`${row.dataset.boxStyle ?? row.dataset.boxChatStyle}: painted=${painted}, contrast=${ratio(color, background).toFixed(2)}`]
            : [];
        });
        return { rowCount: rows.length, matchingCount: matchingRows.length, paintFixtures, nameTexts, failures };
      }, { scope: boxScope, style: boxStyle, surface: BOX_STYLE_REGISTRY[boxStyle].surface });
      expect(result.rowCount, `${boxStyle}/${boxScope} renders sample rows`).toBeGreaterThan(0);
      expect(result.matchingCount, `${boxStyle}/${boxScope} applies its style to sample rows`).toBe(result.rowCount);
      expect(result.paintFixtures, `${boxStyle}/${boxScope} includes painted-name fixtures (${result.nameTexts.join(", ")})`)
        .toEqual(["sample_amber", "sample_mira", "sample_tobi"]);
      expect(result.failures, `${boxStyle}/${boxScope} keeps painted names readable`).toEqual([]);
    }
  }
});

test("switching chat scope back to No Box restores the original row and paint styling", async ({ page }) => {
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await setSourceSize(page, 400, 2_000);

  const chat = page.frameLocator("#studio-preview").locator("#chat");
  const noBoxTheme: typeof DEFAULTS = {
    ...DEFAULTS, boxScope: "chat", boxStyle: "none", lineOrder: "name-first", layout: "stack",
    nameOnOwnLine: true, readableNames: true, showPaints: true, maxLines: 20, maxChatHeight: 0,
  };
  await setPreviewTheme(page, noBoxTheme);
  await setPreviewScenario(page, "quiet");
  const paintedName = chat.locator(".chat-name").filter({ hasText: "sample_tobi" });
  await expect(paintedName).toHaveClass(/chat-name-painted/u);

  const inspectNoBox = async () => {
    await expect(chat).not.toHaveAttribute("data-box-style", /.+/u);
    return chat.evaluate((root) => {
      const name = [...root.querySelectorAll<HTMLElement>(".chat-name")].find((item) => item.textContent?.includes("sample_tobi"))!;
      const row = name.closest<HTMLElement>(".chat-line")!;
      const message = row.querySelector<HTMLElement>(".chat-message")!;
      row.classList.add("chat-highlighted");
      const rowStyle = getComputedStyle(row);
      const rootStyle = getComputedStyle(root);
      const nameStyle = getComputedStyle(name);
      const result = {
        frames: root.querySelectorAll(".chat-box-frame").length,
        rootBoxStyle: root.dataset.boxStyle,
        chatWidth: root.style.getPropertyValue("--t-chat-width"),
        rootPadding: [rootStyle.paddingTop, rootStyle.paddingRight, rootStyle.paddingBottom, rootStyle.paddingLeft],
        rowBoxStyle: row.dataset.boxStyle,
        rowChatStyle: row.dataset.boxChatStyle,
        rowPadding: [rowStyle.paddingTop, rowStyle.paddingRight, rowStyle.paddingBottom, rowStyle.paddingLeft],
        rowBorders: [rowStyle.borderTopWidth, rowStyle.borderRightWidth, rowStyle.borderBottomWidth, rowStyle.borderLeftWidth],
        rowDirection: rowStyle.flexDirection,
        messageBasis: getComputedStyle(message).flexBasis,
        painted: name.classList.contains("chat-name-painted"),
        paint: nameStyle.backgroundImage,
        highlightedColor: nameStyle.color,
      };
      row.classList.remove("chat-highlighted");
      return result;
    });
  };
  const baseline = await inspectNoBox();
  expect(baseline.frames).toBe(0);
  expect(baseline.chatWidth).toBe("");
  expect(baseline.painted).toBe(true);
  expect(baseline.paint).not.toBe("none");

  await setPreviewTheme(page, { ...noBoxTheme, boxStyle: "neon" });
  await expect(chat).toHaveAttribute("data-box-style", "neon");
  await setPreviewTheme(page, noBoxTheme);
  await expect(paintedName).toHaveClass(/chat-name-painted/u);
  await expect(chat.locator(".chat-box-frame")).toHaveCount(0);
  await expect(chat.locator(".chat-line[data-box-chat-style]")).toHaveCount(0);
  expect(await inspectNoBox()).toEqual(baseline);
});

test("box decorations keep their full geometry at 400px and 18px", async ({ page }) => {
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await setSourceSize(page, 400, 2_160);

  const chat = page.frameLocator("#studio-preview").locator("#chat");
  const baseTheme: typeof DEFAULTS = {
    ...DEFAULTS,
    layout: "stack",
    lineOrder: "name-first",
    nameOnOwnLine: false,
    boxWidth: "fit",
    fontSize: 18,
    maxChatHeight: 0,
    maxLines: 20,
    motion: "none",
  };
  await setPreviewTheme(page, { ...baseTheme, boxScope: "message", boxStyle: "neon" });
  await page.evaluate(() => {
    document.querySelector<HTMLIFrameElement>("#studio-preview")?.contentWindow?.postMessage({
      type: "chatwerk:studio-scenario", scenario: "quiet", includeSharedChat: true,
    }, "*");
  });
  await expect(chat.locator(".chat-line").filter({ hasText: "sample_guest" })).toBeVisible();

  const failures: string[] = [];
  const measuredWidth = await chat.evaluate((root) => root.style.getPropertyValue("--t-chat-width"));
  if (measuredWidth !== "400px") failures.push(`chat width variable is ${measuredWidth || "missing"}`);
  for (const style of ["neon", "custom"] as const) {
    await setPreviewTheme(page, { ...baseTheme, boxScope: "message", boxStyle: style });
    await expect(chat).toHaveAttribute("data-box-style", style);
    await chat.evaluate((root) => {
      const target = [...root.querySelectorAll<HTMLElement>(".chat-line")]
        .find((line) => line.querySelector<HTMLElement>(".chat-name")?.textContent?.includes("sample_guest"));
      const sourceBadge = [...root.querySelectorAll<HTMLImageElement>(".chat-badge")]
        .find((badge) => badge.closest(".chat-line")?.querySelector<HTMLElement>(".chat-name")?.textContent?.includes("sample_cheer"));
      const targetBadges = target?.querySelector<HTMLElement>(".chat-badges");
      if (targetBadges && targetBadges.childElementCount === 0 && sourceBadge) targetBadges.appendChild(sourceBadge.cloneNode(true));
    });
    const plate = await chat.evaluate((root) => {
      const row = [...root.querySelectorAll<HTMLElement>(".chat-line")]
        .find((line) => line.querySelector<HTMLElement>(".chat-name")?.textContent?.includes("sample_guest"));
      const meta = row?.querySelector<HTMLElement>(".chat-meta");
      const badge = meta?.querySelector<HTMLElement>(".chat-badge");
      const name = meta?.querySelector<HTMLElement>(".chat-name");
      const via = meta?.querySelector<HTMLElement>(".chat-source-room");
      if (!row || !meta || !badge || !name || !via) return null;
      const rects = [badge, name, via].map((element) => element.getBoundingClientRect());
      const centers = rects.map((rect) => rect.top + rect.height / 2);
      return {
        isNamePlate: row.classList.contains("chat-box-name-plate"),
        metaHeight: meta.getBoundingClientRect().height,
        centerSpread: Math.max(...centers) - Math.min(...centers),
      };
    });
    if (!plate?.isNamePlate) failures.push(`${style}: shared-chat row is missing its name plate`);
    if (plate && plate.metaHeight > 34) failures.push(`${style}: plate is ${plate.metaHeight.toFixed(1)}px high`);
    if (plate && plate.centerSpread > 8) failures.push(`${style}: badge, name, and via span ${plate.centerSpread.toFixed(1)}px vertically`);
  }

  await setPreviewTheme(page, { ...baseTheme, boxScope: "message", boxStyle: "stick" });
  const patchLine = await chat.evaluate((root) => {
    const row = [...root.querySelectorAll<HTMLElement>(".chat-line")]
      .find((line) => line.querySelector<HTMLElement>(".chat-name")?.textContent?.includes("sample_cheer"));
    const name = row?.querySelector<HTMLElement>(".chat-name");
    const meta = row?.querySelector<HTMLElement>(".chat-meta");
    const message = row?.querySelector<HTMLElement>(".chat-message");
    if (!row || !name || !meta || !message) return null;
    const range = document.createRange();
    range.selectNodeContents(message);
    const messageRects = [...range.getClientRects()];
    const nameCenter = name.getBoundingClientRect().top + name.getBoundingClientRect().height / 2;
    const messageCenter = messageRects[0] ? messageRects[0].top + messageRects[0].height / 2 : 0;
    return {
      oneMessageLine: messageRects.length === 1,
      centerDelta: Math.abs(nameCenter - messageCenter),
      text: message.textContent?.trim() ?? "",
    };
  });
  if (!patchLine?.text.startsWith("Cheer250")) failures.push("stick: sample_cheer message text is missing");
  if (patchLine && (!patchLine.oneMessageLine || patchLine.centerDelta > 8)) {
    failures.push(`stick: sample_cheer text wraps below the name (${patchLine.centerDelta.toFixed(1)}px)`);
  }

  for (const scope of ["message", "chat"] as const) {
    await setPreviewTheme(page, { ...baseTheme, boxScope: scope, boxStyle: "fenster" });
    await expect(chat).toHaveAttribute("data-box-scope", scope);
    const windowBar = await chat.evaluate((root, scope) => {
      const meta = scope === "chat"
        ? root.querySelector<HTMLElement>(".chat-box-frame.chat-box-name-plate .chat-meta")
        : [...root.querySelectorAll<HTMLElement>(".chat-line.chat-box-name-plate")]
          .find((line) => line.dataset.boxStyle === "fenster")?.querySelector<HTMLElement>(".chat-meta");
      if (!meta) return null;
      const pseudo = getComputedStyle(meta, "::after");
      const offsets = [...pseudo.boxShadow.matchAll(/(-?\d+(?:\.\d+)?)px\s+0px/gu)].map((match) => Math.abs(Number(match[1])));
      return {
        offsets,
        boxShadow: pseudo.boxShadow,
        paddingRight: Number.parseFloat(getComputedStyle(meta).paddingRight) || 0,
      };
    }, scope);
    if (!windowBar) failures.push(`fenster/${scope}: title bar is missing`);
    if (windowBar && new Set(windowBar.offsets.filter((offset) => offset > 4).map((offset) => Math.round(offset))).size < 2) {
      failures.push(`fenster/${scope}: button offsets are ${windowBar.offsets.join(", ") || windowBar.boxShadow || "missing"}`);
    }
    if (windowBar && windowBar.paddingRight < 50) failures.push(`fenster/${scope}: title-bar padding is ${windowBar.paddingRight.toFixed(1)}px`);

    for (const style of ["comic", "platine", "elfenranke"] as const) {
      await setPreviewTheme(page, { ...baseTheme, boxScope: scope, boxStyle: style });
      await expect(chat).toHaveAttribute("data-box-style", style);
      const decoration = await chat.evaluate((root, { scope, style }) => {
        const target = scope === "chat"
          ? root.querySelector<HTMLElement>(".chat-box-frame")
          : [...root.querySelectorAll<HTMLElement>(".chat-line")]
            .find((line) => line.dataset.boxStyle === style);
        if (!target) return null;
        if (style === "comic") {
          const tail = getComputedStyle(target, "::before");
          return {
            kind: "tail" as const,
            width: Number.parseFloat(tail.width),
            height: Number.parseFloat(tail.height),
            fill: tail.backgroundColor,
            borderRight: Number.parseFloat(tail.borderRightWidth),
            borderBottom: Number.parseFloat(tail.borderBottomWidth),
          };
        }
        const pseudo = style === "platine" ? (scope === "chat" ? "::before" : "::after") : (scope === "chat" ? "::after" : "::before");
        const mask = getComputedStyle(target, pseudo);
        const maskSize = mask.maskSize || (mask as CSSStyleDeclaration & { webkitMaskSize?: string }).webkitMaskSize || "";
        const firstMask = maskSize.split(",")[0] ?? "";
        const sizes = firstMask.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/u);
        return { kind: "mask" as const, maskSize, maskWidth: Number(sizes?.[1] ?? 0), maskHeight: Number(sizes?.[2] ?? 0) };
      }, { scope, style });
      if (!decoration) {
        failures.push(`${style}/${scope}: decoration is missing`);
      } else if (decoration.kind === "tail") {
        if (Math.abs(decoration.width - 16.2) > 0.75 || Math.abs(decoration.height - 16.2) > 0.75 ||
            decoration.fill !== "rgb(255, 253, 246)" || decoration.borderRight < 1 || decoration.borderBottom < 1) {
          failures.push(`comic/${scope}: tail is ${JSON.stringify(decoration)}`);
        }
      } else if (decoration.maskWidth < 18 || decoration.maskHeight < 18) {
        failures.push(`${style}/${scope}: corner size is ${decoration.maskWidth}x${decoration.maskHeight}px`);
      }
    }
  }

  expect(failures, "400px / 18px message plates and decorations retain their full geometry").toEqual([]);
});

test("chat frames stay fixed and keep every style's rows inside their content area", async ({ page }) => {
  test.setTimeout(300_000);
  await seedStudioSession(page);
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({ json: { role: "owner", connected: false } }));
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  const chat = page.frameLocator("#studio-preview").locator("#chat");

  for (const width of [400, 150] as const) {
    await setSourceSize(page, width, 300);
    for (const fontSize of [14, 24, 48, 72]) {
      for (const lineOrder of ["name-first", "message-first"] as const) {
        for (const style of boxStyleIds) {
          const theme: typeof DEFAULTS = {
            ...DEFAULTS,
            boxScope: "chat",
            boxStyle: style,
            boxWidth: "full",
            boxStyleFont: true,
            fontSize,
            layout: "stack",
            lineOrder,
            maxChatHeight: 300,
            motion: "none",
            nameOnOwnLine: fontSize === 72,
            panelEnabled: false,
          };
          await setPreviewTheme(page, theme);
          await expect(chat).toHaveAttribute("data-line-order", lineOrder);
          await expect(chat.locator(".chat-box-frame")).toHaveAttribute("data-box-style", style);
          await chat.evaluate(() => new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }));
          const geometry = await chat.evaluate((root) => {
            const frame = root.querySelector<HTMLElement>(".chat-box-frame")!;
            const rows = [...root.querySelectorAll<HTMLElement>(".chat-line:not(.chat-box-frame)")];
            const rootRect = root.getBoundingClientRect();
            const frameRect = frame.getBoundingClientRect();
            const frameFontSize = getComputedStyle(frame).fontSize;
            const computed = getComputedStyle(root);
            const content = {
              left: rootRect.left + (Number.parseFloat(computed.paddingLeft) || 0),
              right: rootRect.right - (Number.parseFloat(computed.paddingRight) || 0),
              top: rootRect.top + (Number.parseFloat(computed.paddingTop) || 0),
              bottom: rootRect.bottom - (Number.parseFloat(computed.paddingBottom) || 0),
            };
            const rowRects = rows.map((row) => {
              const rect = row.getBoundingClientRect();
              const rowStyle = getComputedStyle(row);
              return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, height: rect.height,
                style: row.dataset.boxStyle, plate: row.classList.contains("chat-box-name-plate"),
                highlighted: row.classList.contains("chat-highlighted") || row.classList.contains("chat-reaction-highlight"),
                paddingLeft: Number.parseFloat(rowStyle.paddingLeft) || 0,
                background: rowStyle.backgroundColor };
            });
            return {
              root: { left: rootRect.left, right: rootRect.right, top: rootRect.top, bottom: rootRect.bottom },
              frame: { left: frameRect.left, right: frameRect.right, top: frameRect.top, bottom: frameRect.bottom },
              frameFontSize,
              content, rowRects, width: root.ownerDocument.defaultView?.innerWidth,
              rootScrollWidth: root.scrollWidth, rootWidth: root.clientWidth,
              frameStyle: frame.dataset.boxStyle,
            };
          });
          expect(geometry.frameStyle, `${style} at ${width}px/${fontSize}px frame style`).toBe(style);
          if (style === "comic") {
            expect(geometry.frame.left, `${style} at ${width}px/${fontSize}px frame left`).toBe(geometry.root.left);
            expect(geometry.frame.right, `${style} at ${width}px/${fontSize}px frame right`).toBe(geometry.root.right);
            expect(geometry.frame.top, `${style} at ${width}px/${fontSize}px frame top`).toBe(geometry.root.top);
            expect(geometry.root.bottom - geometry.frame.bottom,
              `${style} at ${width}px/${fontSize}px reserves its tail strip`).toBeCloseTo(Number.parseFloat(geometry.frameFontSize) * 0.9, 0);
          } else {
            expect(geometry.frame, `${style} at ${width}px/${fontSize}px frame fills the chat area`).toEqual(geometry.root);
          }
          expect(geometry.width).toBe(width);
          expect(geometry.rootScrollWidth, `${style} at ${width}px/${fontSize}px overflow`).toBeLessThanOrEqual(geometry.rootWidth);
          expect(geometry.rowRects.length, `${style} at ${width}px/${fontSize}px keeps a sample row`).toBeGreaterThan(0);
          expect(geometry.rowRects.every((row) => row.style === undefined && !row.plate),
            `${style} at ${width}px/${fontSize}px leaves rows unboxed`).toBe(true);
          expect(geometry.rowRects.every((row) => {
            const inlineBleed = row.highlighted ? row.paddingLeft : 0;
            return row.left >= Math.max(geometry.root.left, geometry.content.left - inlineBleed) - 1 &&
              row.right <= Math.min(geometry.root.right, geometry.content.right + inlineBleed) + 1 &&
              row.top >= geometry.content.top - 1 && row.bottom <= geometry.content.bottom + 1;
          }),
          `${style} at ${width}px/${fontSize}px keeps rows inside the frame content (${JSON.stringify(geometry)})`).toBe(true);
          expect(geometry.rowRects.every((row) => row.background === "rgba(0, 0, 0, 0)" || row.background === "transparent" || row.background === "rgb(255, 230, 128)"),
            `${style} at ${width}px/${fontSize}px only highlighted rows have a flat fill`).toBe(true);
        }
      }
    }
  }

  const floodTheme: typeof DEFAULTS = {
    ...DEFAULTS, boxScope: "chat", boxStyle: "neon", boxWidth: "full", fontSize: 24,
    layout: "stack", lineOrder: "name-first", maxChatHeight: 300, motion: "none", panelEnabled: false,
  };
  await setPreviewTheme(page, floodTheme);
  await setSourceSize(page, 400, 300);
  const beforeFlood = await chat.locator(".chat-box-frame").boundingBox();
  await setPreviewScenario(page, "flood");
  await expect.poll(() => chat.locator(".chat-line:not(.chat-box-frame)").count()).toBeGreaterThan(1);
  await expect.poll(async () => {
    const after = await chat.locator(".chat-box-frame").boundingBox();
    return after && beforeFlood && ["x", "y", "width", "height"].every((key) =>
      Math.abs(after[key as "x" | "y" | "width" | "height"] - beforeFlood[key as "x" | "y" | "width" | "height"]) < 0.5);
  }).toBe(true);
});

test("large box fonts leave at least 60 percent of a 150px box for text", async ({ page }) => {
  test.setTimeout(180_000);
  await seedStudioSession(page);
  await page.setViewportSize({ width: 1_440, height: 960 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Saved, rev 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await setSourceSize(page, 150, 1_000);
  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await setPreviewScenario(page, "quiet");

  for (const boxScope of ["message", "chat"] as const) {
    for (const boxStyle of boxStyleIds) {
      await setPreviewTheme(page, {
        ...DEFAULTS, boxScope, boxStyle, boxWidth: "full", boxStyleFont: true,
        fontSize: 72, layout: "stack", lineOrder: "name-first", maxChatHeight: 0,
        nameOnOwnLine: true, panelEnabled: false,
      });
      await expect(chat).toHaveAttribute("data-box-scope", boxScope);
      await expect(chat).toHaveAttribute("data-box-style", boxStyle);
      await chat.evaluate(() => new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }));
      const geometry = await chat.evaluate((root, scope) => {
        const rootRect = root.getBoundingClientRect();
        if (scope === "chat") {
          const style = getComputedStyle(root);
          const textWidth = rootRect.width - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0);
          return { boxWidth: rootRect.width, textWidth };
        }
        const row = root.querySelector<HTMLElement>(".chat-line[data-box-style]");
        if (!row) return null;
        const rect = row.getBoundingClientRect();
        const style = getComputedStyle(row);
        const textWidth = rect.width - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0) -
          (Number.parseFloat(style.borderLeftWidth) || 0) - (Number.parseFloat(style.borderRightWidth) || 0);
        return { boxWidth: rect.width, textWidth };
      }, boxScope);
      expect(geometry, `${boxStyle}/${boxScope} renders its box`).not.toBeNull();
      if (!geometry) continue;
      expect(geometry.boxWidth, `${boxStyle}/${boxScope} uses the 150px source`).toBeCloseTo(150, 0);
      expect(geometry.textWidth, `${boxStyle}/${boxScope} leaves 60 percent for text`).toBeGreaterThanOrEqual(geometry.boxWidth * 0.6);
    }
  }
});
