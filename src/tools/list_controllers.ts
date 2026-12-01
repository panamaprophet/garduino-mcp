import type { Tool } from './lib.ts';
import { get } from '../api/index.ts';
import { annotations } from './lib.ts';

const description = "Lists the user's garduino garden controllers: controllerId, name, createdAt, updatedAt.";

export const tool: Tool = {
    name: 'list_controllers',
    config: { description, annotations },
    handler: () => get('/v2/controllers'),
};
