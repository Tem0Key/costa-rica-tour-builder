import { z } from 'zod';

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const timestamp = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
  });
const interestId = z.enum(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
const ids = z.array(z.string().min(1).max(120)).max(500);
const warnings = z.array(z.string().max(2000)).max(500);

const placeSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(300),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  pin: z.object({ x: z.number(), y: z.number() }),
  label: z.object({ direction: z.enum(['up', 'down']), stemLength: z.number().nonnegative() }),
  figure: z
    .object({
      image: z.string().max(1000),
      alt: z.string().max(500),
      x: z.number(),
      y: z.number(),
      height: z.number().positive(),
    })
    .optional(),
  precision: z.enum(['region', 'reference']),
  sources: z.array(z.string().max(2000)).max(30),
});

export const tripPlanSchema = z
  .object({
    id: z.string().min(1).max(300),
    version: z.string().min(1).max(120),
    inputs: z.object({
      arrival: calendarDate,
      departure: calendarDate,
      interestIds: z.array(interestId).min(1).max(10),
      priorityInterestIds: z.array(interestId).max(2).optional(),
      moreRest: z.boolean().optional(),
      fewerRegions: z.boolean().optional(),
      freeDates: z.array(calendarDate).max(58).optional(),
      startRegion: z.enum(['unknown', 'central', 'guanacaste']),
      endRegion: z.enum(['unknown', 'central', 'guanacaste']),
      pace: z.enum(['relaxed', 'balanced', 'active']),
    }),
    durationDays: z.number().int().min(1).max(60),
    nights: z.number().int().min(0).max(59),
    days: z
      .array(
        z.object({
          id: z.string().min(1).max(120),
          dayNumber: z.number().int().min(1).max(60),
          date: calendarDate,
          kind: z.enum([
            'arrival',
            'departure',
            'arrival-departure',
            'explore',
            'transfer',
            'rest',
          ]),
          region: z.string().max(120),
          regionLabel: z.string().max(500).optional(),
          title: z.string().max(500),
          summary: z.string().max(5000),
          reason: z.string().max(5000).optional(),
          placeIds: ids,
          interestIds: z.array(interestId).max(10),
          warnings,
        }),
      )
      .min(1)
      .max(60),
    places: z.array(placeSchema).max(200),
    stopOrder: ids,
    coveredInterestIds: z.array(interestId).max(10),
    uncoveredInterestIds: z.array(interestId).max(10),
    warnings,
    status: z.literal('preliminary'),
  })
  .superRefine((trip, context) => {
    const first = Date.parse(`${trip.inputs.arrival}T00:00:00Z`);
    const last = Date.parse(`${trip.inputs.departure}T00:00:00Z`);
    if (!Number.isFinite(first) || !Number.isFinite(last)) {
      context.addIssue({ code: 'custom', message: 'Проверьте календарные даты маршрута.' });
      return;
    }
    const expectedCount = (last - first) / 86_400_000 + 1;
    const priorities = trip.inputs.priorityInterestIds ?? [];
    if (
      new Set(priorities).size !== priorities.length ||
      priorities.some((id) => !trip.inputs.interestIds.includes(id))
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Главные интересы должны быть разными и входить в выбранные категории.',
      });
    }
    const freeDates = trip.inputs.freeDates ?? [];
    if (
      new Set(freeDates).size !== freeDates.length ||
      freeDates.some(
        (date) =>
          date <= trip.inputs.arrival ||
          date >= trip.inputs.departure ||
          !trip.days.some((day) => day.date === date && day.kind === 'rest'),
      )
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'Свободные даты должны быть разными днями отдыха внутри поездки, отдельно от прилёта и вылета.',
      });
    }
    if (
      expectedCount !== trip.durationDays ||
      trip.nights !== trip.durationDays - 1 ||
      trip.days.length !== trip.durationDays
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Даты и количество дней маршрута не совпадают.',
      });
    }
    const knownPlaces = new Set(trip.places.map((place) => place.id));
    if (
      knownPlaces.size !== trip.places.length ||
      new Set(trip.days.map((day) => day.id)).size !== trip.days.length
    ) {
      context.addIssue({ code: 'custom', message: 'В маршруте повторяются идентификаторы.' });
    }
    trip.days.forEach((day, index) => {
      const expectedDate = new Date(first + index * 86_400_000).toISOString().slice(0, 10);
      if (
        day.dayNumber !== index + 1 ||
        day.date !== expectedDate ||
        day.placeIds.some((id) => !knownPlaces.has(id))
      ) {
        context.addIssue({
          code: 'custom',
          message: 'День маршрута ссылается на неверную дату или место.',
        });
      }
    });
    if (trip.stopOrder.some((id) => !knownPlaces.has(id))) {
      context.addIssue({ code: 'custom', message: 'Порядок маршрута содержит неизвестное место.' });
    }
  });

export const tripRequestSchema = z.object({
  schemaVersion: z.literal('1'),
  requestId: z
    .string()
    .min(8)
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+$/),
  createdAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  tourist: z.object({
    name: z.string().max(120),
    contact: z.string().max(300),
    wishes: z.string().max(10_000),
  }),
  trip: tripPlanSchema,
});

export const acceptedRequestSchema = z.object({
  id: z.string().min(1).max(160),
  status: z.literal('accepted'),
});
