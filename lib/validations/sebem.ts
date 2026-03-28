import { z } from "zod";
import { AnimalSex, EventStatus } from "@prisma/client";

export const orgSlugInput = z.object({
  orgSlug: z.string().min(1),
});

export const eventIdInput = orgSlugInput.extend({
  eventId: z.string().cuid(),
});

export const createEventSchema = z.object({
  name: z.string().min(2).max(200),
  startsAt: z.coerce.date().optional().nullable(),
  endsAt: z.coerce.date().optional().nullable(),
  status: z.nativeEnum(EventStatus).optional(),
});

export const updateEventSchema = createEventSchema.partial();

export const createRoomSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(1).max(32),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const updateRoomSchema = createRoomSchema.partial();

export const createEventServiceSchema = z.object({
  name: z.string().min(1).max(200),
  code: z.string().min(1).max(32),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const updateEventServiceSchema = createEventServiceSchema.partial();

export const tutorAnimalForTicketSchema = z.object({
  tutor: z.object({
    fullName: z.string().min(2).max(200),
    address: z.string().max(500).optional().nullable(),
    phone: z.string().max(40).optional().nullable(),
  }),
  animal: z.object({
    name: z.string().min(1).max(120),
    species: z.string().min(1).max(80),
    sex: z.nativeEnum(AnimalSex).optional(),
    ageLabel: z.string().max(80).optional().nullable(),
    weightKg: z.number().positive().max(999).optional().nullable(),
  }),
});

export const setRoomServiceLinksSchema = z.object({
  serviceIds: z.array(z.string().cuid()),
});
