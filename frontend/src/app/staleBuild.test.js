import { describe, test, expect, vi, beforeEach } from "vitest";
import { reloadOnceForUpdate } from "./staleBuild";

describe("rechargement pour une nouvelle version", () => {
  const reload = vi.fn();
  beforeEach(() => {
    sessionStorage.clear();
    reload.mockClear();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
  });

  test("recharge une fois, puis n'insiste pas pendant 30 s (jamais de boucle)", () => {
    expect(reloadOnceForUpdate()).toBe(true);
    expect(reloadOnceForUpdate()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
