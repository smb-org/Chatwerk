import { isAllowedImageUrl } from "../shared/hosts";

export interface TwitchGif {
  start: number;
  end: number;
  name: string;
  url: string;
}

/** Parse the Twitch `gifs` tag while keeping the supplied image URL unchanged. */
export function parseTwitchGifs(value: string | undefined, text: string, allowSampleAsset = false): TwitchGif[] {
  if (!value || !text) return [];

  const offsets = [0];
  let utf16Offset = 0;
  for (const character of text) {
    utf16Offset += character.length;
    offsets.push(utf16Offset);
  }

  const candidates: TwitchGif[] = [];
  for (const entry of value.split(/,(?=\d+-\d+\|)/u)) {
    const match = /^(\d+)-(\d+)\|([^|]+)\|([\s\S]+)$/u.exec(entry);
    if (!match) continue;

    const start = Number(match[1]);
    const end = Number(match[2]);
    const url = match[4]!;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start ||
      end + 1 >= offsets.length || !isValidGifUrl(url, allowSampleAsset)) continue;

    const startOffset = offsets[start]!;
    const endExclusive = offsets[end + 1]!;
    candidates.push({ start, end, name: text.slice(startOffset, endExclusive), url });
  }

  const overlapping = new Set<TwitchGif>();
  for (let first = 0; first < candidates.length; first += 1) {
    const left = candidates[first]!;
    for (let second = first + 1; second < candidates.length; second += 1) {
      const right = candidates[second]!;
      if (left.start < right.end + 1 && right.start < left.end + 1) {
        overlapping.add(left);
        overlapping.add(right);
      }
    }
  }

  return candidates
    .filter((gif) => !overlapping.has(gif))
    .sort((left, right) => left.start - right.start)
    .map(({ start, end, name, url }) => ({ start, end, name, url }));
}

function isValidGifUrl(value: string, allowSampleAsset: boolean): boolean {
  if (allowSampleAsset && value.startsWith("/") && isAllowedImageUrl(value)) return true;
  if (!/^https:\/\//iu.test(value)) return false;

  const authority = /^https:\/\/([^/?#]*)/iu.exec(value)?.[1];
  if (!authority || authority.includes("@") || /:\d*$/u.test(authority)) return false;

  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && url.username === "" && url.password === "" && url.port === "" &&
      (hostname === "giphy.com" || hostname.endsWith(".giphy.com"));
  } catch {
    return false;
  }
}
