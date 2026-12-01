import { z } from 'zod';
import type { Tool } from './lib.ts';
import { get } from '../api/index.ts';
import { annotations, controllerId, controllerPath, range } from './lib.ts';

const description = [
    'Raw events of a controller in a time range of at most 31 days, newest first by default.',
    'Types: `telemetry` (every 10 minutes, the state of every module), `light:change`, `fan:change`, `sensor:change`,',
    '`boot`, `connection` (online or offline, reported by AWS IoT), `settings:applied`, `firmware:update`.',
    'While `meta.pagination.nextCursor` is not null, pass it as `cursor` to get the next page; the other parameters are then ignored.',
    'With `types`, a page can hold fewer events than `limit`, even none, and still have a next page.',
    'Prefer summarize_telemetry for trends.',
].join(' ');

const inputSchema = {
    controllerId,
    ...range,
    types: z.array(z.string()).optional().describe('Event types to include. Defaults to all.'),
    order: z.enum(['asc', 'desc']).optional().describe('Defaults to desc.'),
    limit: z.number().int().min(1).max(300).optional().describe('Page size. Defaults to 100.'),
    cursor: z.string().optional().describe('`meta.pagination.nextCursor` of the previous page.'),
};

export const tool: Tool<typeof inputSchema> = {
    name: 'query_telemetry',
    config: { description, inputSchema, annotations },
    handler: ({ controllerId, types, ...query }) => get(controllerPath(controllerId, '/telemetry'), { ...query, types: types?.join(',') }),
};
