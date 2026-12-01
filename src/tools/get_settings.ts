import type { Tool } from './lib.ts';
import { get } from '../api/index.ts';
import { annotations, controllerId, controllerPath } from './lib.ts';

const description = [
    'Settings of a controller, with defaults applied.',
    '`light.onTime` (HH:mm, UTC) and `light.durationMs` define the daily light period;',
    '`fan.defaultSpeed` is 0-255; the fan steps up while the temperature rises at or above `sensor.thresholdTemperature` (°C).',
    "Convert UTC times to the user's local time when presenting them.",
].join(' ');

const inputSchema = { controllerId };

export const tool: Tool<typeof inputSchema> = {
    name: 'get_settings',
    config: { description, inputSchema, annotations },
    handler: ({ controllerId }) => get(controllerPath(controllerId, '/settings')),
};
