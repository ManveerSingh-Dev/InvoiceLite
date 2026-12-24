'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { useOrganization } from '@/components/providers/organization-provider';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';

const createOrgSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(150),
  businessName: z.string().trim().max(200).optional(),
  email: z.union([z.literal(''), z.email('Enter a valid email')]).optional(),
});

type CreateOrgFormValues = z.infer<typeof createOrgSchema>;

export function CreateOrganizationForm() {
  const { createOrganization } = useOrganization();
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrgFormValues>({
    resolver: zodResolver(createOrgSchema),
    defaultValues: { name: '', businessName: '', email: '' },
  });

  const onSubmit = async (values: CreateOrgFormValues) => {
    setServerError(null);
    try {
      const created = await createOrganization({
        name: values.name,
        businessName: values.businessName || undefined,
        email: values.email || undefined,
      });
      reset();
      toast({
        title: 'Organization Created',
        description: `${created.organization.name} is now active (Role: ${created.role.name}).`,
        variant: 'success',
      });
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : 'Unable to create organization.',
      );
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Organization</CardTitle>
        <CardDescription>
          Set up a new workspace. You will be assigned as Owner automatically.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {serverError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="org-name">Organization Name</Label>
            <Input
              id="org-name"
              placeholder="Acme Studio"
              {...register('name')}
            />
            {errors.name ? (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="org-business-name">Legal / Business Name (Optional)</Label>
            <Input
              id="org-business-name"
              placeholder="Acme Studio Pvt Ltd"
              {...register('businessName')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="org-email">Billing Email (Optional)</Label>
            <Input
              id="org-email"
              type="email"
              placeholder="billing@acme.in"
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create Organization'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
