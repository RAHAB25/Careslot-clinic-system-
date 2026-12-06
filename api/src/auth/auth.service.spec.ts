import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const prisma = { user: { findUnique: jest.fn(), create: jest.fn() } };
  const jwt = { signAsync: jest.fn() };

  let service: AuthService;

  beforeEach(() => {
    jest.resetAllMocks();
    jwt.signAsync.mockResolvedValue('signed-token');
    service = new AuthService(prisma as unknown as PrismaService, jwt as unknown as JwtService);
  });

  describe('register', () => {
    const dto = { name: 'Pat', email: 'pat@test.dev', password: 'secret123' };

    it('stores a hashed password and returns a token for the new user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 3, name: 'Pat', role: 'PATIENT' });

      const result = await service.register(dto);

      const stored = prisma.user.create.mock.calls[0][0].data.password as string;
      expect(stored).not.toBe('secret123');
      expect(await bcrypt.compare('secret123', stored)).toBe(true);
      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 3, role: 'PATIENT' });
      expect(result).toEqual({
        access_token: 'signed-token',
        user: { id: 3, name: 'Pat', role: 'PATIENT' },
      });
    });

    it('rejects an email that is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1 });
      await expect(service.register(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('returns a token for the right password', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 3,
        name: 'Pat',
        role: 'PATIENT',
        password: await bcrypt.hash('secret123', 4),
      });

      const result = await service.login({ email: 'pat@test.dev', password: 'secret123' });

      expect(result.access_token).toBe('signed-token');
    });

    it('rejects a wrong password', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 3,
        name: 'Pat',
        role: 'PATIENT',
        password: await bcrypt.hash('secret123', 4),
      });

      await expect(
        service.login({ email: 'pat@test.dev', password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an unknown email with the same error', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@test.dev', password: 'secret123' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });
});