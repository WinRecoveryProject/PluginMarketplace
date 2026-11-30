---
name: onedrive-setup
description: "Use when connecting, verifying or diagnosing this plugin's OneDrive MCP server in local Claude Code: Microsoft sign-in through /mcp, tool discovery, account identity or drive access, without creating another connection."
---

# OneDrive Setup

This plugin declares one HTTPS MCP server, `onedrive`, at https://cloudstorage-onedrive-mcp.vercel.app/mcp. Claude Code authorizes it with its own OAuth session; there is no separate client to configure and no secret to copy.

## Safe setup procedure

1. Verify the installed plugin exposes exactly one MCP server, `onedrive`, at the endpoint above, plus the `onedrive` and `onedrive-setup` skills.
2. Open `/mcp`, select the `onedrive` server and let the user complete Microsoft sign-in and consent in the browser. Claude Code identifies itself with its client metadata document and receives the response on a local `http://localhost:<port>/callback` or `http://127.0.0.1:<port>/callback`. Never ask for passwords, codes or tokens in chat.
3. Reuse an existing connected session. Do not sign in again merely to demonstrate functionality, and keep the Codex OneDrive and CloudStorage Portal connections untouched.
4. Discover the tools the server actually exposes. Never use SharePoint or a staging connector as proof of this server's access.
5. Read `onedrive_account`, then the drive metadata. Bind later operations to the observed account and drive. Read root or file metadata only within the user's requested scope. Never write files merely for onboarding.
6. Record each stage separately: installed plugin, `/mcp` authorization, broker callback and token exchange, tool discovery, account identity and Graph drive access. Separate observed success, failure and untested steps. Never infer drive access from a successful sign-in.

## Diagnose sign-in and drive errors

- **`invalid_request` at `/oauth/authorize`.** The broker rejected the client or callback. It accepts Claude Code's client metadata document with loopback callbacks on any port, the hosted Claude callback, VS Code's registration and the ChatGPT/OpenAI callbacks. A rejection after a broker update usually means the deployed broker predates that support; report it with the redacted URL path and error code.
- **Sign-in completes but `/mcp` reports a failure.** Identify the failing stage from redacted broker responses. Capture stable error codes and the Graph status, never authorization codes, tokens or secrets.
- **Scopes.** The broker scopes `onedrive.read` and `onedrive.write` are not Microsoft Graph scopes. A read-only grant does not authorize writes; reconnect through `/mcp` when the task needs write access.
- **Account.** Personal and Entra access are independent. Check the actual account and tenant binding and the drive response. Do not label a drive permission or provisioning failure as an invalid password, and do not silently fall back to another account.
- **Tools missing.** Verify the server is enabled and connected in `/mcp`. A server listed as configured is not proof that protected discovery succeeds. Do not weaken deployment protection or change tenant or app registrations without the user's authorization.
- **Identity mismatch.** Stop writes and diagnose. Never disconnect a working account as a probe.

## Controlled verification

Use read-only checks first. Create, update or recycle only specifically authorized disposable fixtures; use current eTags, verify the readback and reject stale-version overwrites. Never share, revoke or permanently delete merely to test a feature. Report a missing host capability and continue independent checks.
