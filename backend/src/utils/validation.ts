import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'El slug solo puede contener minúsculas, números y guiones');

export const sha256Schema = z
  .string()
  .trim()
  .transform((val) => val.toLowerCase())
  .refine((val) => /^[a-f0-9]{64}$/.test(val), {
    message: 'hwid_hash debe ser un hash SHA-256 hexadecimal válido (64 caracteres)',
  });

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: slugSchema,
  description: z.string().trim().max(500).default(''),
});

export const createLicensesSchema = z.object({
  project_id: uuidSchema,
  type: z.enum(['trial', 'permanent']),
  quantity: z.number().int().min(1).max(50).default(1),
  key_prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,6}$/)
    .default('STLH'),
});

export const listLicensesQuerySchema = z.object({
  project_id: uuidSchema.optional(),
  project_slug: slugSchema.optional(),
  status: z.enum(['active', 'expired', 'revoked']).optional(),
  type: z.enum(['trial', 'permanent']).optional(),
  search: z.string().trim().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const activateLicenseSchema = z.object({
  project_slug: slugSchema,
  key: z
    .string()
    .trim()
    .min(16)
    .max(64)
    .transform((val) => val.toUpperCase()),
  hwid_hash: sha256Schema,
});

export const auditQuerySchema = z.object({
  license_id: uuidSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export function extractClientIp(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const candidate = headerValue.split(',')[0]?.trim() ?? '';
  const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(candidate);
  const isIpv6 = /^[0-9a-fA-F:]+$/.test(candidate) && candidate.includes(':');
  return isIpv4 || isIpv6 ? candidate : null;
}
