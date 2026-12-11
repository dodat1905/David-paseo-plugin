import { Platform } from "react-native";

interface PageElement {
  readonly dataset: Record<string, string | undefined>;
  textContent: string | null;
  innerHTML: string;
  className: string;
  title: string;
  type: string;
  querySelector(selector: string): PageElement | null;
  appendChild(child: PageElement): void;
  remove(): void;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  hasAttribute(name: string): boolean;
  addEventListener(name: string, listener: (event: { stopPropagation(): void; preventDefault(): void }) => void): void;
}

interface PageObserver {
  observe(target: PageElement, options: { childList: boolean; subtree: boolean }): void;
  disconnect(): void;
}

declare const document: {
  readonly body: PageElement;
  readonly head: PageElement;
  createElement(tag: string): PageElement;
  querySelectorAll(selector: string): ArrayLike<PageElement>;
};

declare const window: {
  requestAnimationFrame(callback: () => void): number;
  cancelAnimationFrame(id: number): void;
  setTimeout(callback: () => void, ms: number): number;
};

declare const navigator: { clipboard: { writeText(text: string): Promise<void> } };

declare const MutationObserver: new (callback: () => void) => PageObserver;

const BLOCK = '[data-pmono][data-paseo-markdown-tag="pre"]';
const CODE = '[data-paseo-markdown-tag="code"]';
const TOOLS = "dpp-code-tools";
const WRAPPED = "data-dpp-wrapped";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

const icon = (paths: string) =>
  `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const WRAP_ICON = icon('<path d="M3 6h18"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><path d="m16 16-2 2 2 2"/><path d="M3 18h7"/>');
const COPY_ICON = icon('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>');
const DONE_ICON = icon('<path d="M20 6 9 17l-5-5"/>');

const CSS = `
${BLOCK} {
  position: relative !important;
  margin-top: 8px !important;
  margin-bottom: 8px !important;
  border-width: 1px !important;
  border-style: solid !important;
  border-radius: 6px !important;
  padding: 30px 0 12px !important;
  overflow: hidden !important;
}
${BLOCK}[data-paseo-markdown-language]::before {
  content: attr(data-paseo-markdown-language);
  position: absolute;
  top: 6px; left: 12px;
  line-height: 20px;
  font-family: ${MONO};
  font-size: 12px;
  text-transform: uppercase;
  opacity: 0.65;
  pointer-events: none;
}
${BLOCK} > ${CODE} {
  display: block !important;
  font-family: ${MONO} !important;
  font-size: 14px !important;
  line-height: 19px !important;
  white-space: pre !important;
  overflow-x: auto !important;
  padding: 0 12px !important;
}
${BLOCK}[${WRAPPED}] > ${CODE} {
  white-space: pre-wrap !important;
  overflow-wrap: anywhere !important;
}
${BLOCK} > [data-paseo-markdown-ignore="true"]:not(.${TOOLS}) { display: none !important; }
${BLOCK} > .${TOOLS} {
  position: absolute;
  top: 6px; right: 6px;
  display: flex; align-items: center; gap: 2px;
}
${BLOCK} > .${TOOLS} > button {
  width: 20px; height: 20px;
  display: inline-flex; align-items: center; justify-content: center;
  padding: 0; border: 0; border-radius: 4px;
  background: transparent;
  color: inherit;
  opacity: 0.6;
  cursor: pointer;
  transition: opacity 150ms;
}
${BLOCK} > .${TOOLS} > button:hover,
${BLOCK}[${WRAPPED}] > .${TOOLS} > button[data-dpp-wrap] { opacity: 1; }
`;

function button(label: string, glyph: string, onPress: (self: PageElement) => void): PageElement {
  const self = document.createElement("button");
  self.type = "button";
  self.title = label;
  self.setAttribute("aria-label", label);
  self.innerHTML = glyph;
  self.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onPress(self);
  });
  return self;
}

function addTools(block: PageElement, added: Set<PageElement>) {
  if (block.querySelector(`:scope > .${TOOLS}`)) return;
  const tools = document.createElement("div");
  tools.className = TOOLS;
  tools.setAttribute("data-paseo-markdown-ignore", "true");
  const wrap = button("Wrap lines", WRAP_ICON, () => {
    if (block.hasAttribute(WRAPPED)) block.removeAttribute(WRAPPED);
    else block.setAttribute(WRAPPED, "");
  });
  wrap.setAttribute("data-dpp-wrap", "");
  const copy = button("Copy code", COPY_ICON, (self) => {
    const code = (block.querySelector(`:scope > ${CODE}`)?.textContent ?? "").replace(/\n+$/, "");
    void navigator.clipboard.writeText(code).then(() => {
      self.innerHTML = DONE_ICON;
      self.title = "Copied";
      window.setTimeout(() => {
        self.innerHTML = COPY_ICON;
        self.title = "Copy code";
      }, 1500);
    });
  });
  tools.appendChild(wrap);
  tools.appendChild(copy);
  block.appendChild(tools);
  added.add(tools);
}

/** Draws chat code blocks the way bb does: language, wrap and copy on top, monospace text, long lines scroll. */
export function styleCodeBlocks(): () => void {
  if (Platform.OS !== "web") return () => {};

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  const added = new Set<PageElement>();
  let frame: number | null = null;
  const update = () => {
    frame = null;
    for (const block of Array.from(document.querySelectorAll(BLOCK))) addTools(block, added);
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
    for (const tools of added) tools.remove();
    added.clear();
    style.remove();
  };
}
