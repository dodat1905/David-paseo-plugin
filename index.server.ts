import type { PluginServerContext } from "@getpaseo/plugin/server";
import { listBackgroundTasks, readBackgroundTaskOutput } from "./server/background-tasks";
import { contributeClaudeAuth } from "./server/claude-auth";
import { listBackgroundTasksRpc, readBackgroundTaskOutputRpc } from "./shared/background-tasks";

export default function contribute(server: PluginServerContext) {
  server.handle(listBackgroundTasksRpc, listBackgroundTasks);
  server.handle(readBackgroundTaskOutputRpc, readBackgroundTaskOutput);
  return contributeClaudeAuth(server);
}
