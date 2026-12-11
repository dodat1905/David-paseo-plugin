import type { PluginHandlerContext, PluginServerContext } from "@getpaseo/plugin/server";
import { accountsRpc, chooseRpc, loginRpc, restartRpc, tokenRpc } from "../shared/claude-auth";
import {
  chooseAccount,
  listAccounts,
  login,
  recoverFromAuthFailure,
  refreshIdleFactopiaAgents,
  prepareOpen,
  restart,
  runTokenCommand,
} from "./agent-auth";
import { syncShellTokens } from "./token-store";

const refreshIntervalMs = 5 * 60_000;

export function contributeClaudeAuth(server: PluginServerContext) {
  let paseo: PluginHandlerContext["paseo"] | null = null;
  let refreshing = false;
  void syncShellTokens().catch((error) => console.error(`claude-auth: shell token sync failed: ${error.message}`));

  server.addHook("agent.open.before", async ({ request }, context) => {
    paseo = context.paseo;
    return prepareOpen(request, context.paseo);
  });
  server.addHook("agent.turn.after", async (event, context) => {
    paseo = context.paseo;
    await recoverFromAuthFailure(event, context.paseo);
  });
  server.handle(accountsRpc, () => listAccounts());
  server.handle(chooseRpc, ({ account, forNewChats }, context) => chooseAccount(account, forNewChats, context.paseo));
  server.handle(tokenRpc, ({ agentId, args }, context) => {
    paseo = context.paseo;
    return runTokenCommand(agentId, args, context.paseo);
  });
  server.handle(restartRpc, ({ agentId }, context) => restart(agentId, context.paseo));
  server.handle(loginRpc, ({ agentId, workspaceId }, context) => login(agentId, workspaceId, context.paseo));

  const timer = setInterval(async () => {
    if (!paseo || refreshing) return;
    refreshing = true;
    try {
      await refreshIdleFactopiaAgents(paseo);
    } finally {
      refreshing = false;
    }
  }, refreshIntervalMs);
  return () => clearInterval(timer);
}
