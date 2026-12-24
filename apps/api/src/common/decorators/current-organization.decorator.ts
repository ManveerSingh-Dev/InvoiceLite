import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { OrganizationSummary, RoleSummary } from '@invoicelite/shared';
import type { AuthenticatedRequest } from './current-user.decorator';

export interface OrganizationContext {
  organizationId: string;
  membershipId: string;
  userId: string;
  organization: OrganizationSummary;
  role: RoleSummary;
  permissions: Set<string>;
}

export interface OrganizationAuthenticatedRequest extends AuthenticatedRequest {
  organizationContext: OrganizationContext;
}

export const CurrentOrganization = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OrganizationContext => {
    const request = ctx.switchToHttp().getRequest<OrganizationAuthenticatedRequest>();
    return request.organizationContext;
  },
);
