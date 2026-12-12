import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  AUTH_USER_SELECT,
  mapPermissions,
  type AuthenticatedRequest,
} from '../types/auth.types.js';

interface JwtPayload {
  sub: string;
  email: string;
}

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  /** Populates request.user when a valid Bearer token is present, otherwise allows anonymous access. */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Partial<AuthenticatedRequest>>();
    const header = request.headers?.authorization;
    if (!header) {
      return true;
    }

    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return true;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: AUTH_USER_SELECT,
      });

      if (user && user.isActive) {
        request.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          isActive: user.isActive,
          role: {
            id: user.role.id,
            name: user.role.name,
            label: user.role.label,
          },
          permissions: mapPermissions(user.role.permissions),
        };
      }
    } catch {
      // Ignore invalid or expired tokens on public endpoints so anonymous browsing still works.
    }

    return true;
  }
}
