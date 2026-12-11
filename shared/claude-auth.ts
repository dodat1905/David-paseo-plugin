import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const agentInput = z.object({ agentId: z.string() });
const done = z.object({});

export const tokenRpc = defineRpc({
  name: "claude-auth.token",
  input: agentInput.extend({ args: z.string() }),
  output: done,
});

export const restartRpc = defineRpc({
  name: "claude-auth.restart",
  input: agentInput,
  output: done,
});

export const loginRpc = defineRpc({
  name: "claude-auth.login",
  input: agentInput.extend({ workspaceId: z.string() }),
  output: done,
});

export const notice = {
  kind: "claude-auth-notice",
  version: 1,
  schema: z.object({ message: z.string() }),
};

export const accountKey = "claude-auth.account";
export const cliAccount = "cli";
export const pastedAccount = "token";

export function chosenAccount(metadata: Readonly<Record<string, unknown>> | null | undefined) {
  const value = metadata?.[accountKey];
  return typeof value === "string" ? value : undefined;
}

const account = z.object({ value: z.string(), label: z.string(), description: z.string().optional() });

export const accountsRpc = defineRpc({
  name: "claude-auth.accounts",
  input: z.object({}),
  output: z.object({ defaultAccount: z.string(), accounts: z.array(account), problem: z.string().optional() }),
});

export const chooseRpc = defineRpc({
  name: "claude-auth.choose",
  input: z.object({ account: z.string(), forNewChats: z.boolean() }),
  output: done,
});
