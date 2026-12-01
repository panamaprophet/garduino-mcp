import type { Tool } from './lib.ts';
import { get } from '../api/index.ts';
import { annotations } from './lib.ts';

const description =
    'Firmware builds available for over-the-air updates, newest first: key, lastModified, size, md5. Compare with `boot.data.firmwareVersion` from get_status.';

export const tool: Tool = {
    name: 'list_firmware',
    config: { description, annotations },
    handler: () => get('/v2/firmware'),
};
