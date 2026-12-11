import type { PluginClientContext } from "@getpaseo/plugin/client";
import { contributeBackgroundPills } from "./client/background-pill";
import { contributeClaudeAuth } from "./client/claude-auth";
import { styleCodeBlocks } from "./client/code-block-style";
import { hideSingleTabBar } from "./client/hide-single-tab";
import { keepComposerFocused } from "./client/keep-composer-focus";

export default function contribute(client: PluginClientContext) {
  const cleanups = [
    contributeBackgroundPills(client),
    contributeClaudeAuth(client),
    keepComposerFocused(),
    hideSingleTabBar(),
    styleCodeBlocks(),
  ];
  return async () => {
    for (const cleanup of cleanups) await cleanup();
  };
}
