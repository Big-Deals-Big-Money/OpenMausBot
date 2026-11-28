import { useEffect, useState } from "react";
import { Cpu, KeyRound, MemoryStick, Monitor, SlidersHorizontal } from "lucide-react";

import { writeComputerPanelView, type ComputerPanelView } from "@/lib/computer-panel-view";
import { t } from "@/lib/i18n";
import type { Place } from "@/lib/place";
import { placeHasIssue, worksOnSimpleLabel } from "@/lib/place-view";
import { useOwnerOrAdmin } from "@/lib/use-owner-or-admin";
import { api, type Bot } from "@/state/store";
import { BotAvatar } from "../Avatar";
import { useDesktopCapabilities } from "../DesktopCapabilities";
import { LocalComputerAutoWarning } from "../LocalComputerAutoWarning";
import { usePlaceViews } from "../PlaceChip";
import { screenFramePreview } from "../ScreenFrame";
import { CloudPreference } from "../bot-settings/AccessSection";
import type { BotPatch, useBotSettingsDerived } from "../bot-settings/useBotSettingsDerived";
import type { SimplePageId } from "./page-registry";
import { Card, ItemRow, NavRow, RadioRow, SwitchRow } from "./rows";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";

type Derived = ReturnType<typeof useBotSettingsDerived>;
type PlaceChoice = "auto" | Place | "off";

interface PlaceOption {
  value: PlaceChoice;
  label: string;
  hint?: string;
  disabled?: boolean;
}

const OFF_LABEL = () => t("place.off");
const DEFAULT_LOCAL_VM_CPUS = 1;
const DEFAULT_LOCAL_VM_MEMORY_GB = 2;
const MIN_LOCAL_VM_CPUS = 1;
const MAX_LOCAL_VM_CPUS = 64;
const MIN_LOCAL_VM_MEMORY_GB = 2;
const MAX_LOCAL_VM_MEMORY_GB = 128;

function LocalVmResourceInput({
  label,
  value,
  min,
  max,
  unit,
  disabled,
  onChange,
  onCommit,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  unit: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onCommit: () => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onCommit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className="h-8 w-16 rounded-lg border border-hairline bg-inset px-2 text-right text-[13px] text-ink outline-none focus:border-accent-border disabled:cursor-not-allowed disabled:opacity-50"
      />
      <span className="w-8 text-[12px] text-ink-secondary">{unit}</span>
    </span>
  );
}

export function LocalVmResourcesCard({ bot, patch }: { bot: Bot; patch: (patch: BotPatch) => void }) {
  const defaults = useStoreSelector((state) => ({
    cpus: state.config?.localVm?.cpus ?? DEFAULT_LOCAL_VM_CPUS,
    memoryGb: state.config?.localVm?.memoryGb ?? DEFAULT_LOCAL_VM_MEMORY_GB,
  }), sameFields);
  const resources = bot.localVmResources;
  const [cpus, setCpus] = useState(String(resources?.cpus ?? defaults.cpus));
  const [memoryGb, setMemoryGb] = useState(String(resources?.memoryGb ?? defaults.memoryGb));
  const [error, setError] = useState("");

  useEffect(() => {
    setCpus(String(resources?.cpus ?? defaults.cpus));
    setMemoryGb(String(resources?.memoryGb ?? defaults.memoryGb));
    setError("");
  }, [bot.id, defaults.cpus, defaults.memoryGb, resources?.cpus, resources?.memoryGb]);

  const commit = () => {
    if (!resources) return;
    const nextCpus = Number(cpus);
    const nextMemoryGb = Number(memoryGb);
    if (!Number.isInteger(nextCpus) || nextCpus < MIN_LOCAL_VM_CPUS || nextCpus > MAX_LOCAL_VM_CPUS ||
        !Number.isInteger(nextMemoryGb) || nextMemoryGb < MIN_LOCAL_VM_MEMORY_GB || nextMemoryGb > MAX_LOCAL_VM_MEMORY_GB) {
      setError(t("vm.resources.range"));
      return;
    }
    setError("");
    if (nextCpus !== resources.cpus || nextMemoryGb !== resources.memoryGb) {
      patch({ localVmResources: { cpus: nextCpus, memoryGb: nextMemoryGb } });
    }
  };

  const summary = t("vm.resources.summary", {
    cpus: resources?.cpus ?? defaults.cpus,
    memory: resources?.memoryGb ?? defaults.memoryGb,
  });

  return (
    <Card label={t("vm.resources.title")} anchor="resources">
      <SwitchRow
        data-panel-row="vm-resources-custom"
        icon={SlidersHorizontal}
        title={t("vm.resources.custom")}
        hint={resources ? t("vm.resources.customHint", { summary }) : t("vm.resources.defaultHint", { summary })}
        checked={Boolean(resources)}
        color={bot.color}
        onChange={() => patch({ localVmResources: resources ? null : { ...defaults } })}
      />
      <ItemRow data-panel-row="vm-resources-cpus" icon={Cpu} title={t("vm.resources.cpu")}>
        <LocalVmResourceInput
          label={t("vm.resources.cpu")}
          value={cpus}
          min={MIN_LOCAL_VM_CPUS}
          max={MAX_LOCAL_VM_CPUS}
          unit={t("vm.resources.cpusUnit")}
          disabled={!resources}
          onChange={(value) => { setCpus(value); setError(""); }}
          onCommit={commit}
        />
      </ItemRow>
      <ItemRow data-panel-row="vm-resources-memory" icon={MemoryStick} title={t("vm.resources.memory")}>
        <LocalVmResourceInput
          label={t("vm.resources.memory")}
          value={memoryGb}
          min={MIN_LOCAL_VM_MEMORY_GB}
          max={MAX_LOCAL_VM_MEMORY_GB}
          unit={t("vm.resources.gb")}
          disabled={!resources}
          onChange={(value) => { setMemoryGb(value); setError(""); }}
          onCommit={commit}
        />
      </ItemRow>
      {error && <div role="alert" className="px-3.5 py-2 text-[12px] leading-4 text-danger">{error}</div>}
    </Card>
  );
}

export function useOpenComputer(bot: Pick<Bot, "id">) {
  const dispatch = useStoreDispatch();
  return (view: ComputerPanelView = "computer") => {
    writeComputerPanelView(bot.id, view);
    dispatch({ type: "toggleSettings", open: false });
    dispatch({ type: "toggleComputer", open: true });
  };
}

/** How many sites the bot's own browser is signed in to; null until read, and never asked for by a non-owner. */
function useSignedInCount(bot: Pick<Bot, "id">, enabled: boolean): number | null {
  const [count, setCount] = useState<{ botId: string; count: number } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void api(`/api/browser-sites?bot=${encodeURIComponent(bot.id)}`)
      .then((answer: { sites?: unknown[] }) => { if (!cancelled) setCount({ botId: bot.id, count: answer.sites?.length ?? 0 }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [bot.id, enabled]);
  return count?.botId === bot.id ? count.count : null;
}

function usePlaceChoices(bot: Bot) {
  const state = useStoreSelector((s) => ({ config: s.config }), sameFields);
  const { capabilities } = useDesktopCapabilities();
  const platform = capabilities.host?.platform ?? "other";
  const placeViews = usePlaceViews(bot);
  const current: PlaceChoice = bot.computer ?? "auto";
  const myChrome = state.config?.browserEngine?.myChrome === true
    && (state.config?.browserProfiles ?? []).some((profile) => profile.id === bot.browserProfile && profile.browser === "chrome");
  const placeLabel = (place: Place) => (place === "browser" && myChrome ? t("settings.profiles.myChrome") : worksOnSimpleLabel(place, platform));
  const choice = (place: Place): PlaceOption => {
    const { view, reachable } = placeViews[place];
    return { value: place, label: placeLabel(place), disabled: !reachable, hint: !reachable || placeHasIssue(view) ? view.line : undefined };
  };
  const options: PlaceOption[] = [
    { value: "auto", label: t("computer.simple.dest.letItChoose") },
    ...(placeViews.local.policy ? [choice("local")] : []),
    ...(placeViews.browser.policy || current === "browser" ? [choice("browser")] : []),
    ...(placeViews.cloud.policy ? [choice("cloud")] : []),
    // Offered as in the Screen panel and the composer, so a bot can be kept on the private desktop from here too.
    ...(placeViews.vm.policy || current === "vm" ? [choice("vm")] : []),
    ...(current === "off" ? [{ value: current, label: OFF_LABEL(), disabled: true }] : []),
  ];
  const liveSurface = bot.tasks?.find((task) => task.threadId === bot.threadId)?.surface;
  const usingNow = liveSurface && liveSurface !== current ? placeLabel(liveSurface) : null;
  const currentLabel = options.find((option) => option.value === current)?.label
    ?? (current === "auto" || current === "off" ? undefined : placeLabel(current));
  return { options, current, currentLabel, usingNow };
}

export function WherePage({ bot, derived }: { bot: Bot; derived: Derived }) {
  const dispatch = useStoreDispatch();
  const { options, current, usingNow } = usePlaceChoices(bot);
  const [localAutoWarning, setLocalAutoWarning] = useState<{ botId: string; patch: BotPatch } | null>(null);
  const { patch, approvalMode } = derived;
  const choosePlace = (value: PlaceChoice) => {
    if (value === current || value === "off") return;
    if (value === "local" && approvalMode === "auto") {
      setLocalAutoWarning({ botId: bot.id, patch: { computer: "local", acknowledgeLocalAuto: true } });
      return;
    }
    patch(value === "browser" ? { computer: "browser", browser: true } : { computer: value === "auto" ? null : value });
  };

  return (
    <>
      <Card>
        <div role="radiogroup" aria-label={t("computer.simple.whereWorks", { name: bot.name })} className="flex flex-col divide-y divide-ink/[0.05]">
          {options.map((option) => (
            <RadioRow
              key={option.value}
              data-panel-choice={option.value}
              title={option.label}
              hint={option.hint}
              checked={current === option.value}
              disabled={option.disabled}
              onClick={() => choosePlace(option.value)}
            />
          ))}
        </div>
      </Card>
      <CloudPreference bot={bot} patch={patch} />
      {usingNow && <p data-panel-using-now className="mx-1 text-[13px] text-ink-secondary">{t("computer.simple.usingNow", { place: usingNow })}</p>}
      <LocalComputerAutoWarning
        open={localAutoWarning !== null}
        onCancel={() => setLocalAutoWarning(null)}
        onConfirm={() => {
          const target = localAutoWarning;
          setLocalAutoWarning(null);
          if (!target) return;
          dispatch({ type: "updateBot", botId: target.botId, patch: target.patch });
        }}
      />
    </>
  );
}

export function ComputerTab({ bot, derived, onOpen }: { bot: Bot; derived: Derived; onOpen: (page: SimplePageId) => void }) {
  const openComputer = useOpenComputer(bot);
  const ownerOrAdmin = useOwnerOrAdmin();
  const { browserEnabled } = derived;
  const signedIn = useSignedInCount(bot, browserEnabled && bot.computer !== "off" && ownerOrAdmin !== false);
  const { currentLabel, usingNow } = usePlaceChoices(bot);
  const screenOf = t("computer.screenOf", { name: bot.name });
  const perBotLocalVm = useStoreSelector((state) => state.config?.localVm?.mode === "per-bot");

  const screen = [...bot.messages].reverse().find((message) => message.kind === "screen" && (message.hasImage || message.png));
  const screenSrc = screen ? screenFramePreview({ threadId: bot.threadId, messageId: screen.id }, screen.mime).src : null;

  return (
    <div data-panel-tabpanel="computer">
      <button
        type="button"
        data-panel-action="open-computer"
        aria-label={`${t("place.action.watch")}: ${screenOf}`}
        onClick={() => openComputer()}
        className="group relative mt-2.5 flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl bg-composer ring-1 ring-inset ring-ink/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-border"
      >
        {screenSrc ? (
          <img src={screenSrc} alt="" className="absolute inset-0 size-full object-cover" />
        ) : bot.busy ? (
          <>
            <span className="opacity-55"><BotAvatar bot={bot} size={52} animated={false} /></span>
            <span className="max-w-[80%] text-center text-[13px] text-ink-secondary">{t("botPanel.screen.working")}</span>
          </>
        ) : (
          <>
            <span className="opacity-60"><BotAvatar bot={bot} size={44} state="sleeping" animated={false} /></span>
            <span className="max-w-[80%] text-center text-[13px] font-medium text-ink">{t("botPanel.screen.resting")}</span>
          </>
        )}
        <span
          aria-hidden="true"
          className="absolute bottom-2.5 right-2.5 flex h-7 items-center gap-1.5 rounded-full border border-ink/10 bg-panel/80 px-2.5 text-[12px] text-ink opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 touch:opacity-100"
        >
          <Monitor size={13} aria-hidden="true" />
          {t("place.action.watch")}
        </span>
      </button>
      <div className="mt-3 text-center text-[13px] text-ink-tertiary">{screenOf}</div>

      <Card anchor="where">
        <NavRow
          data-panel-page="where"
          icon={Monitor}
          title={t("computer.simple.whereWorks", { name: bot.name })}
          hint={usingNow ? t("computer.simple.usingNow", { place: usingNow }) : undefined}
          value={currentLabel}
          onClick={() => onOpen("where")}
        />
        <NavRow
          data-panel-page="browser"
          icon={KeyRound}
          title={t("settings.sites.title")}
          value={signedIn ?? undefined}
          onClick={() => onOpen("browser")}
        />
      </Card>
      {perBotLocalVm && <LocalVmResourcesCard bot={bot} patch={derived.patch} />}
    </div>
  );
}
