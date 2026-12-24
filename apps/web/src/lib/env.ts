import * as z from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url().default('http://localhost:4000'),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default('InvoiceLite'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(input: Record<string, string | undefined>): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_API_URL: input.NEXT_PUBLIC_API_URL || undefined,
    NEXT_PUBLIC_APP_NAME: input.NEXT_PUBLIC_APP_NAME || undefined,
  });
}

export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
});
