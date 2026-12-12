import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { BOX_STYLE_IDS, BOX_STYLE_REGISTRY, type BoxStyleId } from "../../src/shared/box-styles";
import { createAdventureLookPatch, DEFAULTS, ROLE_CHANNEL_IDS, type ThemeConfig } from "../../src/shared/theme";
import { seedStudioSession, setRange, setThemeChecked, setThemeChoice } from "./studio-session";

let shots = "";
const screenshotBackground = "radial-gradient(ellipse at 18% 12%, rgba(116,89,73,.55), transparent 34%),radial-gradient(ellipse at 83% 74%, rgba(44,81,83,.65), transparent 38%),linear-gradient(142deg,#202a2d,#515b5e 48%,#29383a)";
const paintedStyleLabels: Partial<Record<BoxStyleId, string>> = {
  katze: "Cat", mond: "Sleepy moon", roboter: "Robot", planeten: "Planets", astronaut: "Astronaut",
  drache: "Dragon", trank: "Potion", gruft: "Crypt", pergament: "Parchment", wald: "Enchanted forest",
  tiefsee: "Deep sea", kirschzweig: "Cherry branch", mondbluete: "Moon blossom", bluetengirlande: "Flower garland",
  wildblumen: "Wildflower meadow", schneefuchs: "Snow fox", kuerbis: "Pumpkin", weihnachten: "Christmas",
  ostern: "Easter", silvester: "New Year",
};

interface OverlayShot {
  id: string;
  label: string;
  theme: ThemeConfig;
}

test("role channels work in Studio, wrap cleanly, and render with message and chat boxes", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  shots = process.env.CHATWERK_ROLE_SHOTS ?? testInfo.outputPath("shots");
  mkdirSync(shots, { recursive: true });
  const identity = await seedStudioSession(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("chatwerk-language")) localStorage.setItem("chatwerk-language", "de");
  });
  await page.route(/\/api\/hype-train(?:\?.*)?$/u, (route) => route.fulfill({
    json: { role: "owner", connected: false, ownerLogin: identity.login },
  }));
  await page.setViewportSize({ width: 1680, height: 1100 });
  await page.goto("/studio");
  await expect(page.locator("#status-visible")).toHaveText("Gespeichert, Rev. 0");
  if (await page.locator("#first-run-done").isVisible()) await page.locator("#first-run-done").click();
  await page.getByRole("tab", { name: "Nachrichten", exact: true }).click();
  await page.locator("#preview-size-preset").selectOption("custom");
  await page.locator("#preview-custom-width").fill("200");
  await page.locator("#preview-custom-height").fill("2160");
  await page.locator("#preview-custom-apply").click();
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerWidth)).toBe(200);
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerHeight)).toBe(2160);

  const group = page.locator('[data-group="Role Channels"]');
  const toggle = page.locator("#theme-roleChannels");
  await expect(group).toBeVisible();
  await expect(group.locator("[data-role-channel]")).toHaveCount(6);
  await expect(toggle).not.toBeChecked();
  await expect(page.locator("#theme-roleChannelModeratorName")).toBeDisabled();
  await expect(page.locator("#theme-roleChannelModeratorName")).toHaveAttribute("placeholder", "Offizier");
  await expect(page.locator("#theme-roleChannelModeratorName")).toHaveValue("");
  await expect(page.locator("#role-prefix-preset")).toBeVisible();
  const roleRows = group.locator("[data-role-channel]");
  for (const row of await roleRows.all()) {
    await expect(row).toBeVisible();
  }
  await expect(group.locator("[data-role-channel] input:disabled")).toHaveCount(18);
  const previousGroup = group.evaluate((element) => {
    const previous = element.previousElementSibling;
    return previous?.getBoundingClientRect().bottom ?? 0;
  });
  const beforeToggle = await group.boundingBox();
  const previousBottom = await previousGroup;
  expect(beforeToggle!.y - previousBottom).toBeGreaterThanOrEqual(8);
  await toggle.check();
  await expect(page.locator("#status-visible")).toHaveText("Gespeichert, Rev. 1");
  await expect(page.locator("#theme-roleChannelModeratorName")).toBeEnabled();
  for (const row of await roleRows.all()) {
    await expect(row).toBeVisible();
  }
  await expect(group.locator("[data-role-channel] input:disabled")).toHaveCount(0);
  await expect(page.locator("#theme-roleChannelModeratorName")).toHaveValue("Offizier");
  await expect(page.locator("#theme-roleChannelHighlightedName")).toHaveValue("Flüstern");
  await expect(page.locator("#theme-roleChannelBroadcasterName")).toHaveValue("Schlachtzug");
  await expect(page.locator("#theme-roleChannelVipName")).toHaveValue("Gruppe");
  await expect(page.locator("#theme-roleChannelSubscriberName")).toHaveValue("Gilde");
  await expect(page.locator("#theme-roleChannelEveryoneName")).toHaveValue("Allgemein");
  await expect(page.locator("#theme-nameOnOwnLine")).toBeDisabled();
  await expect(page.locator(".name-on-own-line-hint")).toContainText("Rollen-Präfixen");
  expect((await group.boundingBox())!.y).toBe(beforeToggle!.y);
  expect((await group.boundingBox())!.height).toBe(beforeToggle!.height);

  const moderatorName = page.locator("#theme-roleChannelModeratorName");
  await moderatorName.fill("");
  await moderatorName.pressSequentially("Raid Team");
  await expect(moderatorName).toHaveValue("Raid Team");
  await moderatorName.blur();
  await expect(moderatorName).toHaveValue("Raid Team");
  const emptyName = page.locator("#theme-roleChannelEveryoneName");
  await emptyName.fill("");
  await emptyName.blur();
  await expect(emptyName).toHaveValue("Allgemein");

  const boxHeight = (await group.boundingBox())!.height;
  await page.locator("#role-prefix-preset").selectOption("starship");
  await expect(page.locator("#theme-roleChannelBroadcasterName")).toHaveValue("Kapitän");
  await expect(page.locator("#theme-roleChannelEveryoneName")).toHaveValue("Funk");
  await expect(toggle).toBeChecked();
  expect((await group.boundingBox())!.height).toBe(boxHeight);
  await group.screenshot({ path: path.join(shots, "prefix-picker.png") });
  await page.locator("#role-prefix-preset").selectOption("wow");
  await expect(page.locator("#theme-roleChannelBroadcasterName")).toHaveValue("Schlachtzug");

  const chat = page.frameLocator("#studio-preview").locator("#chat");
  await setRange(page, "fontSize", 24);
  await setThemeChoice(page, "layout", "ticker");
  await setThemeChecked(page, "reactionRaid", false);
  await page.getByRole("tab", { name: "Boxen", exact: true }).click();
  await page.locator("#box-wow-card").click();
  await page.getByRole("tab", { name: "Nachrichten", exact: true }).click();
  await expect(page.locator("#undo-look")).toBeVisible();
  await expect(chat).toHaveAttribute("data-box-style", "custom");
  await expect(chat).toHaveAttribute("data-box-scope", "chat");
  await expect(page.locator("#theme-fontFamily")).toHaveValue("Cinzel");
  await expect(page.locator("#theme-fontSize")).toHaveValue("24");
  await expect(page.locator('input[name="theme-layout"][value="ticker"]')).toBeChecked();
  await expect(page.locator("#theme-reactionRaid")).not.toBeChecked();
  await page.locator("#undo-look").click();
  await expect(page.locator("#undo-look")).toBeHidden();
  await expect.poll(() => chat.getAttribute("data-box-style")).toBeNull();
  await expect(page.locator("#theme-fontSize")).toHaveValue("24");
  await expect(page.locator('input[name="theme-layout"][value="ticker"]')).toBeChecked();
  await expect(page.locator("#theme-reactionRaid")).not.toBeChecked();
  await setRange(page, "fontSize", 18);
  await setThemeChoice(page, "layout", "stack");
  await setThemeChecked(page, "reactionRaid", true);
  await page.getByRole("tab", { name: "Boxen", exact: true }).click();
  await page.locator("#box-wow-card").click();
  await page.getByRole("tab", { name: "Nachrichten", exact: true }).click();
  await expect(page.locator("#undo-look")).toBeVisible();
  await expect(chat).toHaveAttribute("data-box-style", "custom");

  await expect(chat.locator(".chat-line:not(.chat-box-frame)")).toHaveCount(10);
  for (const role of ROLE_CHANNEL_IDS) await expect(chat.locator(`.chat-role-channel[data-role-channel="${role}"]`).first()).toBeVisible();
  const highlighted = chat.locator('.chat-role-channel[data-role-channel="highlighted"]').locator("xpath=../..").locator(".chat-message");
  await expect(highlighted).toHaveCSS("color", "rgb(255, 128, 255)");
  await expect(chat.locator(".chat-line.chat-box-name-plate")).toHaveCount(0);

  const everyoneRow = chat.locator('.chat-line.chat-role-channels:not(.chat-has-gif) .chat-role-channel[data-role-channel="everyone"]')
    .first().locator("xpath=../..");
  await setThemeChoice(page, "lineOrder", "message-first");
  await expect.poll(() => everyoneRow.evaluate((row) => {
    const message = row.querySelector<HTMLElement>(".chat-message")!;
    const metadata = row.querySelector<HTMLElement>(".chat-meta")!;
    return metadata.getBoundingClientRect().top > message.getBoundingClientRect().top;
  })).toBe(true);
  await setThemeChoice(page, "lineOrder", "name-first");

  const broadcaster = chat.locator('.chat-role-channel[data-role-channel="broadcaster"]').locator("xpath=../..");
  await broadcaster.locator(".chat-message").evaluate((message) => {
    message.textContent = "A room is ready. This announcement should wrap onto the next line without indentation.";
  });
  const wrapGeometry = await broadcaster.evaluate((row) => {
    const message = row.querySelector<HTMLElement>(".chat-message")!;
    const range = row.ownerDocument.createRange();
    range.selectNodeContents(message);
    const rects = [...range.getClientRects()];
    const rowRect = row.getBoundingClientRect();
    return { rowLeft: rowRect.left, rects: rects.map((rect) => ({ left: rect.left, top: rect.top })) };
  });
  const secondLine = wrapGeometry.rects.find((rect) => rect.top > wrapGeometry.rects[0]!.top);
  expect(secondLine).toBeDefined();
  expect(secondLine!.left).toBeCloseTo(wrapGeometry.rowLeft, 0);

  await page.locator("#preview-size-preset").selectOption("1920x1080");
  await expect.poll(() => page.frameLocator("#studio-preview").locator("body").evaluate(() => innerWidth)).toBe(1920);
  await page.getByRole("tab", { name: "Nachrichten", exact: true }).click();
  await page.locator("#settings-scroll").evaluate((element) => { element.scrollTop = element.scrollHeight; });
  for (const row of await group.locator("[data-role-channel]").all()) await expect(row).toBeInViewport();
  await page.locator("#preview-window").evaluate((stage, background) => {
    (stage as HTMLElement).style.background = background;
    (stage as HTMLElement).style.backgroundSize = "cover";
  }, screenshotBackground);
  await page.screenshot({ path: path.join(shots, "studio.png") });

  for (const scope of ["message", "chat"] as const) {
    await setThemeChoice(page, "boxScope", scope);
    await page.locator('[data-box-style-option="neon"]').click();
    await expect(chat).toHaveAttribute("data-box-scope", scope);
    await expect(chat).toHaveAttribute("data-box-style", "neon");
    await expect(chat.locator(".chat-line.chat-box-name-plate")).toHaveCount(0);
    await expect(chat.locator(".chat-role-channel")).toHaveCount(10);
  }
  await page.locator('[data-box-style-option="fenster"]').click();
  await expect(chat.locator(".chat-line.chat-box-name-plate")).toHaveCount(0);
  await expect(chat.locator(".chat-box-frame")).not.toContainText("Chat");
  for (const scope of ["message", "chat"] as const) {
    await setThemeChoice(page, "boxScope", scope);
    await page.locator('[data-box-style-option="terminal"]').click();
    await expect.poll(() => chat.evaluate((root) => {
      const row = root.querySelector<HTMLElement>(".chat-line.chat-role-channels");
      const tag = row?.querySelector<HTMLElement>(".chat-role-channel");
      const name = row?.querySelector<HTMLElement>(".chat-name");
      return {
        prompt: tag ? getComputedStyle(tag, "::before").content : "missing",
        namePrompt: name ? getComputedStyle(name, "::before").content : "missing",
      };
    })).toEqual({ prompt: '"> "', namePrompt: "none" });
  }

  await page.evaluate(() => localStorage.setItem("chatwerk-language", "en"));
  await page.reload();
  await expect(page.getByRole("tab", { name: "Messages", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Messages", exact: true }).click();
  await expect(page.locator('[data-group="Role Channels"] legend > .role-channel-toggle')).toHaveText("Role prefixes");
  await expect(page.locator("#theme-roleChannelModeratorName")).toHaveAttribute("placeholder", "Officer");

  const shared = {
    ...DEFAULTS,
    roleChannels: true,
    showBadges: true,
    showPaints: true,
    maxLines: 20,
    maxChatHeight: 0,
    motion: "none" as const,
    fontSize: 14,
    spacing: 2,
    gifHeight: 2,
    backgroundOpacity: 0,
    lineOrder: "name-first" as const,
    layout: "stack" as const,
    boxStyle: "none" as const,
  };
  const look: ThemeConfig = { ...shared, ...createAdventureLookPatch("de") };
  const singleShots: OverlayShot[] = [
    { id: "shot-look", label: "Adventure chat", theme: look },
    { id: "shot-plain", label: "Plain", theme: shared },
    { id: "shot-hidden", label: "Hidden names", theme: { ...shared, hideNames: true, roleChannelModeratorName: "Offizier" } },
    { id: "shot-message-first", label: "Message first", theme: { ...shared, lineOrder: "message-first" } },
    { id: "shot-ticker", label: "Ticker", theme: { ...shared, layout: "ticker" } },
  ];
  for (const shot of singleShots) {
    const file = shot.id === "shot-hidden" ? "hidden-names.png" : `${shot.id.replace("shot-", "")}.png`;
    await captureOverlayShots(page, [shot], 1, path.join(shots, file));
  }

  const boxShots: OverlayShot[] = [];
  for (const scope of ["message", "chat"] as const) {
    for (const style of ["neon", "runenstein", "fenster", "terminal"] as const) {
      boxShots.push({
        id: `box-${scope}-${style}`,
        label: `${style} · ${scope}`,
        theme: { ...shared, boxScope: scope, boxStyle: style, lineOrder: "name-first" },
      });
    }
  }
  await page.setViewportSize({ width: 1800, height: 1100 });
  await captureOverlayShots(page, boxShots, 4, path.join(shots, "boxes.png"));
});

test("captures role-channel grids for all painted styles in both scopes", async ({ page }, testInfo) => {
  test.setTimeout(900_000);
  shots = process.env.CHATWERK_ROLE_SHOTS ?? testInfo.outputPath("shots");
  mkdirSync(shots, { recursive: true });
  await page.setViewportSize({ width: 1_720, height: 2_400 });
  await page.goto("/overlay#client=studio");
  const shared: ThemeConfig = {
    ...DEFAULTS,
    roleChannels: true,
    showBadges: true,
    maxLines: 20,
    maxChatHeight: 0,
    motion: "none",
    reactionSoundEnabled: false,
    fontSize: 14,
    spacing: 2,
    gifHeight: 2,
    backgroundOpacity: 0,
    lineOrder: "name-first",
    layout: "stack",
    boxFigure: "all",
    boxWidth: "full",
  };
  const paintedStyles = BOX_STYLE_IDS.filter((id) => BOX_STYLE_REGISTRY[id].painted);
  const roleShots = (scope: "message" | "chat"): OverlayShot[] => paintedStyles.map((id) => ({
    id: `roles-${scope}-${id}`,
    label: `${paintedStyleLabels[id]} · ${scope} scope`,
    theme: { ...shared, boxScope: scope, boxStyle: id },
  }));

  await captureOverlayShots(page, roleShots("message"), 4, path.join(shots, "roles.png"));
  await captureOverlayShots(page, roleShots("chat"), 4, path.join(shots, "roles-chat.png"));
});

async function captureOverlayShots(page: Page, items: readonly OverlayShot[], columns: number, outputPath: string): Promise<void> {
  await page.evaluate(({ items, columns, background }) => {
    document.querySelector("#role-channel-shot-sheet")?.remove();
    const sheet = document.createElement("main");
    sheet.id = "role-channel-shot-sheet";
    sheet.style.cssText = [
      "position:fixed", "z-index:2147483647", "top:0", "left:0", "display:grid", "align-content:start",
      `grid-template-columns:repeat(${columns},400px)`, "gap:12px", "width:max-content", "padding:0",
      `background:${background}`, "color:#fff", "font:12px Arial,sans-serif",
    ].join(";");
    for (const item of items) {
      const card = document.createElement("section");
      const showLabel = items.length > 1;
      card.id = `${item.id}-card`;
      card.style.cssText = `display:grid;grid-template-rows:${showLabel ? "20px " : ""}420px;gap:${showLabel ? "4px" : "0"};width:400px;height:${showLabel ? "444px" : "420px"};overflow:hidden`;
      const label = document.createElement("span");
      label.textContent = item.label;
      label.style.cssText = "color:#fff8ef;font:700 12px/18px Arial,sans-serif;text-shadow:0 1px 4px #202629";
      const frame = document.createElement("iframe");
      frame.id = item.id;
      frame.title = item.label;
      frame.style.cssText = "display:block;width:400px;height:2160px;border:0;background:transparent";
      frame.src = `${location.origin}/overlay#client=studio`;
      if (showLabel) card.appendChild(label);
      card.appendChild(frame);
      sheet.appendChild(card);
    }
    document.body.appendChild(sheet);
  }, { items, columns, background: screenshotBackground });

  for (const item of items) {
    const frame = page.frameLocator(`#${item.id}`);
    await frame.locator("#chat").waitFor({ timeout: 10_000 });
    await expect(frame.locator("#chat")).toHaveAttribute("data-layout", /^(stack|ticker)$/u, { timeout: 10_000 });
    const messageRows = frame.locator('.chat-line:not(.chat-box-frame)');
    const expectedRoleCount = item.theme.layout === "ticker" ? 1 : 10;
    await page.evaluate(({ id, theme, background }) => {
      const iframe = document.getElementById(id) as HTMLIFrameElement;
      const doc = iframe.contentDocument!;
      doc.documentElement.style.background = background;
      doc.body.style.background = background;
      iframe.contentWindow?.postMessage({ type: "chatwerk:studio-theme", theme }, "*");
      iframe.contentWindow?.postMessage({ type: "chatwerk:studio-scenario", scenario: "quiet", includeSharedChat: true }, "*");
    }, { id: item.id, theme: item.theme, background: screenshotBackground });
    await expect(messageRows).toHaveCount(expectedRoleCount, { timeout: 10_000 });
    await expect(frame.locator(".chat-role-channel")).toHaveCount(expectedRoleCount, { timeout: 10_000 });
    await expect(messageRows).toHaveCount(expectedRoleCount);
    if (item.theme.hideNames) {
      const sharedLine = frame.locator('.chat-line.chat-hide-names .chat-source-room:not([hidden])').locator("xpath=../..");
      await expect(sharedLine.locator(".chat-source-room")).toBeVisible();
      await expect(sharedLine).toContainText("via sample_partner_demo");
    }
    await frame.locator("#chat").evaluate((root, layout) => {
      const sampleRows = [...root.querySelectorAll<HTMLElement>(".chat-line:not(.chat-box-frame)")];
      if (layout === "ticker") {
        const row = sampleRows[0];
        row?.classList.add("ticker-static");
        const message = row?.querySelector<HTMLElement>(".chat-message");
        if (message) message.textContent = "A quiet hello to everyone.";
      } else {
        const labels = [
          ["broadcaster", "The room is ready."],
          ["moderator", "Keeping everyone together."],
          ["vip", "Good to see you."],
          ["subscriber", "Thanks for being here."],
          ["highlighted", "A message for the whole room."],
          ["everyone", "Welcome, everyone."],
        ] as const;
        const visible = labels.map(([role, text]) => {
          const row = sampleRows.find((candidate) => candidate.querySelector(`.chat-role-channel[data-role-channel="${role}"]`) &&
            (role !== "everyone" || (!candidate.classList.contains("chat-has-gif") && !candidate.querySelector(".chat-gif"))));
          if (!row) return null;
          const message = row.querySelector<HTMLElement>(".chat-message");
          if (message) message.textContent = text;
          return row;
        }).filter((row): row is HTMLElement => row !== null);
        for (const row of sampleRows) if (!visible.includes(row)) row.remove();
      }
      root.style.height = "420px";
    }, item.theme.layout);
    if (item.theme.layout !== "ticker") await expect(frame.locator(".chat-role-channel")).toHaveCount(6);
    if (item.theme.roleChannels && item.theme.layout === "stack" &&
      (item.theme.boxStyle === "katze" || item.theme.boxStyle === "tiefsee")) {
      const style = item.theme.boxStyle;
      const scope = item.theme.boxScope;
      const broadcaster = frame.locator('.chat-line:not(.chat-box-frame) .chat-role-channel[data-role-channel="broadcaster"]')
        .locator("xpath=../..");
      await expect(broadcaster).toBeVisible();
      const oneLine = await broadcaster.evaluate((row) => {
        const top = (selector: string): number => row.querySelector<HTMLElement>(selector)!.getClientRects()[0]!.top;
        return {
          display: getComputedStyle(row).display,
          channelTop: top(".chat-role-channel"),
          nameTop: top(".chat-name"),
          messageTop: top(".chat-message"),
          paddingRight: Number.parseFloat(getComputedStyle(row).paddingRight) || 0,
        };
      });
      expect(oneLine.display, `${style} ${scope} role text stays inline`).toBe("block");
      expect(Math.max(oneLine.channelTop, oneLine.nameTop, oneLine.messageTop) -
        Math.min(oneLine.channelTop, oneLine.nameTop, oneLine.messageTop), `${style} ${scope} single-line text shares a line`)
        .toBeLessThan(1.5);
      if (scope === "message") expect(oneLine.paddingRight, `${style} keeps its character column`).toBeGreaterThan(0);

      const characterFigure = BOX_STYLE_REGISTRY[style].figures?.find((item) => item.kind === "character");
      const characterAnchor = scope === "chat" ? characterFigure?.chatAnchor ?? characterFigure?.anchor : characterFigure?.anchor;
      expect(characterAnchor, `${style} registers a character anchor`).toBeTruthy();
      const figure = scope === "message"
        ? broadcaster.locator(`.chat-box-figure[data-anchor="${characterAnchor}"]`)
        : frame.locator(`.chat-box-frame[data-box-style="${style}"] .chat-box-figure[data-anchor="${characterAnchor}"]`);
      await expect(figure, `${style} ${scope} keeps its character figure`).toBeVisible();
      await broadcaster.locator(".chat-message").evaluate((message) => {
        message.textContent = "A painted role message wraps continuously beside the channel, badges and name. ".repeat(2);
      });
      const wrapped = await broadcaster.evaluate((row) => {
        const message = row.querySelector<HTMLElement>(".chat-message")!;
        const range = document.createRange();
        range.selectNodeContents(message);
        const rects = [...range.getClientRects()];
        return {
          rowLeft: row.getBoundingClientRect().left,
          paddingLeft: Number.parseFloat(getComputedStyle(row).paddingLeft) || 0,
          messageRects: rects.map((rect) => ({ left: rect.left, top: rect.top })),
        };
      });
      expect(new Set(wrapped.messageRects.map((rect) => rect.top)).size,
        `${style} ${scope} message wraps over several lines`).toBeGreaterThan(1);
      const continuedLineLeft = Math.min(...wrapped.messageRects
        .filter((rect) => rect.top > wrapped.messageRects[0]!.top + 0.5)
        .map((rect) => rect.left));
      expect(continuedLineLeft, `${style} ${scope} wrapped text returns to the figure-safe text inset`)
        .toBeCloseTo(wrapped.rowLeft + wrapped.paddingLeft, 0);
      await broadcaster.locator(".chat-message").evaluate((message) => { message.textContent = "The room is ready."; });
    }
    if (item.theme.roleChannels && item.theme.layout === "stack" && item.theme.boxScope === "message" &&
      item.theme.boxStyle === "astronaut") {
      const highlighted = frame.locator('.chat-line.chat-role-channels .chat-role-channel[data-role-channel="highlighted"]')
        .locator("xpath=../..");
      const accentTheme = { ...item.theme, boxAccentColor: "#ff0000" };
      await page.evaluate(({ id, theme }) => {
        const iframe = document.getElementById(id) as HTMLIFrameElement;
        iframe.contentWindow?.postMessage({ type: "chatwerk:studio-theme", theme }, "*");
      }, { id: item.id, theme: accentTheme });
      await expect.poll(() => highlighted.evaluate((row) => getComputedStyle(row, "::before").borderTopColor))
        .toBe("rgb(255, 0, 0)");
      await page.evaluate(({ id, theme }) => {
        const iframe = document.getElementById(id) as HTMLIFrameElement;
        iframe.contentWindow?.postMessage({ type: "chatwerk:studio-theme", theme }, "*");
      }, { id: item.id, theme: item.theme });
    }
    if (item.theme.lineOrder === "message-first") {
      const everyoneRow = frame.locator('.chat-line:not(.chat-has-gif) .chat-role-channel[data-role-channel="everyone"]').locator("xpath=../..");
      const messageLayout = await everyoneRow.evaluate((row) => {
        const message = row.querySelector<HTMLElement>(".chat-message")!;
        const metadata = row.querySelector<HTMLElement>(".chat-meta")!;
        return {
          messageTop: message.getClientRects()[0]?.top,
          metadataTop: metadata.getClientRects()[0]?.top,
          messageColor: getComputedStyle(message).color,
          channelColor: row.querySelector<HTMLElement>(".chat-role-channel")!.style.color,
        };
      });
      expect(messageLayout.metadataTop).toBeGreaterThan(messageLayout.messageTop!);
      expect(messageLayout.messageColor).toBe(messageLayout.channelColor);
    }
    if (item.theme.hideNames) {
      const moderator = frame.locator('.chat-line.chat-hide-names .chat-role-channel[data-role-channel="moderator"]').locator("xpath=../..");
      await expect.poll(() => moderator.evaluate((row) => {
        const role = row.querySelector<HTMLElement>(".chat-role-channel")!;
        const separator = row.querySelector<HTMLElement>(".chat-role-name-suffix")!;
        const message = row.querySelector<HTMLElement>(".chat-message")!;
        return role.textContent + separator.textContent + message.innerText;
      })).toBe("[Offizier]: Keeping everyone together.");
    }
    if (item.theme.layout === "ticker") {
      const sourceRoom = frame.locator(".chat-source-room:not([hidden])").first();
      if (await sourceRoom.count()) await expect.poll(() => sourceRoom.evaluate((element) => getComputedStyle(element).marginInlineEnd)).not.toBe("0px");
    }
    await frame.locator("body").evaluate(() => document.fonts.ready);
  }
  await page.waitForTimeout(250);
  if (items.length === 1) await page.locator(`#${items[0]!.id}-card`).screenshot({ path: outputPath });
  else await page.locator("#role-channel-shot-sheet").screenshot({ path: outputPath });
  await page.locator("#role-channel-shot-sheet").evaluate((sheet) => sheet.remove());
}
