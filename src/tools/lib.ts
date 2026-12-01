import { z } from 'zod';
import type { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';

export type Tool<Args extends z.ZodRawShape | undefined = undefined> = {
    name: string;
    config: {
        description: string;
        inputSchema?: Args;
        annotations: ToolAnnotations;
    };
    handler(...args: Parameters<ToolCallback<Args>>): ReturnType<ToolCallback<Args>>;
};

export const annotations = {
    readOnlyHint: true,
    openWorldHint: true,
};

export const controllerPath = (controllerId: string, path = '') => `/v2/controllers/${encodeURIComponent(controllerId)}${path}`;

export const controllerId = z.string().describe('controllerId from list_controllers');

export const range = {
    from: z.string().optional().describe('Start, RFC 3339 instant (e.g. 2026-11-19T10:00:00Z). Defaults to `to` minus 24 hours.'),
    to: z.string().optional().describe('End, RFC 3339 instant, at most 31 days after `from`. Defaults to now.'),
};
