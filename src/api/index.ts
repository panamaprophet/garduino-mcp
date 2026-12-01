import { getAccessToken } from './auth.ts';
import { env } from './env.ts';

const API_URL = env('API_URL');
const REQUEST_TIMEOUT_MS = 30 * 1000;

const errors: Record<number, string> = {
    403: 'the controller does not exist or is not yours',
    429: 'rate limited (5 requests per second), retry shortly',
};

export const get = async (path: string, query: Record<string, unknown> = {}) => {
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

    return {
        content: [
            {
                type: 'text' as const,
                text,
            },
        ],
    };
};
