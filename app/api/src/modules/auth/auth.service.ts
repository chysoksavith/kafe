import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { AUTH_USER_SELECT, mapPermissions } from '../../common/types/auth.types.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const [defaultRole, defaultPlan] = await Promise.all([
      this.prisma.role.findFirst({
        where: { isDefault: true },
        select: { id: true },
      }),
      this.prisma.plan.findFirst({
        where: { isDefault: true, isActive: true },
        select: { id: true },
      }),
    ]);
    if (!defaultRole) {
      throw new InternalServerErrorException('Default role is not configured');
    }

    const passwordHash = await argon2.hash(dto.password);

    const user = await this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash,
        roleId: defaultRole.id,
        ...(defaultPlan ? { planId: defaultPlan.id } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        avatarUrl: true,
        createdAt: true,
        role: {
          select: {
            id: true,
            name: true,
            label: true,
          },
        },
      },
    });

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    return { accessToken, user };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...AUTH_USER_SELECT,
        passwordHash: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is disabled');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const payload = { sub: user.id, email: user.email };
    // Default JWT_EXPIRES_IN is 7d; shorten to 1d when rememberMe is explicitly false.
    const accessToken =
      dto.rememberMe === false
        ? await this.jwtService.signAsync(payload, { expiresIn: '1d' })
        : await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: {
          id: user.role.id,
          name: user.role.name,
          label: user.role.label,
        },
        permissions: mapPermissions(user.role.permissions),
      },
    };
  }
}
