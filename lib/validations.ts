import { z } from "zod";

export const createOrganizationSchema = z.object({
  name: z.string().min(2).max(50),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Apenas letras minúsculas, números e hífens"),
});

export const createProjectSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, "Apenas letras minúsculas, números e hífens"),
});

export const updateProjectSchema = createProjectSchema.partial();

export const createResourceSchema = z.object({
  projectId: z.string().cuid(),
  type: z.string().min(1).max(50),
  data: z.record(z.string(), z.unknown()),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type CreateResourceInput = z.infer<typeof createResourceSchema>;
