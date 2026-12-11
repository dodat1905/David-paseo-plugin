import {
  execCommand,
  type PluginHandlerContext,
  type PluginHookPayload,
  type PluginSessionOpenRequest,
} from "@getpaseo/plugin/server";
import { existsSync } from "node:fs";
import { accountKey, chosenAccount, cliAccount, notice, pastedAccount } from "../shared/claude-auth";
import { defaultFactopiaUrl, findUser, freshToken, listUsers, shortName } from "./factopia";
import {
  type AgentToken,
  defaultAccount,
  factopiaAgents,
  forgetToken,
  saveDefaultAccount,
  saveFactopiaSettings,
  saveToken,
  tokenFor,
} from "./token-store";

type PaseoApi = PluginHandlerContext["paseo"];

const bundledPaseoCli = "/Applications/Paseo.app/Contents/Resources/bin/paseo";
const loginShell = process.env.SHELL ?? "/bin/zsh";
const authFailure = /^(Failed to authenticate|OAuth token has expired|API Error: 401)/;
const retryWindowMs = 10 * 60_000;
const parentAgentLabel = "paseo.parent-agent-id";
const lastRetryAt = new Map<string, number>();

function paseoCli() {
  return existsSync(bundledPaseoCli) ? bundledPaseoCli : "paseo";
}

function quoted(value: string) {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

async function tell(paseo: PaseoApi, agentId: string, message: string) {
  await paseo.agents.ref(agentId).timeline.append({
    type: "plugin",
    id: `claude-auth-${Date.now()}`,
    kind: notice.kind,
    version: notice.version,
    data: { message: `Claude auth: ${message}` },
  });
}

async function restartAgent(agentId: string, paseo: PaseoApi) {
  await paseo.agents.ref(agentId).reload();
}

function accountOf(record: AgentToken | undefined) {
  if (!record) return cliAccount;
  return record.factopiaUserId === undefined ? pastedAccount : `factopia:${record.factopiaUserId}`;
}

function markAccount(agentId: string, account: string, paseo: PaseoApi) {
  return paseo.agents.ref(agentId).setMetadata({ [accountKey]: account });
}

function logFailure(what: string) {
  return (error: unknown) => console.error(`claude-auth: ${what}: ${(error as Error).message}`);
}

async function cliAccountName(): Promise<string | null> {
  try {
    const { stdout } = await execCommand(loginShell, ["-lc", "claude auth status --json"], {
      timeout: 30_000,
    });
    const status = JSON.parse(stdout) as { loggedIn?: boolean; email?: string };
    return status.loggedIn ? (status.email ?? "signed in") : null;
  } catch {
    return null;
  }
}

function describe(record: AgentToken) {
  const ending = `token ending in ${record.token.slice(-4)}`;
  if (record.factopiaUserId === undefined) return `its saved ${ending}`;
  const expiry = record.expiresAt ? `, expires ${new Date(record.expiresAt).toLocaleString()}` : "";
  return `Factopia account ${record.label} (${ending}${expiry})`;
}

async function fetchFactopiaRecord(userId: number): Promise<AgentToken> {
  const fresh = await freshToken(userId);
  return { token: fresh.token, factopiaUserId: fresh.id, label: shortName(fresh), expiresAt: fresh.token_expires_at };
}

async function currentToken(agentId: string, refresh: boolean) {
  const record = await tokenFor(agentId);
  if (!record || record.factopiaUserId === undefined || !refresh) return record?.token;
  try {
    const fresh = await fetchFactopiaRecord(record.factopiaUserId);
    if (fresh.token !== record.token || fresh.expiresAt !== record.expiresAt) await saveToken(agentId, fresh);
    return fresh.token;
  } catch (error) {
    console.error(`claude-auth: Factopia token fetch failed for agent ${agentId}: ${(error as Error).message}`);
    return record.token;
  }
}

async function inheritParentToken(request: PluginSessionOpenRequest) {
  const parentId = request.labels[parentAgentLabel];
  if (!parentId) return false;
  const parent = await tokenFor(parentId);
  if (parent) await saveToken(request.agentId, parent);
  return true;
}

async function applyAccount(agentId: string, account: string) {
  if (account === pastedAccount || account === accountOf(await tokenFor(agentId))) return;
  if (account === cliAccount) return forgetToken(agentId);
  const userId = Number(account.replace(/^factopia:/, ""));
  if (!Number.isInteger(userId)) throw new Error(`unknown account ${account}`);
  await saveToken(agentId, await fetchFactopiaRecord(userId));
}

export async function prepareOpen(request: PluginSessionOpenRequest, paseo: PaseoApi) {
  if (!request.provider.startsWith("claude")) return undefined;
  const chosen = chosenAccount(request.metadata);
  const isNew = request.reason === "create" && !(await tokenFor(request.agentId));
  const account = chosen ?? (isNew && !(await inheritParentToken(request)) ? await defaultAccount() : undefined);
  if (account) await applyAccount(request.agentId, account).catch(logFailure(`switching agent ${request.agentId}`));
  const current = accountOf(await tokenFor(request.agentId));
  if (current !== chosen) void markAccount(request.agentId, current, paseo).catch(logFailure("saving the account"));
  const token = await currentToken(request.agentId, request.purpose === "interactive");
  return token ? { ...request, env: { ...request.env, CLAUDE_CODE_OAUTH_TOKEN: token } } : undefined;
}

export async function listAccounts() {
  const accounts = [{ value: cliAccount, label: "CLI login", description: (await cliAccountName()) ?? "Not signed in" }];
  let problem: string | undefined;
  try {
    for (const user of await listUsers()) {
      const expiry = user.token_expires_at ? `expires ${new Date(user.token_expires_at).toLocaleString()}` : "";
      accounts.push({
        value: `factopia:${user.id}`,
        label: shortName(user),
        description: user.refreshable ? `Factopia${expiry ? `, ${expiry}` : ""}` : "Factopia, no auto-refresh",
      });
    }
  } catch (error) {
    problem = (error as Error).message;
  }
  return { defaultAccount: await defaultAccount(), accounts, problem };
}

export async function chooseAccount(account: string, forNewChats: boolean, paseo: PaseoApi) {
  if (forNewChats) {
    await saveDefaultAccount(account);
    return {};
  }
  const { entries } = await paseo.agents.list({ scope: "active" });
  for (const { agent } of entries) {
    if (!agent.provider.startsWith("claude")) continue;
    const chosen = chosenAccount(agent.metadata);
    if (!chosen || chosen === accountOf(await tokenFor(agent.id))) continue;
    await restartAgent(agent.id, paseo);
    const record = await tokenFor(agent.id);
    await tell(paseo, agent.id, record ? `restarted with ${describe(record)}.` : "restarted on your Claude CLI login.");
  }
  return {};
}

async function showStatus(agentId: string, paseo: PaseoApi) {
  const record = await tokenFor(agentId);
  if (record) return tell(paseo, agentId, `this agent uses ${describe(record)}.`);
  const account = await cliAccountName();
  await tell(
    paseo,
    agentId,
    account
      ? `this agent uses your Claude CLI login (${account}).`
      : "this agent uses your Claude CLI login, but the CLI is not signed in. Run /login.",
  );
}

async function showFactopiaUsers(agentId: string, paseo: PaseoApi) {
  const users = await listUsers();
  const lines = users.map((user) => {
    const kind = user.pool_account ? "agent token account" : user.email;
    return `• ${shortName(user)} (${kind}${user.refreshable ? "" : ", no auto-refresh"})`;
  });
  await tell(paseo, agentId, `Factopia users with a Claude connection:\n${lines.join("\n")}\nUse /token <name>.`);
}

async function saveFactopiaKey(agentId: string, mcpToken: string, paseo: PaseoApi) {
  await saveFactopiaSettings({ url: process.env.FACTOPIA_URL ?? defaultFactopiaUrl, mcpToken });
  const users = await listUsers();
  await tell(paseo, agentId, `saved the Factopia MCP token. ${users.length} users have a Claude connection.`);
}

async function useToken(agentId: string, record: AgentToken, paseo: PaseoApi) {
  await saveToken(agentId, record);
  await markAccount(agentId, accountOf(record), paseo);
  await restartAgent(agentId, paseo);
  await tell(paseo, agentId, `restarted with ${describe(record)}.`);
}

async function useCliLogin(agentId: string, paseo: PaseoApi) {
  await forgetToken(agentId);
  await markAccount(agentId, cliAccount, paseo);
  await restartAgent(agentId, paseo);
  await tell(paseo, agentId, "token cleared. Restarted on your Claude CLI login.");
}

export async function runTokenCommand(agentId: string, args: string, paseo: PaseoApi) {
  if (/\s/.test(args)) throw new Error("Type one value with no spaces: /token <name | token | list | clear>");
  if (args === "" || args === "status") await showStatus(agentId, paseo);
  else if (args === "list") await showFactopiaUsers(agentId, paseo);
  else if (args === "clear") await useCliLogin(agentId, paseo);
  else if (args.startsWith("fmcp_")) await saveFactopiaKey(agentId, args, paseo);
  else if (args.startsWith("sk-ant-")) await useToken(agentId, { token: args }, paseo);
  else await useToken(agentId, await fetchFactopiaRecord((await findUser(args)).id), paseo);
  return {};
}

export async function restart(agentId: string, paseo: PaseoApi) {
  await restartAgent(agentId, paseo);
  await tell(paseo, agentId, "agent restarted.");
  return {};
}

export async function login(agentId: string, workspaceId: string, paseo: PaseoApi) {
  await forgetToken(agentId);
  await markAccount(agentId, cliAccount, paseo);
  const script = [
    `claude auth login && ${quoted(paseoCli())} agent reload ${quoted(agentId)} && echo 'Signed in. The agent restarted on your Claude CLI login.'`,
    "printf '\\nPress Enter to close. '",
    "read -r _",
  ].join("; ");
  await paseo.terminals.create({
    workspaceId,
    name: "Claude login",
    command: loginShell,
    args: ["-lc", script],
  });
  await tell(paseo, agentId, "token cleared. Finish the sign-in in the Claude login terminal.");
  return {};
}

export async function refreshIdleFactopiaAgents(paseo: PaseoApi) {
  for (const [agentId, record] of await factopiaAgents()) {
    try {
      const agent = (await paseo.agents.ref(agentId).refresh())?.agent;
      if (!agent || agent.archivedAt || !["idle", "error"].includes(agent.status)) continue;
      const fresh = await fetchFactopiaRecord(record.factopiaUserId!);
      if (fresh.token === record.token) {
        if (fresh.expiresAt !== record.expiresAt) await saveToken(agentId, fresh);
        continue;
      }
      await useToken(agentId, fresh, paseo);
    } catch (error) {
      console.error(`claude-auth: auto-refresh failed for agent ${agentId}: ${(error as Error).message}`);
    }
  }
}

async function recentTimeline(agentId: string, paseo: PaseoApi) {
  const page = await paseo.agents.ref(agentId).timeline.refetch({ direction: "tail", limit: 20 });
  return page.entries.map((entry) => entry.item);
}

export async function recoverFromAuthFailure(
  { agent, outcome }: PluginHookPayload<"agent.turn.after">,
  paseo: PaseoApi,
) {
  const record = await tokenFor(agent.id);
  if (record?.factopiaUserId === undefined) return;
  const timeline = await recentTimeline(agent.id, paseo);
  const lastReply = timeline.findLast((item) => item.type === "assistant_message");
  const failed =
    (outcome.kind === "failed" && authFailure.test(outcome.error.message.trim())) ||
    (lastReply?.type === "assistant_message" && authFailure.test(lastReply.text.trim()));
  if (!failed) return;
  if (Date.now() - (lastRetryAt.get(agent.id) ?? 0) < retryWindowMs) {
    await tell(paseo, agent.id, `the token of ${record.label} still fails after a refresh. Check the account in Factopia.`);
    return;
  }
  lastRetryAt.set(agent.id, Date.now());
  await useToken(agent.id, await fetchFactopiaRecord(record.factopiaUserId), paseo);
  const prompt = timeline.findLast((item) => item.type === "user_message");
  if (prompt?.type === "user_message") await paseo.agents.ref(agent.id).send(prompt.text);
}
