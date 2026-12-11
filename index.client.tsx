import type { PluginClientContext } from "@getpaseo/plugin/client";
import { contributeClaudeAuth } from "./client/claude-auth";
import { styleCodeBlocks } from "./client/code-block-style";
import { hideSingleTabBar } from "./client/hide-single-tab";
import { keepComposerFocused } from "./client/keep-composer-focus";
import { showOnlyRunningSubagents } from "./client/running-subagents";

export default function contribute(client: PluginClientContext) {
  const cleanups = [
    contributeClaudeAuth(client),
    keepComposerFocused(),
    hideSingleTabBar(),
    showOnlyRunningSubagents(),
    styleCodeBlocks(),
  ];
  return async () => {
    for (const cleanup of cleanups) await cleanup();
  };
}
