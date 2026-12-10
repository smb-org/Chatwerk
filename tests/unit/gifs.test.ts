import { describe, expect, it } from "vitest";
import { parseTwitchGifs } from "../../src/renderer/gifs";

const gif = (start: number, end: number, id = "gif-id", url = "https://media4.giphy.com/media/gif-id/giphy.gif") =>
  `${start}-${end}|${id}|${url}`;

describe("Twitch GIF tags", () => {
  it("parses a GIF range and retains its exact URL and replaced text", () => {
    expect(parseTwitchGifs(gif(6, 8), "hello GIF!"))
      .toEqual([{ start: 6, end: 8, name: "GIF", url: "https://media4.giphy.com/media/gif-id/giphy.gif" }]);
  });

  it("parses several entries and preserves commas and equals signs in URLs", () => {
    const firstUrl = "https://media4.giphy.com/media/first.gif?cid=a,b&ep=v1_gifs&rid=x.gif";
    const secondUrl = "https://giphy.com/media/second.gif?x=1";
    expect(parseTwitchGifs(`${gif(0, 1, "one", firstUrl)},${gif(3, 4, "two", secondUrl)}`, "ab cd"))
      .toEqual([
        { start: 0, end: 1, name: "ab", url: firstUrl },
        { start: 3, end: 4, name: "cd", url: secondUrl },
      ]);
  });

  it("counts emoji before a GIF as one position, like Twitch emote ranges", () => {
    expect(parseTwitchGifs(gif(2, 4), "😀 GIF now")).toMatchObject([{ start: 2, end: 4, name: "GIF" }]);
  });

  it.each([
    "https://evil.example/giphy.gif",
    "http://media4.giphy.com/giphy.gif",
    "https://giphy.com.evil.tld/giphy.gif",
    "https://evilgiphy.com/giphy.gif",
    "https://user@media4.giphy.com/giphy.gif",
    "https://media4.giphy.com:443/giphy.gif",
  ])("rejects unsafe GIF URL %s", (url) => {
    expect(parseTwitchGifs(gif(0, 2, "id", url), "GIF")).toEqual([]);
  });

  it("ignores malformed and out-of-range entries while keeping valid neighbors", () => {
    expect(parseTwitchGifs(`broken,${gif(8, 10)},${gif(3, 2, "reverse")}`, "GIF"))
      .toEqual([]);
    expect(parseTwitchGifs(`broken,${gif(0, 2)}`, "GIF"))
      .toEqual([{ start: 0, end: 2, name: "GIF", url: "https://media4.giphy.com/media/gif-id/giphy.gif" }]);
  });

  it("ignores every entry involved in an overlap", () => {
    expect(parseTwitchGifs(`${gif(0, 3, "first")},${gif(3, 5, "second")}`, "abcdef"))
      .toEqual([]);
  });

  it("permits bundled same-origin sample assets only for marked sample messages", () => {
    const value = gif(0, 2, "sample", "/assets/samples/twitch-emote.svg");
    expect(parseTwitchGifs(value, "GIF")).toEqual([]);
    expect(parseTwitchGifs(value, "GIF", true)).toEqual([
      { start: 0, end: 2, name: "GIF", url: "/assets/samples/twitch-emote.svg" },
    ]);
  });
});
