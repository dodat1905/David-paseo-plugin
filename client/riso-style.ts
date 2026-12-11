import { Platform } from "react-native";

interface PageElement {
  readonly parentElement: PageElement | null;
  readonly childElementCount: number;
  readonly textContent: string | null;
  readonly dataset: Record<string, string | undefined>;
  querySelector(selector: string): PageElement | null;
  querySelectorAll(selector: string): ArrayLike<PageElement>;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  appendChild(child: PageElement): void;
  remove(): void;
}

interface RuleLike {
  readonly type: number;
  readonly selectorText?: string;
  readonly style?: Record<string, string>;
  readonly cssRules?: ArrayLike<RuleLike>;
}

interface SheetLike {
  readonly ownerNode: unknown;
  readonly cssRules: ArrayLike<RuleLike>;
}

declare const document: {
  readonly styleSheets: ArrayLike<SheetLike>;
  readonly documentElement: PageElement;
  readonly head: PageElement;
  readonly body: PageElement;
  createElement(tag: "style"): PageElement & { textContent: string | null };
  querySelector(selector: string): PageElement | null;
  querySelectorAll(selector: string): ArrayLike<PageElement>;
};

declare const window: {
  getComputedStyle(element: PageElement): { backgroundColor: string; borderTopWidth: string };
  setTimeout(callback: () => void, ms: number): number;
  clearTimeout(id: number): void;
};

declare const MutationObserver: new (callback: () => void) => {
  observe(
    target: PageElement,
    options: { childList: boolean; subtree: boolean; attributes: boolean; attributeFilter: string[] },
  ): void;
  disconnect(): void;
};

const MODES = {
  light: "rgb(246, 240, 227)",
  night: "rgb(27, 33, 69)",
} as const;

const CORNERS = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"] as const;
const CORNER_CSS: Record<(typeof CORNERS)[number], string> = {
  TopLeft: "top-left",
  TopRight: "top-right",
  BottomRight: "bottom-right",
  BottomLeft: "bottom-left",
};

function bbOverrides(style: Record<string, string>): string[] {
  const out: string[] = [];
  for (const corner of CORNERS) {
    const radius = parseFloat(style[`border${corner}Radius`] ?? "");
    if (radius >= 7 && radius <= 24) out.push(`border-${CORNER_CSS[corner]}-radius: 6px !important;`);
  }
  const shadow = style.boxShadow ?? "";
  if (shadow && shadow !== "none" && /rgba\(0, ?0, ?0/.test(shadow)) {
    const blur = parseFloat(shadow.split(/\)\s*/)[1]?.split(" ")[2] ?? "0");
    out.push(blur > 4 ? "box-shadow: var(--riso-pop) !important;" : "box-shadow: none !important;");
  }
  return out;
}

const ROWS = '[data-testid^="sidebar-workspace-row-"]';

const CSS = `
html[data-riso="light"] { --riso-ink: #1d2752; --riso-frame: #23305e; --riso-seam: #23305e40; --riso-pop: 4px 4px 0 0 #23305e40; }
html[data-riso="night"] { --riso-ink: #f4ebd7; --riso-frame: #f4ebd7a6; --riso-seam: #f4ebd740; --riso-pop: 4px 4px 0 0 #f4ebd733; }
html[data-riso] body {
  -webkit-font-smoothing: auto !important;
  -moz-osx-font-smoothing: auto !important;
}
html[data-riso] [data-riso-part="row-title"] {
  color: var(--riso-ink) !important;
  opacity: 1 !important;
}
html[data-riso] [data-riso-selected] {
  box-shadow: inset 0 0 0 1.5px var(--riso-frame) !important;
  border-radius: 6px !important;
}
html[data-riso] [data-riso-part="composer"] {
  border: 2px solid var(--riso-frame) !important;
  border-radius: 6px !important;
  box-shadow: none !important;
}
html[data-riso] [data-testid="user-message"] > div > div:first-child {
  border: 1.5px solid var(--riso-frame) !important;
  border-radius: 6px !important;
}
`;

function tag() {
  const root = document.documentElement;
  let node: PageElement | null = document.body;
  let color = "";
  for (let depth = 0; node && depth < 12; depth++) {
    const background = window.getComputedStyle(node).backgroundColor;
    if (background && background !== "rgba(0, 0, 0, 0)" && background !== "transparent") {
      color = background;
      break;
    }
    node = node.querySelector(":scope > div");
  }
  const mode = (Object.keys(MODES) as (keyof typeof MODES)[]).find((key) => MODES[key] === color);
  if (!mode) {
    delete root.dataset.riso;
    return;
  }
  if (root.dataset.riso !== mode) root.dataset.riso = mode;

  for (const row of Array.from(document.querySelectorAll(ROWS))) {
    const selected = window.getComputedStyle(row).backgroundColor === MODES[mode];
    if (selected) row.setAttribute("data-riso-selected", "");
    else row.removeAttribute("data-riso-selected");
    const title = Array.from(row.querySelectorAll("div, span")).find(
      (node) => node.childElementCount === 0 && (node.textContent ?? "").trim() !== "",
    );
    if (title && title.dataset.risoPart !== "row-title") title.setAttribute("data-riso-part", "row-title");
  }

  for (const attach of Array.from(document.querySelectorAll('[data-testid="message-input-attach-button"]'))) {
    let node = attach.parentElement;
    while (node && window.getComputedStyle(node).borderTopWidth === "0px") node = node.parentElement;
    if (node && node.dataset.risoPart !== "composer") node.setAttribute("data-riso-part", "composer");
  }

  const anchors = document.querySelectorAll(
    '[data-testid="sidebar-display-preferences-menu"], [data-testid="sidebar-pinned-section-header"]',
  );
  for (const anchor of Array.from(anchors)) {
    let scope: PageElement | null = anchor;
    for (let level = 0; scope && level < 4; level++) {
      const leaf = Array.from(scope.querySelectorAll("div")).find(
        (node) => node.childElementCount === 0 && (node.textContent ?? "").trim() !== "",
      );
      if (leaf) {
        if (leaf.dataset.risoPart !== "label") leaf.setAttribute("data-riso-part", "label");
        break;
      }
      scope = scope.parentElement;
    }
  }
}

export function bbStyle(): () => void {
  if (Platform.OS !== "web") return () => {};

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const converted = document.createElement("style");
  document.head.appendChild(converted);
  const seen = new Map<SheetLike, number>();
  const extra: string[] = [];

  const collect = (rules: ArrayLike<RuleLike>, from: number) => {
    for (let index = from; index < rules.length; index++) {
      const rule = rules[index]!;
      if (rule.cssRules && rule.type !== 1) collect(rule.cssRules, 0);
      if (rule.type !== 1 || !rule.selectorText || !rule.style) continue;
      if (rule.selectorText.includes("data-riso")) continue;
      const overrides = bbOverrides(rule.style);
      if (!overrides.length) continue;
      const scoped = rule.selectorText
        .split(",")
        .map((part) => `html[data-riso] ${part.trim()}`)
        .join(", ");
      extra.push(`${scoped} { ${overrides.join(" ")} }`);
    }
  };

  const convert = () => {
    const before = extra.length;
    for (const sheet of Array.from(document.styleSheets)) {
      if (sheet.ownerNode === style || sheet.ownerNode === converted) continue;
      let rules: ArrayLike<RuleLike>;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      const done = seen.get(sheet) ?? 0;
      if (rules.length === done) continue;
      collect(rules, rules.length < done ? 0 : done);
      seen.set(sheet, rules.length);
    }
    if (extra.length !== before) converted.textContent = extra.join("\n");
  };

  let frame: number | null = null;
  const schedule = () => {
    if (frame === null)
      frame = window.setTimeout(() => {
        frame = null;
        convert();
        tag();
      }, 60);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  schedule();

  return () => {
    observer.disconnect();
    if (frame !== null) window.clearTimeout(frame);
    style.remove();
    converted.remove();
    delete document.documentElement.dataset.riso;
    for (const element of Array.from(document.querySelectorAll("[data-riso-part], [data-riso-selected]"))) {
      element.removeAttribute("data-riso-part");
      element.removeAttribute("data-riso-selected");
    }
  };
}
