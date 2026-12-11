import { Platform } from "react-native";

interface PageElement {
  getAttribute(name: string): string | null;
  querySelectorAll(selector: string): ArrayLike<PageElement>;
  readonly style: Record<CollapsedProperty, string>;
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

type CollapsedProperty = "height" | "minHeight" | "overflow" | "borderBottomWidth";

const COLLAPSED: Record<CollapsedProperty, string> = {
  height: "0px",
  minHeight: "0px",
  overflow: "hidden",
  borderBottomWidth: "0px",
};

function setCollapsed(row: PageElement, collapsed: boolean) {
  for (const property of Object.keys(COLLAPSED) as CollapsedProperty[]) {
    row.style[property] = collapsed ? COLLAPSED[property] : "";
  }
}

const TAB_ROW = '[data-testid="workspace-tabs-row"]';
const TAB_PREFIX = "workspace-tab-";
const NOT_A_TAB = ["context-", "menu-", "modified-", "rename-modal-", "tooltip-", "switcher-", "drag-ghost", "close-", "new-", "navigate-", "target-"];

function tabCount(row: PageElement): number {
  const ids = new Set<string>();
  for (const element of Array.from(row.querySelectorAll(`[data-testid^="${TAB_PREFIX}"]`))) {
    const id = element.getAttribute("data-testid")!.slice(TAB_PREFIX.length);
    if (!NOT_A_TAB.some((prefix) => id.startsWith(prefix))) ids.add(id);
  }
  return ids.size;
}

/** Hides a pane's tab bar while that pane holds a single tab. */
export function hideSingleTabBar(): () => void {
  if (Platform.OS !== "web") return () => {};

  const hidden = new Set<PageElement>();
  let frame: number | null = null;

  const update = () => {
    frame = null;
    const rows = Array.from(document.querySelectorAll(TAB_ROW));
    for (const row of hidden) if (!rows.includes(row)) hidden.delete(row);
    for (const row of rows) {
      if (tabCount(row) <= 1) {
        setCollapsed(row, true);
        hidden.add(row);
      } else if (hidden.delete(row)) {
        setCollapsed(row, false);
      }
    }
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
    for (const row of hidden) setCollapsed(row, false);
    hidden.clear();
  };
}
