import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { errors, jwtVerify } from 'jose';
import { authenticate, userClient } from '../../../src/middlewares/userClient.middleware.ts';
import { createUserClient, refreshSession } from '../../../src/services/supabase.ts';

vi.mock('jose', async (importOriginal) => ({
    ...(await importOriginal<typeof import('jose')>()),
    jwtVerify: vi.fn(),
}));
vi.mock('../../../src/services/jwtVerify.ts', () => ({ getJWKKey: vi.fn() }));
vi.mock('../../../src/services/supabase.ts', () => ({
    createUserClient: vi.fn(),
    refreshSession: vi.fn(),
}));

function mockResponse() {
    return {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
        cookie: vi.fn(),
    } as unknown as Response;
}

function setup(cookies: Record<string, string> = {}) {
    const req = { cookies: { ...cookies } } as unknown as Request;
    const res = mockResponse();
    const next = vi.fn() as NextFunction;
    return { req, res, next };
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => { });
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('authenticate', () => {
    const cookies = { access_token: 'old-access', refresh_token: 'old-refresh' };

    it('calls next() when the access token is valid', async () => {
        vi.mocked(jwtVerify).mockResolvedValue({} as never);
        const { req, res, next } = setup(cookies);

        await authenticate(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    })

    it('rejects with 400 when the token is invalid and there is no refresh token', async () => {
        vi.mocked(jwtVerify).mockRejectedValue(new errors.JWSInvalid('bad'));
        const { req, res, next } = setup({ access_token: 'bad' });

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Unauthorised, Please login!' });
        expect(next).not.toHaveBeenCalled();
    })

    describe('when the access token is expired', () => {
        beforeEach(() => {
            vi.mocked(jwtVerify).mockRejectedValue(new errors.JWTExpired('expired', {}));
        });

        it('refreshes the session, sets new cookies and calls next()', async () => {
            vi.mocked(refreshSession).mockResolvedValue({ token: 'new-access', refreshToken: 'new-refresh' });
            const { req, res, next } = setup(cookies);

            await authenticate(req, res, next);

            expect(refreshSession).toHaveBeenCalledWith('old-refresh');
            expect(req.cookies.access_token).toBe('new-access');
            expect(req.cookies.refresh_token).toBe('new-refresh');
            expect(res.cookie).toHaveBeenCalledWith('access_token', 'new-access', expect.objectContaining({ httpOnly: true }));
            expect(res.cookie).toHaveBeenCalledWith('refresh_token', 'new-refresh', expect.objectContaining({ httpOnly: true }));
            expect(next).toHaveBeenCalledOnce();
        })

        it('returns 400 with the error message when the refresh fails', async () => {
            vi.mocked(refreshSession).mockResolvedValue({ error: new Error('refresh failed') } as never);
            const { req, res, next } = setup(cookies);

            await authenticate(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ success: false, error: 'refresh failed' });
            expect(next).not.toHaveBeenCalled();
        })

        it('returns 400 when the refresh returns no tokens', async () => {
            vi.mocked(refreshSession).mockResolvedValue({ token: undefined, refreshToken: undefined });
            const { req, res, next } = setup(cookies);

            await authenticate(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Unauthorised, Please login!' });
            expect(res.cookie).not.toHaveBeenCalled();
            expect(next).not.toHaveBeenCalled();
        })
    })

    it('returns 401 with the code for other JOSE errors', async () => {
        const error = new errors.JWSSignatureVerificationFailed('bad signature');
        vi.mocked(jwtVerify).mockRejectedValue(error);
        const { req, res, next } = setup(cookies);

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ error: error.message, code: error.code });
        expect(next).not.toHaveBeenCalled();
    })

    it('returns 500 for unexpected errors', async () => {
        vi.mocked(jwtVerify).mockRejectedValue(new Error('boom'));
        const { req, res, next } = setup(cookies);

        await authenticate(req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
        expect(next).not.toHaveBeenCalled();
    })
})

describe('userClient', () => {
    const cookies = { access_token: 'access', refresh_token: 'refresh' };

    it.each(['access_token', 'refresh_token'])('returns 400 when %s is missing', async (field) => {
        const { req, res, next } = setup(cookies);
        delete req.cookies[field];

        await userClient(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Unauthorised, Please login!' });
        expect(createUserClient).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    })

    it('attaches the supabase client and calls next()', async () => {
        const client = { id: 'client' };
        vi.mocked(createUserClient).mockResolvedValue({ client } as never);
        const { req, res, next } = setup(cookies);

        await userClient(req, res, next);

        expect(createUserClient).toHaveBeenCalledWith('access', 'refresh');
        expect((req as Request & { supabase?: unknown }).supabase).toBe(client);
        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    })

    it('returns 400 with the message when the client returns an Error', async () => {
        vi.mocked(createUserClient).mockResolvedValue({ client: {}, error: new Error('session invalid') } as never);
        const { req, res, next } = setup(cookies);

        await userClient(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: 'session invalid' });
        expect(next).not.toHaveBeenCalled();
    })

    it('returns 400 with a generic message when the error is not an Error', async () => {
        vi.mocked(createUserClient).mockResolvedValue({ client: {}, error: { message: 'x' } } as never);
        const { req, res, next } = setup(cookies);

        await userClient(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Authentication failed' });
    })

    it.each([
        ['an Error', new Error('network down'), 'network down'],
        ['a non-Error value', 'oops', 'Unauthorised'],
    ])('returns 401 when createUserClient throws %s', async (_label, thrown, message) => {
        vi.mocked(createUserClient).mockRejectedValue(thrown);
        const { req, res, next } = setup(cookies);

        await userClient(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: message });
        expect(next).not.toHaveBeenCalled();
    })
})
