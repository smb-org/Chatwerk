import { spawnSync } from "node:child_process";

const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const flagsOffEnv = { ...process.env, PLAYWRIGHT_PORT: "18535" };
delete flagsOffEnv.CHATWERK_TEST_FEATURES;

const flagsOff = process.env.CHATWERK_SKIP_FLAGS_OFF_E2E === "1" ? undefined : spawnSync(
  pnpm,
  ["exec", "playwright", "test", "--config=playwright.flags-off.config.ts"],
  { env: flagsOffEnv, stdio: "inherit" },
);
const normalEnv = { ...process.env, PLAYWRIGHT_PORT: process.env.PLAYWRIGHT_PORT ?? "17174" };
delete normalEnv.CHATWERK_TEST_FEATURES;
const normal = spawnSync(pnpm, ["exec", "playwright", "test", "--config=playwright.config.ts"], {
  env: normalEnv,
  stdio: "inherit",
});

const flagsOffFailed = Boolean(flagsOff && (flagsOff.error || flagsOff.status !== 0));
process.exitCode = flagsOffFailed || normal.error || normal.status !== 0 ? 1 : 0;
