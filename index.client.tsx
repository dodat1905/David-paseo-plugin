import type { PluginClientContext } from "@getpaseo/plugin/client";
import { contributeClaudeAuth } from "./client/claude-auth";
import { styleCodeBlocks } from "./client/code-block-style";
import { contributeHtmlPreview } from "./client/html-preview-panel";
import { hideSingleTabBar } from "./client/hide-single-tab";
import { keepComposerFocused } from "./client/keep-composer-focus";
import { contributeRisoThemes } from "./client/riso-theme";
import { showOnlyRunningSubagents } from "./client/running-subagents";

export default function contribute(client: PluginClientContext) {
  const cleanups = [
    contributeClaudeAuth(client),
    keepComposerFocused(),
    hideSingleTabBar(),
    showOnlyRunningSubagents(),
    styleCodeBlocks(),
    contributeRisoThemes(client),
    contributeHtmlPreview(client),
  ];
  return async () => {
    for (const cleanup of cleanups) await cleanup();
  };
}
