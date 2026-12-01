import { z } from 'zod';
import type { Tool } from './lib.ts';
import { get } from '../api/index.ts';
import { annotations, controllerId, controllerPath, range } from './lib.ts';

const description = [
    'Aggregates of a controller in fixed buckets aligned to UTC, including empty buckets:',
    'min, max and avg of every numeric reading (`sensor.temperature` °C, `sensor.humidity` %, `fan.speed` 0-255)',
    'and the count of each event type.',
    'At most 31 days and 1000 buckets, so `10m` covers about 7 days.',
    'Fewer than 6 `telemetry` events per hour means the device was offline or not reporting.',
].join(' ');

const inputSchema = {
    controllerId,
    ...range,
    interval: z.enum(['10m', '1h', '1d']).optional().describe('Bucket size. Defaults to 1h.'),
};

export const tool: Tool<typeof inputSchema> = {
    name: 'summarize_telemetry',
    config: { description, inputSchema, annotations },
    handler: ({ controllerId, ...query }) => get(controllerPath(controllerId, '/telemetry/summary'), query),
};
