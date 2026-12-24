import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { OrganizationAuthenticatedRequest } from '../decorators/current-organization.decorator';
import { PrismaService } from '../../prisma/prisma.service';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class OrganizationContextGuard implements CanActivate {
  constructor(private readonly prismaService: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<OrganizationAuthenticatedRequest>();

    if (!request.user) {
      throw new UnauthorizedException('Authentication required');
    }

    const rawParamOrgId = request.params?.organizationId;
    const paramOrgId = typeof rawParamOrgId === 'string' ? rawParamOrgId : undefined;
    const headerOrgIdRaw = request.headers['x-organization-id'];
    const headerOrgId = typeof headerOrgIdRaw === 'string' ? headerOrgIdRaw.trim() : undefined;

    if (paramOrgId && headerOrgId && paramOrgId !== headerOrgId) {
      throw new ForbiddenException('Organization context mismatch');
    }

    const organizationId = paramOrgId ?? headerOrgId;
    if (!organizationId || !UUID_REGEX.test(organizationId)) {
      throw new BadRequestException('Valid organizationId is required');
    }

    const membership = await this.prismaService.organizationMembership.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: request.user.id,
        },
      },
      include: {
        organization: true,
        role: {
          include: {
            permissions: {
              include: {
                permission: {
                  select: { key: true },
                },
              },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this organization');
    }

    if (membership.status !== 'ACTIVE' || membership.organization.status !== 'ACTIVE') {
      throw new ForbiddenException('Organization membership is not active');
    }

    const permissions = new Set(membership.role.permissions.map((rp) => rp.permission.key));

    request.organizationContext = {
      organizationId: membership.organizationId,
      membershipId: membership.id,
      userId: membership.userId,
      organization: {
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
        businessName: membership.organization.businessName,
        email: membership.organization.email,
        phone: membership.organization.phone,
        timezone: membership.organization.timezone,
        currency: membership.organization.currency,
        countryCode: membership.organization.countryCode,
        stateCode: membership.organization.stateCode,
        gstin: membership.organization.gstin,
        status: membership.organization.status,
        createdAt: membership.organization.createdAt.toISOString(),
        updatedAt: membership.organization.updatedAt.toISOString(),
      },
      role: {
        id: membership.role.id,
        key: membership.role.key,
        name: membership.role.name,
        description: membership.role.description,
        isSystem: membership.role.isSystem,
      },
      permissions,
    };

    return true;
  }
}
