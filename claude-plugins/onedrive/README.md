# OneDrive for Claude Code on a desktop

This package configures the existing WinRecoveryProject HTTPS OneDrive MCP server and includes two skills: `onedrive` for verified file work and `onedrive-setup` for connecting and diagnosing the server.

```text
/plugin install onedrive --marketplace WinRecoveryProject/PluginMarketplace
```

After installing in local Claude Code, select the OneDrive server in `/mcp` and complete Microsoft sign-in there when you want to connect. Claude Code keeps its own OAuth session. It identifies itself with its client metadata document and receives the response on a local `http://localhost:<port>/callback` or `http://127.0.0.1:<port>/callback`, which the broker accepts on any port. The existing Codex OneDrive and CloudStorage Portal App connections remain in Codex.

Once connected, ask the `onedrive` skill to verify the intended Microsoft account and its drive. Start with a read-only check of a named test folder. A successful sign-in is separate from permission to read or change files in a drive. File writes require a user task that authorizes the operation.

Installation and account access are separate checks. The package contains the URL and transport. Use Claude Code's OAuth interface to authorize access.

The same broker also accepts the hosted Claude connector callback and VS Code's OAuth registration, so the server can be added from those hosts as well; this package covers local Claude Code.

[Privacy policy](https://github.com/WinRecoveryProject/PluginMarketplace/blob/main/docs/cloudstorage-privacy.md)
