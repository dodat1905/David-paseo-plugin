import { Platform } from "react-native";

interface PageElement {
  readonly parentElement: PageElement | null;
  readonly nextElementSibling: PageElement | null;
  getAttribute(name: string): string | null;
  querySelector(selector: string): PageElement | null;
  querySelectorAll(selector: string): ArrayLike<PageElement>;
  readonly style: { display: string };
}

interface PageObserver {
  observe(target: PageElement, options: { childList: boolean; subtree: boolean }): void;
  disconnect(): void;
}

declare const document: {
  readonly body: PageElement;
  querySelectorAll(selector: string): ArrayLike<PageElement>;
};

declare const window: {
  requestAnimationFrame(callback: () => void): number;
  cancelAnimationFrame(id: number): void;
};

declare const MutationObserver: new (callback: () => void) => PageObserver;

const PILL = '[data-testid="subagents-track-header"]';
const SEGMENT = '[data-testid^="subagents-track-header-segment-"]';
const PANEL = '[data-testid="subagents-track-header-panel"]';
const ROW_PREFIX = "subagents-track-row-";
const ARCHIVE_FINISHED = '[data-testid="subagents-track-archive-finished"]';
const RUNNING_MARK = '[data-testid="status-ring"]';

function isRunning(element: PageElement): boolean {
  return element.querySelector(RUNNING_MARK) !== null;
}

function subagentRows(panel: PageElement): PageElement[] {
  return Array.from(panel.querySelectorAll(`[data-testid^="${ROW_PREFIX}"]`)).filter(
    (row) => !row.getAttribute("data-testid")!.startsWith(`${ROW_PREFIX}facts-`),
  );
}

/** Shows only running subagents: the Subagents pill hides while none run, and its panel lists running ones only. */
export function showOnlyRunningSubagents(): () => void {
  if (Platform.OS !== "web") return () => {};

  let hidden = new Set<PageElement>();
  let frame: number | null = null;

  const update = () => {
    frame = null;
    const next = new Set<PageElement>();

    for (const pill of Array.from(document.querySelectorAll(PILL))) {
      const segments = Array.from(pill.querySelectorAll(SEGMENT));
      if (!segments.some(isRunning)) next.add(pill);
      else for (const segment of segments) if (!isRunning(segment)) next.add(segment);
    }

    for (const panel of Array.from(document.querySelectorAll(PANEL))) {
      for (const row of subagentRows(panel)) if (!isRunning(row)) next.add(row.parentElement ?? row);
      for (const action of Array.from(panel.querySelectorAll(ARCHIVE_FINISHED))) {
        const wrapper = action.parentElement ?? action;
        next.add(wrapper);
        if (wrapper.nextElementSibling) next.add(wrapper.nextElementSibling);
      }
    }

    for (const element of hidden) if (!next.has(element)) element.style.display = "";
    for (const element of next) if (element.style.display !== "none") element.style.display = "none";
    hidden = next;
  };

  const schedule = () => {
    if (frame === null) frame = window.requestAnimationFrame(update);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });
  schedule();

  return () => {
    observer.disconnect();
    if (frame !== null) window.cancelAnimationFrame(frame);
    for (const element of hidden) element.style.display = "";
    hidden.clear();
  };
}
