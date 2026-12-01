import { describe, it, expect, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { changePasswordMiddleware, loginMiddleware, signUpMiddleware } from '../../../src/middlewares/auth.middleware.ts';

function mockResponse() {
    return {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
    } as unknown as Response;
}

describe('loginMiddleware', () => {
    it('should call next() when email and password are valid', () => {
        const req = { body: { email: 'test@example.com', password: 'NotBigSecret' } } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        loginMiddleware(req, res, next);

        expect(res.status).not.toHaveBeenCalled()
        expect(next).toHaveBeenCalledOnce();
    })

    it.each(['email', 'password'])('rejects missing %s', (field) => {
        const body = { email: 'test@email.com', password: 'NotBigSecret' };
        delete body[field as keyof typeof body]
        const req = { body } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        loginMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ error: 'Missing required fields' });
    })

    it.each(['email', 'password'])('invalid type - %s', (field) => {
        const validValues: Record<string, string> = { email: 'test@email.com', password: 'NotBigSecret' };
        const body: Record<string, unknown> = { email: 123, password: 456 };
        body[field] = validValues[field];
        const req = { body } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        loginMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ error: 'Invalid fields' });
    })

    it('rejects an invalid email', () => {
        const req = { body: { email: 'not-an-email', password: 'NotBigSecret' } } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        loginMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            message: 'Please check the email and password format',
        });
    })
})


describe('signUpMiddleware', () => {
    const validBody = { email: 'test@email.com', password: 'NotBigSecret@123', name: 'Tester', role: 'reviewer' };

    it('should call next() when email, password, name and role are valid', () => {
        const req = { body: validBody } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        signUpMiddleware(req, res, next);

        expect(res.status).not.toHaveBeenCalled()
        expect(next).toHaveBeenCalledOnce();
    })

    it.each(['email', 'password', 'name', 'role'])('rejects missing %s', (field) => {
        const body = structuredClone(validBody);
        delete body[field as keyof typeof body]
        const req = { body } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        signUpMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ error: 'Missing required fields' });
    })

    it.each(['email', 'password', 'name', 'role'])('invalid type - %s', (field) => {
        const validValues: Record<string, unknown> = { email: 123, password: 10012, name: 789, role: 456 };
        const body: Record<string, unknown> = structuredClone(validBody);
        body[field] = validValues[field];
        const req = { body } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        signUpMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ error: 'Invalid fields' });
    })

    it.each(['email', 'password'])('rejects an invalid - %s', (field) => {
        const validValues: Record<string, string> = { email: 'not-an-email', password: 'NotBigSecret', name: 'Tester', role: 'reviewer' };
        const body: Record<string, unknown> = structuredClone(validBody);
        body[field] = validValues[field];
        const req = { body } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        signUpMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ error: 'Please check the email and password format', success: false });
    })

    it('rejects an invalid role', () => {
        const req = { body: { ...validBody, role: 'test' } } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;

        signUpMiddleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ error: 'Invalid role' });
    })
})

describe('changePasswordMiddleware', () => {
    const validBody = { password: 'OldSecret@1', newPassword: 'NewSecret@1' };

    function run(body: Record<string, unknown>) {
        const req = { body } as Request;
        const res = mockResponse();
        const next = vi.fn() as NextFunction;
        changePasswordMiddleware(req, res, next);
        return { res, next };
    }

    it('should call next() when password and newPassword are valid', () => {
        const { res, next } = run(validBody);

        expect(res.status).not.toHaveBeenCalled();
        expect(res.json).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledOnce();
    })

    it.each(['password', 'newPassword'])('rejects missing %s', (field) => {
        const body: Record<string, unknown> = { ...validBody };
        delete body[field];

        const { res, next } = run(body);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            error: 'Password and newPassword should not be empty',
        });
    })

    it.each([
        ['too short', 'A@1'],
        ['too long', 'NewSecret@1234566663739476484838475758493947575'],
        ['no uppercase', 'newsecret@1'],
        ['no digit', 'NewSecret@@'],
        ['no special character', 'NewSecret11'],
    ])('rejects a weak newPassword - %s', (_label, newPassword) => {
        const { res, next } = run({ ...validBody, newPassword });

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            error: "Password doesn't meet the requirements. Please choose strong password.",
        });
    })

    it('rejects when password and newPassword are the same', () => {
        const { res, next } = run({ password: 'Secret@123', newPassword: 'Secret@123' });

        expect(res.status).toHaveBeenCalledWith(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            error: 'Old password and new Password cannot be same.',
        });
    })
})
