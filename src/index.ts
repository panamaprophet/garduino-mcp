import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { getAccessToken } from './auth.ts';
import { env } from './env.ts';

const API_URL = env('API_URL');
const REQUEST_TIMEOUT_MS = 30 * 1000;

const errors: Record<number, string> = {
    403: 'the controller does not exist or is not yours',
    429: 'rate limited (5 requests per second), retry shortly',
};

const get = async (path: string, query: Record<string, string | number | undefined> = {}) => {
    const url = new URL(path, API_URL);

    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
            url.searchParams.set(key, String(value));
        }
    }

    const token = await getAccessToken();
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const text = await response.text();

    if (!response.ok) {
        throw new Error(`GET ${url.pathname} failed with ${response.status}: ${errors[response.status] ?? text}`);
    }

    return { content: [{ type: 'text' as const, text }] };
};

const controllerPath = (controllerId: string, path = '') => `/v2/controllers/${encodeURIComponent(controllerId)}${path}`;

const annotations = { readOnlyHint: true, openWorldHint: true };

const controllerId = z.string().describe('controllerId from list_controllers');

const range = {
    from: z.string().optional().describe('Start, RFC 3339 instant (e.g. 2026-11-19T10:00:00Z). Defaults to `to` minus 24 hours.'),
    to: z.string().optional().describe('End, RFC 3339 instant, at most 31 days after `from`. Defaults to now.'),
};

const server = new McpServer({ name: 'garduino', version: '0.1.0' });

server.registerTool(
    'list_controllers',
    {
        description: "Lists the user's garduino garden controllers: controllerId, name, createdAt, updatedAt.",
        annotations,
    },
    () => get('/v2/controllers'),
);

server.registerTool(
    'get_status',
    {
        description: [
            'Current state of a controller: the newest event of each type.',
            '`connection.data.online` is the online status; `boot.data` holds the firmware version, modules and reset reason.',
            'The state of a module (light `isOn`, fan `speed` 0-255, sensor `temperature` in °C and `humidity` in % or an `error`)',
            'comes from whichever is newer of `telemetry` and `<module>:change`.',
            'The device was last seen at the newest `ts`. Times are UTC.',
        ].join(' '),
        inputSchema: { controllerId },
        annotations,
    },
    ({ controllerId }) => get(controllerPath(controllerId, '/telemetry/latest')),
);

server.registerTool(
    'get_settings',
    {
        description: [
            'Settings of a controller, with defaults applied.',
            '`light.onTime` (HH:mm, UTC) and `light.durationMs` define the daily light period;',
            '`fan.defaultSpeed` is 0-255; the fan steps up while the temperature rises at or above `sensor.thresholdTemperature` (°C).',
            "Convert UTC times to the user's local time when presenting them.",
        ].join(' '),
        inputSchema: { controllerId },
        annotations,
    },
    ({ controllerId }) => get(controllerPath(controllerId, '/settings')),
);

server.registerTool(
    'query_telemetry',
    {
        description: [
            'Raw events of a controller in a time range of at most 31 days, newest first by default.',
            'Types: `telemetry` (every 10 minutes, the state of every module), `light:change`, `fan:change`, `sensor:change`,',
            '`boot`, `connection` (online or offline, reported by AWS IoT), `settings:applied`, `firmware:update`.',
            'While `meta.pagination.nextCursor` is not null, pass it as `cursor` to get the next page; the other parameters are then ignored.',
            'With `types`, a page can hold fewer events than `limit`, even none, and still have a next page.',
            'Prefer summarize_telemetry for trends.',
        ].join(' '),
        inputSchema: {
            controllerId,
            ...range,
            types: z.array(z.string()).optional().describe('Event types to include. Defaults to all.'),
            order: z.enum(['asc', 'desc']).optional().describe('Defaults to desc.'),
            limit: z.number().int().min(1).max(300).optional().describe('Page size. Defaults to 100.'),
            cursor: z.string().optional().describe('`meta.pagination.nextCursor` of the previous page.'),
        },
        annotations,
    },
    ({ controllerId, types, ...query }) => get(controllerPath(controllerId, '/telemetry'), { ...query, types: types?.join(',') }),
);

server.registerTool(
    'summarize_telemetry',
    {
        description: [
            'Aggregates of a controller in fixed buckets aligned to UTC, including empty buckets:',
            'min, max and avg of every numeric reading (`sensor.temperature` °C, `sensor.humidity` %, `fan.speed` 0-255)',
            'and the count of each event type.',
            'At most 31 days and 1000 buckets, so `10m` covers about 7 days.',
            'Fewer than 6 `telemetry` events per hour means the device was offline or not reporting.',
        ].join(' '),
        inputSchema: {
            controllerId,
            ...range,
            interval: z.enum(['10m', '1h', '1d']).optional().describe('Bucket size. Defaults to 1h.'),
        },
        annotations,
    },
    ({ controllerId, ...query }) => get(controllerPath(controllerId, '/telemetry/summary'), query),
);

server.registerTool(
    'list_firmware',
    {
        description:
            'Firmware builds available for over-the-air updates, newest first: key, lastModified, size, md5. Compare with `boot.data.firmwareVersion` from get_status.',
        annotations,
    },
    () => get('/v2/firmware'),
);

await server.connect(new StdioServerTransport());
