import type { PluginClientContext } from "@getpaseo/plugin/client";
import { contributeClaudeAuth } from "./client/claude-auth";
import { keepComposerFocused } from "./client/keep-composer-focus";
import { contributeShellPlus } from "./client/shell-plus";

export default function contribute(client: PluginClientContext) {
  const cleanups = [
    contributeShellPlus(client),
    contributeClaudeAuth(client),
    keepComposerFocused(),
  ];
  return async () => {
    for (const cleanup of cleanups) await cleanup();
  };
}
