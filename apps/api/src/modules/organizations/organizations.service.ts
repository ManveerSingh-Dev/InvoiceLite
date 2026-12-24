import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  OrganizationMemberItem,
  OrganizationMembershipContext,
  OrganizationSummary,
  PendingInvitationItem,
  RoleSummary,
} from '@invoicelite/shared';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  STANDARD_ROLE_TEMPLATES,
  initializeOrganizationRoles,
} from '../../prisma/permission-catalog';
import type { CreateOrganizationDto } from './dto/create-organization.dto';
import type { InviteMemberDto } from './dto/invite-member.dto';
import type { TransferOwnershipDto } from './dto/transfer-ownership.dto';
import type { UpdateMembershipDto } from './dto/update-membership.dto';
import type { UpdateOrganizationDto } from './dto/update-organization.dto';

export interface RoleWithPermissions extends RoleSummary {
  permissions: string[];
}

@Injectable()
export class OrganizationsService {
  constructor(private readonly prismaService: PrismaService) {}

  private toOrganizationSummary(org: {
    id: string;
    name: string;
    slug: string;
    businessName: string | null;
    email: string | null;
    phone: string | null;
    timezone: string;
    currency: string;
    countryCode: string;
    stateCode: string | null;
    gstin: string | null;
    status: OrganizationSummary['status'];
    createdAt: Date;
    updatedAt: Date;
  }): OrganizationSummary {
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      businessName: org.businessName,
      email: org.email,
      phone: org.phone,
      timezone: org.timezone,
      currency: org.currency,
      countryCode: org.countryCode,
      stateCode: org.stateCode,
      gstin: org.gstin,
      status: org.status,
      createdAt: org.createdAt.toISOString(),
      updatedAt: org.updatedAt.toISOString(),
    };
  }

  private buildSlug(name: string): string {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70);
    const suffix = crypto.randomBytes(2).toString('hex');
    return `${base || 'org'}-${suffix}`;
  }

  async createOrganization(
    userId: string,
    dto: CreateOrganizationDto,
  ): Promise<OrganizationMembershipContext> {
    const slug = dto.slug?.trim().toLowerCase() || this.buildSlug(dto.name);

    const existingSlug = await this.prismaService.organization.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existingSlug) {
      throw new ConflictException('Organization slug is already in use');
    }

    return this.prismaService.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: dto.name.trim(),
          slug,
          businessName: dto.businessName?.trim() || null,
          email: dto.email?.trim() || null,
          phone: dto.phone?.trim() || null,
          timezone: dto.timezone?.trim() || 'Asia/Kolkata',
          currency: dto.currency?.trim() || 'INR',
          countryCode: dto.countryCode?.trim() || 'IN',
          stateCode: dto.stateCode?.trim() || null,
          gstin: dto.gstin?.trim().toUpperCase() || null,
          status: 'ACTIVE',
        },
      });

      const roleIds = await initializeOrganizationRoles(tx, org.id);
      const ownerRoleId = roleIds.OWNER;

      const membership = await tx.organizationMembership.create({
        data: {
          organizationId: org.id,
          userId,
          roleId: ownerRoleId,
          status: 'ACTIVE',
          joinedAt: new Date(),
        },
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: { select: { key: true } } },
              },
            },
          },
        },
      });

      return {
        organization: this.toOrganizationSummary(org),
        membershipId: membership.id,
        role: {
          id: membership.role.id,
          key: membership.role.key,
          name: membership.role.name,
          description: membership.role.description,
          isSystem: membership.role.isSystem,
        },
        permissions: membership.role.permissions.map((rp) => rp.permission.key),
      };
    });
  }

  async listUserOrganizations(userId: string): Promise<OrganizationMembershipContext[]> {
    const memberships = await this.prismaService.organizationMembership.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE' },
      },
      orderBy: { createdAt: 'asc' },
      include: {
        organization: true,
        role: {
          include: {
            permissions: {
              include: { permission: { select: { key: true } } },
            },
          },
        },
      },
    });

    return memberships.map((m) => ({
      organization: this.toOrganizationSummary(m.organization),
      membershipId: m.id,
      role: {
        id: m.role.id,
        key: m.role.key,
        name: m.role.name,
        description: m.role.description,
        isSystem: m.role.isSystem,
      },
      permissions: m.role.permissions.map((rp) => rp.permission.key),
    }));
  }

  async listPendingInvitations(userId: string): Promise<PendingInvitationItem[]> {
    const invitations = await this.prismaService.organizationMembership.findMany({
      where: {
        userId,
        status: 'INVITED',
        organization: { status: 'ACTIVE' },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        role: { select: { id: true, key: true, name: true, description: true, isSystem: true } },
      },
    });

    return invitations.map((inv) => ({
      membershipId: inv.id,
      status: inv.status,
      createdAt: inv.createdAt.toISOString(),
      organization: inv.organization,
      role: inv.role,
    }));
  }

  async acceptInvitation(
    userId: string,
    membershipId: string,
  ): Promise<OrganizationMembershipContext> {
    const existing = await this.prismaService.organizationMembership.findUnique({
      where: { id: membershipId },
      include: { organization: true },
    });

    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Invitation not found');
    }

    if (existing.status !== 'INVITED') {
      throw new BadRequestException('Invitation is no longer pending');
    }

    const updated = await this.prismaService.organizationMembership.update({
      where: { id: membershipId },
      data: {
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
      include: {
        organization: true,
        role: {
          include: {
            permissions: {
              include: { permission: { select: { key: true } } },
            },
          },
        },
      },
    });

    return {
      organization: this.toOrganizationSummary(updated.organization),
      membershipId: updated.id,
      role: {
        id: updated.role.id,
        key: updated.role.key,
        name: updated.role.name,
        description: updated.role.description,
        isSystem: updated.role.isSystem,
      },
      permissions: updated.role.permissions.map((rp) => rp.permission.key),
    };
  }

  async rejectInvitation(userId: string, membershipId: string): Promise<{ success: true }> {
    const existing = await this.prismaService.organizationMembership.findUnique({
      where: { id: membershipId },
      select: { id: true, userId: true, status: true },
    });

    if (!existing || existing.userId !== userId) {
      throw new NotFoundException('Invitation not found');
    }

    if (existing.status !== 'INVITED') {
      throw new BadRequestException('Only pending invitations can be rejected');
    }

    await this.prismaService.organizationMembership.delete({
      where: { id: membershipId },
    });

    return { success: true };
  }

  async updateOrganization(
    organizationId: string,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationSummary> {
    const updated = await this.prismaService.organization.update({
      where: { id: organizationId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.businessName !== undefined
          ? { businessName: dto.businessName ? dto.businessName.trim() : null }
          : {}),
        ...(dto.email !== undefined ? { email: dto.email ? dto.email.trim() : null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone ? dto.phone.trim() : null } : {}),
        ...(dto.timezone !== undefined ? { timezone: dto.timezone.trim() } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency.trim() } : {}),
        ...(dto.countryCode !== undefined ? { countryCode: dto.countryCode.trim() } : {}),
        ...(dto.stateCode !== undefined
          ? { stateCode: dto.stateCode ? dto.stateCode.trim() : null }
          : {}),
        ...(dto.gstin !== undefined
          ? { gstin: dto.gstin ? dto.gstin.trim().toUpperCase() : null }
          : {}),
      },
    });

    return this.toOrganizationSummary(updated);
  }

  async listOrganizationRoles(organizationId: string): Promise<RoleWithPermissions[]> {
    const roles = await this.prismaService.role.findMany({
      where: { organizationId },
      include: {
        permissions: {
          include: { permission: { select: { key: true } } },
        },
      },
    });

    const orderMap = new Map<string, number>(
      STANDARD_ROLE_TEMPLATES.map((template, idx) => [template.key, idx]),
    );

    return roles
      .sort((a, b) => (orderMap.get(a.key) ?? 99) - (orderMap.get(b.key) ?? 99))
      .map((r) => ({
        id: r.id,
        key: r.key,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        permissions: r.permissions.map((rp) => rp.permission.key),
      }));
  }

  async listMembers(organizationId: string): Promise<OrganizationMemberItem[]> {
    const members = await this.prismaService.organizationMembership.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        role: { select: { id: true, key: true, name: true, description: true, isSystem: true } },
      },
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      status: m.status,
      joinedAt: m.joinedAt ? m.joinedAt.toISOString() : null,
      createdAt: m.createdAt.toISOString(),
      role: m.role,
    }));
  }

  async inviteMember(
    orgCtx: OrganizationContext,
    dto: InviteMemberDto,
  ): Promise<{ member: OrganizationMemberItem; invitationNote: string }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const targetUser = await this.prismaService.user.findUnique({
      where: { normalizedEmail },
      select: { id: true, name: true, email: true, status: true },
    });

    if (!targetUser || targetUser.status !== 'ACTIVE') {
      throw new NotFoundException('Active registered user with this email was not found');
    }

    const targetRole = await this.prismaService.role.findFirst({
      where: { id: dto.roleId, organizationId: orgCtx.organizationId },
      include: {
        permissions: {
          include: { permission: { select: { key: true } } },
        },
      },
    });

    if (!targetRole) {
      throw new NotFoundException('Role not found in this organization');
    }

    if (targetRole.key === 'OWNER') {
      throw new ForbiddenException(
        'OWNER role cannot be assigned via invitation; use explicit ownership transfer',
      );
    }

    const targetPerms = targetRole.permissions.map((rp) => rp.permission.key);
    const hasAllTargetPerms = targetPerms.every((perm) => orgCtx.permissions.has(perm));
    if (!hasAllTargetPerms) {
      throw new ForbiddenException('Cannot assign a role with permissions you do not hold');
    }

    const existingMembership = await this.prismaService.organizationMembership.findUnique({
      where: {
        organizationId_userId: {
          organizationId: orgCtx.organizationId,
          userId: targetUser.id,
        },
      },
      select: { id: true },
    });

    if (existingMembership) {
      throw new ConflictException('User already has a membership or pending invitation');
    }

    const created = await this.prismaService.organizationMembership.create({
      data: {
        organizationId: orgCtx.organizationId,
        userId: targetUser.id,
        roleId: targetRole.id,
        status: 'INVITED',
        joinedAt: null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        role: { select: { id: true, key: true, name: true, description: true, isSystem: true } },
      },
    });

    return {
      member: {
        id: created.id,
        userId: created.user.id,
        name: created.user.name,
        email: created.user.email,
        status: created.status,
        joinedAt: null,
        createdAt: created.createdAt.toISOString(),
        role: created.role,
      },
      invitationNote:
        'Email delivery is not enabled yet; the invited user can accept or reject this invitation in-app.',
    };
  }

  async updateMembership(
    orgCtx: OrganizationContext,
    membershipId: string,
    dto: UpdateMembershipDto,
  ): Promise<OrganizationMemberItem> {
    if (dto.roleId === undefined && dto.status === undefined) {
      throw new BadRequestException('At least one of roleId or status must be provided');
    }

    return this.prismaService.$transaction(async (tx) => {
      const targetMembership = await tx.organizationMembership.findFirst({
        where: { id: membershipId, organizationId: orgCtx.organizationId },
        include: {
          role: { select: { id: true, key: true } },
        },
      });

      if (!targetMembership) {
        throw new NotFoundException('Membership not found in this organization');
      }

      if (dto.roleId !== undefined) {
        if (targetMembership.userId === orgCtx.userId && dto.roleId !== targetMembership.roleId) {
          throw new ForbiddenException('You cannot change your own role');
        }

        const nextRole = await tx.role.findFirst({
          where: { id: dto.roleId, organizationId: orgCtx.organizationId },
          include: {
            permissions: {
              include: { permission: { select: { key: true } } },
            },
          },
        });

        if (!nextRole) {
          throw new NotFoundException('Target role not found in this organization');
        }

        if (nextRole.key === 'OWNER' && targetMembership.role.key !== 'OWNER') {
          throw new ForbiddenException(
            'OWNER role cannot be assigned directly; use explicit ownership transfer',
          );
        }

        const nextPerms = nextRole.permissions.map((rp) => rp.permission.key);
        const actorHoldsAll = nextPerms.every((perm) => orgCtx.permissions.has(perm));
        if (!actorHoldsAll) {
          throw new ForbiddenException('Cannot assign a role with permissions you do not hold');
        }
      }

      const isDemotingOwner =
        targetMembership.role.key === 'OWNER' &&
        dto.roleId !== undefined &&
        dto.roleId !== targetMembership.roleId;

      const isSuspendingOwner =
        targetMembership.role.key === 'OWNER' && dto.status === 'SUSPENDED';

      if (isDemotingOwner || isSuspendingOwner) {
        const activeOwners = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM organization_memberships
          WHERE organization_id = ${orgCtx.organizationId}::uuid
            AND role_id = ${targetMembership.role.id}::uuid
            AND status = 'ACTIVE'
          FOR UPDATE
        `;

        if (activeOwners.length <= 1) {
          throw new BadRequestException('Organization must retain at least one active OWNER');
        }
      }

      if (
        dto.status !== undefined &&
        targetMembership.status === 'INVITED' &&
        dto.status === 'ACTIVE'
      ) {
        throw new BadRequestException('Pending invitations must be accepted by the invited user');
      }

      const updated = await tx.organizationMembership.update({
        where: { id: targetMembership.id },
        data: {
          ...(dto.roleId !== undefined ? { roleId: dto.roleId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          role: { select: { id: true, key: true, name: true, description: true, isSystem: true } },
        },
      });

      return {
        id: updated.id,
        userId: updated.user.id,
        name: updated.user.name,
        email: updated.user.email,
        status: updated.status,
        joinedAt: updated.joinedAt ? updated.joinedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        role: updated.role,
      };
    });
  }

  async removeMembership(
    orgCtx: OrganizationContext,
    membershipId: string,
  ): Promise<{ success: true }> {
    return this.prismaService.$transaction(async (tx) => {
      const targetMembership = await tx.organizationMembership.findFirst({
        where: { id: membershipId, organizationId: orgCtx.organizationId },
        include: { role: { select: { id: true, key: true } } },
      });

      if (!targetMembership) {
        throw new NotFoundException('Membership not found in this organization');
      }

      if (targetMembership.role.key === 'OWNER' && targetMembership.status === 'ACTIVE') {
        const activeOwners = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM organization_memberships
          WHERE organization_id = ${orgCtx.organizationId}::uuid
            AND role_id = ${targetMembership.role.id}::uuid
            AND status = 'ACTIVE'
          FOR UPDATE
        `;

        if (activeOwners.length <= 1) {
          throw new BadRequestException('Cannot remove the last active OWNER');
        }
      }

      await tx.organizationMembership.delete({
        where: { id: targetMembership.id },
      });

      return { success: true };
    });
  }

  async transferOwnership(
    orgCtx: OrganizationContext,
    dto: TransferOwnershipDto,
  ): Promise<{ newOwnerMembershipId: string; previousOwnerMembershipId: string }> {
    return this.prismaService.$transaction(async (tx) => {
      const ownerRole = await tx.role.findUnique({
        where: {
          organizationId_key: {
            organizationId: orgCtx.organizationId,
            key: 'OWNER',
          },
        },
        select: { id: true },
      });
      const adminRole = await tx.role.findUnique({
        where: {
          organizationId_key: {
            organizationId: orgCtx.organizationId,
            key: 'ADMIN',
          },
        },
        select: { id: true },
      });

      if (!ownerRole || !adminRole) {
        throw new BadRequestException('Standard OWNER/ADMIN roles are not initialized');
      }

      // Lock active OWNER rows to prevent concurrent transfer/removal races
      const activeOwners = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM organization_memberships
        WHERE organization_id = ${orgCtx.organizationId}::uuid
          AND role_id = ${ownerRole.id}::uuid
          AND status = 'ACTIVE'
        FOR UPDATE
      `;

      const actorIsOwner = activeOwners.some((row) => row.id === orgCtx.membershipId);
      if (!actorIsOwner) {
        throw new ForbiddenException('Only an active OWNER can transfer organization ownership');
      }

      const targetMembership = await tx.organizationMembership.findFirst({
        where: {
          id: dto.targetMembershipId,
          organizationId: orgCtx.organizationId,
        },
        select: { id: true, status: true, roleId: true },
      });

      if (!targetMembership) {
        throw new NotFoundException('Target membership not found in this organization');
      }

      if (targetMembership.id === orgCtx.membershipId) {
        throw new BadRequestException('Cannot transfer ownership to yourself');
      }

      if (targetMembership.status !== 'ACTIVE') {
        throw new BadRequestException('Ownership can only be transferred to an active member');
      }

      await tx.organizationMembership.update({
        where: { id: targetMembership.id },
        data: { roleId: ownerRole.id },
      });

      await tx.organizationMembership.update({
        where: { id: orgCtx.membershipId },
        data: { roleId: adminRole.id },
      });

      return {
        newOwnerMembershipId: targetMembership.id,
        previousOwnerMembershipId: orgCtx.membershipId,
      };
    });
  }
}
