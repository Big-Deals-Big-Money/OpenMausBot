import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

let home: string | undefined;

async function freshStore() {
  home = mkdtempSync(join(tmpdir(), "omb-local-vm-resources-"));
  vi.resetModules();
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  const { Store } = await import("./store.ts");
  return new Store(() => ({ instanceId: "claude", model: "fixture-model" }));
}

afterEach(async () => {
  if (!home) return;
  const { closeMessageDb } = await import("./message-db.ts");
  closeMessageDb();
  vi.unstubAllEnvs();
  rmSync(home, { recursive: true, force: true });
  home = undefined;
});

describe("per-bot Local VM resource persistence", () => {
  it("keeps a bot's override across a server restart and clears back to inherited defaults", async () => {
    const store = await freshStore();
    const bot = store.createBot({}, { seedMessages: false });
    store.patchBot(bot.id, { localVmResources: { cpus: 4, memoryGb: 8 } });

    const { Store } = await import("./store.ts");
    const restarted = new Store(() => ({ instanceId: "claude", model: "fixture-model" }));
    expect(restarted.bot(bot.id)?.localVmResources).toEqual({ cpus: 4, memoryGb: 8 });

    restarted.patchBot(bot.id, { localVmResources: undefined });
    const restartedAgain = new Store(() => ({ instanceId: "claude", model: "fixture-model" }));
    expect(restartedAgain.bot(bot.id)?.localVmResources).toBeUndefined();
  });
});
