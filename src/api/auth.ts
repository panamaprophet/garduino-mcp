import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { RequestListener } from 'node:http';
import { env } from './env.ts';

const AUTH_DOMAIN = env('AUTH_DOMAIN');
const CLIENT_ID = env('MCP_CLIENT_ID');

const CALLBACK_PORTS = [8765, 8766, 8767];

const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10 * 1000;
const EXPIRY_MARGIN_MS = 60 * 1000;

const TOKENS_PATH = join(homedir(), '.config', 'garduino-mcp', 'tokens.json');

interface Tokens {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
}

let renewal: Promise<Tokens> | undefined;

const readTokens = async (): Promise<Tokens | null> => {
    try {
        return JSON.parse(await readFile(TOKENS_PATH, 'utf8'));
    } catch {
        return null;
    }
};

const saveTokens = async (tokens: Tokens) => {
    await mkdir(dirname(TOKENS_PATH), { recursive: true, mode: 0o700 });
    await writeFile(TOKENS_PATH, JSON.stringify(tokens), { mode: 0o600 });

    return tokens;
};

const requestTokens = async (params: Record<string, string>) => {
    const response = await fetch(new URL('/oauth2/token', AUTH_DOMAIN), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const body: {
        access_token: string;
        refresh_token?: string;
        expires_in: number;
        error?: string;
    } = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(`Token request failed with ${response.status}: ${body.error ?? 'unknown error'}`);
    }

    return {
        accessToken: body.access_token,
        refreshToken: body.refresh_token,
        expiresAt: Date.now() + body.expires_in * 1000,
    };
};

const openBrowser = (url: string) => {
    const [command, args]: [string, string[]] =
        process.platform === 'darwin'
            ? ['open', [url]]
            : process.platform === 'win32'
              ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
              : ['xdg-open', [url]];

    spawn(command, args, { stdio: 'ignore', detached: true })
        .on('error', () => {})
        .unref();
};

const listen = async (handler: RequestListener) => {
    for (const port of CALLBACK_PORTS) {
        const server = createServer(handler);

        const isListening = await new Promise<boolean>((resolve) => {
            server.once('error', () => resolve(false));
            server.listen(port, 'localhost', () => resolve(true));
        });

        if (isListening) {
            return { server, port };
        }
    }

    throw new Error(`Cannot sign in: ports ${CALLBACK_PORTS.join(', ')} are all in use`);
};

const login = async (): Promise<Tokens> => {
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const state = randomBytes(16).toString('base64url');
    const callback = Promise.withResolvers<string>();

    const { server, port } = await listen((request, response) => {
        const url = new URL(request.url ?? '/', 'http://localhost');

        if (url.pathname !== '/callback' || url.searchParams.get('state') !== state) {
            response.writeHead(404).end();
            return;
        }

        const code = url.searchParams.get('code');

        response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end(code ? 'Signed in to garduino. You can close this tab.' : 'Sign-in failed. You can close this tab.');

        if (code) {
            callback.resolve(code);
        } else {
            callback.reject(new Error(`Sign-in failed: ${url.searchParams.get('error') ?? 'no code returned'}`));
        }
    });

    const redirectUri = `http://localhost:${port}/callback`;
    const authorizeUrl = new URL('/oauth2/authorize', AUTH_DOMAIN);

    authorizeUrl.search = new URLSearchParams({
        client_id: CLIENT_ID,
        response_type: 'code',
        scope: 'openid',
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        state,
    }).toString();

    console.error(`Sign in to garduino: ${authorizeUrl}`);

    openBrowser(authorizeUrl.toString());

    const timeout = setTimeout(
        () => callback.reject(new Error(`Sign-in timed out. Open ${authorizeUrl} and try again.`)),
        LOGIN_TIMEOUT_MS,
    );

    try {
        const code = await callback.promise;

        const { refreshToken, ...tokens } = await requestTokens({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            code_verifier: verifier,
        });

        if (!refreshToken) {
            throw new Error('Sign-in returned no refresh token');
        }

        return { ...tokens, refreshToken };
    } finally {
        clearTimeout(timeout);
        server.close();
    }
};

const renew = async (tokens: Tokens | null) => {
    let result: Tokens;

    try {
        if (!tokens) {
            throw new Error(`Token refresh failed, signing in again`);
        }

        const response = await requestTokens({
            grant_type: 'refresh_token',
            refresh_token: tokens.refreshToken,
        });

        result = {
            ...response,
            refreshToken: response.refreshToken ?? tokens.refreshToken,
        };
    } catch (error) {
        console.error(error);

        result = await login();
    }

    return saveTokens(result);
};

export const getAccessToken = async () => {
    const tokens = await readTokens();

    if (tokens && tokens.expiresAt - EXPIRY_MARGIN_MS > Date.now()) {
        return tokens.accessToken;
    }

    renewal ??= renew(tokens).finally(() => {
        renewal = undefined;
    });

    return (await renewal).accessToken;
};
