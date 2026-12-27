import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appUrl, shareUrl } from "../../src/server/app-url";

let sent: Record<string, string> = {};
vi.mock("next/headers", () => ({ headers: async () => new Headers(sent) }));

describe("public links", () => {
  beforeEach(() => {
    sent = { host: "localhost:3000" };
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("prefers the configured public origin", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://giapha.example/");
    expect(await shareUrl()).toBe("https://giapha.example");
  });
  it("uses the Vercel production domain over a localhost setting", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "giapha.example");
    expect(await shareUrl()).toBe("https://giapha.example");
  });
  it("uses the browsed address for shared links but not emailed ones", async () => {
    sent = {
      host: "localhost:3000",
      "x-forwarded-host": "giapha.example",
      "x-forwarded-proto": "https",
    };
    expect(await shareUrl()).toBe("https://giapha.example");
    expect(appUrl()).toBe("http://localhost:3000");
  });
  it("stays on localhost in local development", async () => {
    expect(await shareUrl()).toBe("http://localhost:3000");
  });
});
