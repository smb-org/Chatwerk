import { describe, expect, it } from "vitest";
import { boxStyleChangePatch, DEFAULTS, rolePrefixPresetPatch, validateTheme } from "../../src/shared/theme";

describe("role prefix fill on box style pick", () => {
  it("fills empty names with the preset of the style category and leaves on/off alone", () => {
    const patch = boxStyleChangePatch(DEFAULTS, "neon", "de");
    expect(patch).toMatchObject({ roleChannelBroadcasterName: "Kapitän", roleChannelEveryoneName: "Funk", roleChannelHighlightedColor: "#FF5A5A" });
    expect(patch).not.toHaveProperty("roleChannels");
    expect(boxStyleChangePatch(DEFAULTS, "runenstein", "en")).toMatchObject({ roleChannelEveryoneName: "Taproom" });
    expect(boxStyleChangePatch(DEFAULTS, "pixel", "en")).toMatchObject({ roleChannelEveryoneName: "Lobby" });
    for (const id of ["kante", "custom", "none", "katze"] as const) {
      expect(boxStyleChangePatch(DEFAULTS, id, "de")).toMatchObject({ roleChannelEveryoneName: "Chat" });
    }
  });

  it("replaces preset names in either language and keeps hand-typed ones", () => {
    const theme = validateTheme({
      ...DEFAULTS,
      roleChannels: true,
      roleChannelModeratorName: "Raid Team",
      roleChannelModeratorColor: "#123456",
      roleChannelVipName: "Party",
      roleChannelSubscriberName: "Crew",
    });
    const patch = boxStyleChangePatch(theme, "pixel", "de");
    expect(patch).not.toHaveProperty("roleChannelModeratorName");
    expect(patch).not.toHaveProperty("roleChannelModeratorColor");
    expect(patch).toMatchObject({ roleChannelVipName: "Highscore", roleChannelSubscriberName: "Team" });
    expect(patch).not.toHaveProperty("roleChannels");
  });

  it("changes nothing without a language and fills all six roles from a preset", () => {
    expect(boxStyleChangePatch(DEFAULTS, "neon")).not.toHaveProperty("roleChannelEveryoneName");
    expect(Object.keys(rolePrefixPresetPatch("wow", "en"))).toHaveLength(12);
    expect(rolePrefixPresetPatch("wow", "en")).toMatchObject({ roleChannelEveryoneName: "General", roleChannelEveryoneColor: "#FFC0C0" });
  });
});
