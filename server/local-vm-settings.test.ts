import { describe, expect, it } from "vitest";

import {
  DEFAULT_LOCAL_VM_RESOURCES,
  localVmResourceOverridesSchema,
  localVmResources,
} from "./local-vm-settings.ts";

describe("Local VM resources", () => {
  it("uses 1 CPU and 2 GB by default", () => {
    expect(DEFAULT_LOCAL_VM_RESOURCES).toEqual({ cpus: 1, memoryGb: 2 });
    expect(localVmResources({})).toEqual({ cpus: 1, memoryGb: 2 });
  });

  it("lets a bot override app-wide limits", () => {
    const cfg = { localVm: { cpus: 2, memoryGb: 4 } };
    expect(localVmResources(cfg)).toEqual({ cpus: 2, memoryGb: 4 });
    expect(localVmResources(cfg, { localVmResources: { cpus: 6, memoryGb: 12 } })).toEqual({
      cpus: 6,
      memoryGb: 12,
    });
  });

  it("accepts only complete, bounded per-bot limits", () => {
    expect(localVmResourceOverridesSchema.safeParse({ cpus: 1, memoryGb: 2 }).success).toBe(true);
    expect(localVmResourceOverridesSchema.safeParse({ cpus: 64, memoryGb: 128 }).success).toBe(true);
    for (const value of [
      { cpus: 0, memoryGb: 2 },
      { cpus: 1, memoryGb: 1 },
      { cpus: 2 },
      { cpus: 2, memoryGb: 4, extra: true },
    ]) {
      expect(localVmResourceOverridesSchema.safeParse(value).success).toBe(false);
    }
  });
});
