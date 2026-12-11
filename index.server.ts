import type { PluginServerContext } from "@getpaseo/plugin/server";
import { contributeClaudeAuth } from "./server/claude-auth";

export default function contribute(server: PluginServerContext) {
  return contributeClaudeAuth(server);
}
