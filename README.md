# Garduino MCP

Read-only MCP server for garduino garden controllers. It is a local stdio server and a client of the [garduino-aws](https://github.com/panamaprophet/garduino-aws) HTTP API v2, like the web app.

## Tools

| Tool | Route |
|---|---|
| `list_controllers` | `GET /v2/controllers` |
| `get_status` | `GET /v2/controllers/{id}/telemetry/latest` |
| `get_settings` | `GET /v2/controllers/{id}/settings` |
| `query_telemetry` | `GET /v2/controllers/{id}/telemetry` |
| `summarize_telemetry` | `GET /v2/controllers/{id}/telemetry/summary` |
| `list_firmware` | `GET /v2/firmware` |

Every tool is read-only. The API enforces this too: the MCP app client may only call `GET` routes.

## Setup

Requires Node.js 24+ (it runs the TypeScript sources directly) and [pnpm](https://pnpm.io/).

```sh
pnpm install
cp .env.example .env
claude mcp add garduino -- node --env-file=/path/to/garduino-mcp/.env /path/to/garduino-mcp/src/index.ts
```

`.env` holds `API_URL`, `AUTH_DOMAIN` and `MCP_CLIENT_ID`, the outputs `ApiUrl`, `AuthDomain` and `McpClientId` of the `garduino-<API_VERSION>` stack:

```sh
aws cloudformation describe-stacks --stack-name garduino-v2 --query 'Stacks[0].Outputs'
```

The path to `.env` must be absolute: Claude Code starts the server in the directory of the current session. Variables set with `claude mcp add -e` work as well.

## Sign-in

The first tool call opens the Cognito sign-in page in the browser (the URL is also logged to stderr) and waits up to 5 minutes for the callback on `http://localhost:8765`, `8766` or `8767`, whichever is free. If the client gives up waiting first, finish signing in and call the tool again.

Tokens are stored in `~/.config/garduino-mcp/tokens.json` with user-only permissions. Access tokens are refreshed when they expire; after the refresh token expires (30 days) the browser sign-in runs again. To sign out, delete the file.

## Development

```sh
pnpm typecheck
pnpm check        # Biome: lint and formatting
pnpm format       # Biome: apply fixes and formatting
```
