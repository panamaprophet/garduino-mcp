import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { ZodRawShape } from 'zod';
import type { Tool } from './tools/lib.ts';
import pkg from '../package.json' with { type: 'json' };
import { tool as getSettings } from './tools/get_settings.ts';
import { tool as getStatus } from './tools/get_status.ts';
import { tool as listControllers } from './tools/list_controllers.ts';
import { tool as listFirmware } from './tools/list_firmware.ts';
import { tool as queryTelemetry } from './tools/query_telemetry.ts';
import { tool as summarizeTelemetry } from './tools/summarize_telemetry.ts';

const server = new McpServer({
    name: 'garduino',
    version: pkg.version,
});

const tools: Tool<ZodRawShape>[] = [getSettings, getStatus, listControllers, listFirmware, queryTelemetry, summarizeTelemetry];

tools.forEach((tool) => {
    server.registerTool(tool.name, tool.config, tool.handler);
});

await server.connect(new StdioServerTransport());
