import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type {
  AuthUser,
  OrganizationMemberItem,
  OrganizationMembershipContext,
  OrganizationSummary,
  PendingInvitationItem,
} from '@invoicelite/shared';
import {
  CurrentOrganization,
  type OrganizationContext,
} from '../../common/decorators/current-organization.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { CsrfGuard } from '../../common/guards/csrf.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrganizationContextGuard } from '../../common/guards/organization-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { TransferOwnershipDto } from './dto/transfer-ownership.dto';
import { UpdateMembershipDto } from './dto/update-membership.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { OrganizationsService, type RoleWithPermissions } from './organizations.service';

@ApiTags('Organizations')
@ApiCookieAuth()
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  @UseGuards(CsrfGuard, JwtAuthGuard)
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Create a new organization and assign creator as OWNER' })
  createOrganization(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrganizationDto,
  ): Promise<OrganizationMembershipContext> {
    return this.organizationsService.createOrganization(user.id, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List active organizations for the authenticated user' })
  listUserOrganizations(
    @CurrentUser() user: AuthUser,
  ): Promise<OrganizationMembershipContext[]> {
    return this.organizationsService.listUserOrganizations(user.id);
  }

  @Get('invitations')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List pending organization invitations for the authenticated user' })
  listPendingInvitations(@CurrentUser() user: AuthUser): Promise<PendingInvitationItem[]> {
    return this.organizationsService.listPendingInvitations(user.id);
  }

  @Post('invitations/:membershipId/accept')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard, JwtAuthGuard)
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Accept a pending organization invitation' })
  acceptInvitation(
    @CurrentUser() user: AuthUser,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
  ): Promise<OrganizationMembershipContext> {
    return this.organizationsService.acceptInvitation(user.id, membershipId);
  }

  @Post('invitations/:membershipId/reject')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard, JwtAuthGuard)
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Reject a pending organization invitation' })
  rejectInvitation(
    @CurrentUser() user: AuthUser,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
  ): Promise<{ success: true }> {
    return this.organizationsService.rejectInvitation(user.id, membershipId);
  }

  @Get(':organizationId')
  @UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.read')
  @ApiOperation({ summary: 'Get active organization details and current user permissions' })
  getOrganization(@CurrentOrganization() orgCtx: OrganizationContext): OrganizationMembershipContext {
    return {
      organization: orgCtx.organization,
      membershipId: orgCtx.membershipId,
      role: orgCtx.role,
      permissions: Array.from(orgCtx.permissions),
    };
  }

  @Patch(':organizationId')
  @UseGuards(CsrfGuard, JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.update')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Update organization settings' })
  updateOrganization(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: UpdateOrganizationDto,
  ): Promise<OrganizationSummary> {
    return this.organizationsService.updateOrganization(orgCtx.organizationId, dto);
  }

  @Get(':organizationId/roles')
  @UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.read')
  @ApiOperation({ summary: 'List organization-scoped roles and their permissions' })
  listRoles(@CurrentOrganization() orgCtx: OrganizationContext): Promise<RoleWithPermissions[]> {
    return this.organizationsService.listOrganizationRoles(orgCtx.organizationId);
  }

  @Get(':organizationId/members')
  @UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('user.read')
  @ApiOperation({ summary: 'List organization members and their roles/statuses' })
  listMembers(
    @CurrentOrganization() orgCtx: OrganizationContext,
  ): Promise<OrganizationMemberItem[]> {
    return this.organizationsService.listMembers(orgCtx.organizationId);
  }

  @Post(':organizationId/members/invite')
  @UseGuards(CsrfGuard, JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.members.manage')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Invite an existing registered user to the organization' })
  inviteMember(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: InviteMemberDto,
  ): Promise<{ member: OrganizationMemberItem; invitationNote: string }> {
    return this.organizationsService.inviteMember(orgCtx, dto);
  }

  @Patch(':organizationId/members/:membershipId')
  @UseGuards(CsrfGuard, JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.members.manage')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Update a member role or status (ACTIVE / SUSPENDED)' })
  updateMembership(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateMembershipDto,
  ): Promise<OrganizationMemberItem> {
    return this.organizationsService.updateMembership(orgCtx, membershipId, dto);
  }

  @Delete(':organizationId/members/:membershipId')
  @UseGuards(CsrfGuard, JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.members.manage')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Remove a membership from the organization' })
  removeMembership(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
  ): Promise<{ success: true }> {
    return this.organizationsService.removeMembership(orgCtx, membershipId);
  }

  @Post(':organizationId/transfer-ownership')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard, JwtAuthGuard, OrganizationContextGuard, PermissionsGuard)
  @RequirePermissions('organization.roles.manage')
  @ApiHeader({ name: 'X-CSRF-Token', required: true })
  @ApiOperation({ summary: 'Explicitly transfer organization OWNER role to another active member' })
  transferOwnership(
    @CurrentOrganization() orgCtx: OrganizationContext,
    @Body() dto: TransferOwnershipDto,
  ): Promise<{ newOwnerMembershipId: string; previousOwnerMembershipId: string }> {
    return this.organizationsService.transferOwnership(orgCtx, dto);
  }
}
