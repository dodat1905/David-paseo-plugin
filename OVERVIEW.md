David's Paseo plugin lets you choose how each Claude Code agent signs in, and keeps the cursor in the message input. It joins three features: Claude sign-in per agent, a composer that keeps the cursor, and a tab bar that hides while a pane has one tab.

## Claude sign-in per agent

Choose how each Claude Code agent signs in, and restart that agent from the composer. Type these commands in the composer of the agent you want to change. Nothing is sent to the agent.

- `/token fmcp_...` saves your Factopia admin MCP token. Do this once.
- `/token list` lists the Factopia users that have a Claude connection.
- `/token <name>` runs this agent on the Claude token of that Factopia user and restarts it. A name is the email name, the account name, or the id.
- `/token sk-ant-...` runs this agent on a pasted Claude OAuth token and restarts it.
- `/token clear` deletes this agent's token and restarts it on your Claude CLI login.
- `/token` shows which sign-in this agent uses.
- `/login` deletes this agent's token, opens a terminal that runs `claude auth login`, and restarts the agent when the sign-in completes.
- `/restart` restarts this agent's session.

These commands need an agent. A draft composer does not show them.

A Factopia token refreshes without action from you. When the agent opens, the plugin gets the current token from Factopia. Every 5 minutes, it checks each idle agent and restarts it when Factopia has a new token. When a turn fails with an expired or revoked token, it gets a new token, restarts the agent, and sends your last message again, once in 10 minutes.

Factopia refreshes a token that expires in less than 3 hours. A refresh revokes the old token of that account, which can stop a Factopia run that uses it.

Claude Code removes `CLAUDE_CODE_OAUTH_TOKEN` from the commands it runs, so `claude -p` in an agent's shell uses your CLI login. To give it the agent's token, the plugin also keeps one file per agent in `~/.paseo/claude-auth/agents/`. Add this line to `~/.zshenv`:

```sh
[[ -n $PASEO_AGENT_ID && -r ${PASEO_HOME:-$HOME/.paseo}/claude-auth/agents/$PASEO_AGENT_ID ]] && export CLAUDE_CODE_OAUTH_TOKEN="$(<${PASEO_HOME:-$HOME/.paseo}/claude-auth/agents/$PASEO_AGENT_ID)"
```

Every command that the agent runs can then read the token.

Tokens and the Factopia MCP token stay on the daemon machine in `~/.paseo/claude-auth/`, readable only by your user. The plugin shows only the last four characters of a token. A restart interrupts a turn in progress. An agent that another agent creates, for example with the Paseo `create_agent` tool, starts on its parent's token. After that it keeps its own copy, so `/token` on the parent does not change it. Set `FACTOPIA_URL` in the daemon environment to use another Factopia server.

## Background pill

A Background pill in the composer of each Claude agent shows how many background commands are running. It shows only while at least one command runs. Press it to see the running and finished background commands of the session. Tap a command to see its full text, status, output size and the end of its output.

The daemon side reads the Claude Code session transcript under `~/.claude/projects` (or `CLAUDE_CONFIG_DIR`) and the task output files that the transcript names. It reads only output files that the agent's own transcript names, and it sends nothing off the machine. It works only for Claude agents, and a background command shows as lost when its agent closes before the command reports an end.

## Composer focus

The plugin keeps the cursor in the agent message input, like a terminal agent CLI.

When you type a letter while no text field, terminal or editor has focus, the plugin moves the cursor to the message input and the letter lands there. When you click an empty part of the app, the cursor goes back to the message input. A click that selects text, a click on a button, and any open dialog or menu keep the focus where it is. Cmd+V (Ctrl+V on Windows and Linux) pastes into the message input when no text field has focus. The `?` and Space keys keep their Paseo shortcut meaning.

Composer focus works on desktop and web only. On iOS and Android it does nothing.

## Single tab, no tab bar

While a pane holds one tab, its tab bar hides, so the conversation starts at the top. The bar comes back as soon as the pane has a second tab. Open a new tab with Cmd+T (Ctrl+T on Windows and Linux) or the Command Center.

The tab bar hides on desktop and web only. On iOS and Android it stays.
