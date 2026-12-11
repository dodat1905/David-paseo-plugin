import { useComposer, useRpc } from "@getpaseo/plugin/client";
import { Select } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { accountKey, accountsRpc, chooseRpc, chosenAccount, cliAccount, pastedAccount } from "../shared/claude-auth";

const accountsQuery = ["claude-auth", "accounts"];
const setupFactopia = "setup-factopia";

export function AccountChooser() {
  const composer = useComposer();
  const listAccounts = useRpc(accountsRpc);
  const choose = useRpc(chooseRpc);
  const queryClient = useQueryClient();
  const isClaude = composer.agent.provider?.startsWith("claude") ?? false;
  const accounts = useQuery({
    queryKey: accountsQuery,
    queryFn: () => listAccounts({}),
    enabled: isClaude,
    staleTime: 60_000,
  });
  if (!isClaude || !accounts.data) return null;

  const forNewChats = composer.context !== "agent";
  const value =
    chosenAccount(composer.agent.metadata) ?? (forNewChats ? accounts.data.defaultAccount : cliAccount);
  const options = [...accounts.data.accounts];
  if (!options.some((option) => option.value === value)) {
    options.push({ value, label: value === pastedAccount ? "Pasted token" : "Unknown account" });
  }
  if (accounts.data.problem && !forNewChats) {
    options.push({ value: setupFactopia, label: "Add Factopia accounts…", description: accounts.data.problem });
  }
  const label = options.find((option) => option.value === value)?.label ?? "CLI login";

  return (
    <Select
      title={`Claude: ${label}`}
      icon="KeyRound"
      value={value}
      options={options}
      onValueChange={async ({ value: account }) => {
        if (account === setupFactopia) {
          composer.setPrompt("/token ");
          await composer.focus();
          return;
        }
        await composer.setMetadata({ [accountKey]: account });
        await choose({ account, forNewChats });
        if (forNewChats) await queryClient.invalidateQueries({ queryKey: accountsQuery });
      }}
    />
  );
}
