import type { Tool } from './lib.ts';
import { get } from '../api/index.ts';
import { annotations, controllerId, controllerPath } from './lib.ts';

const description = [
    'Current state of a controller: the newest event of each type.',
    '`connection.data.online` is the online status; `boot.data` holds the firmware version, modules and reset reason.',
    'The state of a module (light `isOn`, fan `speed` 0-255, sensor `temperature` in °C and `humidity` in % or an `error`)',
    'comes from whichever is newer of `telemetry` and `<module>:change`.',
    'The device was last seen at the newest `ts`. Times are UTC.',
].join(' ');

const inputSchema = { controllerId };

export const tool: Tool<typeof inputSchema> = {
    name: 'get_status',
    config: { description, inputSchema, annotations },
    handler: ({ controllerId }) => get(controllerPath(controllerId, '/telemetry/latest')),
};
