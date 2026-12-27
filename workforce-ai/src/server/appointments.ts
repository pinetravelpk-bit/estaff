import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm';
import { audit, type Actor } from './audit';
import { getDb, schema } from './db/client';
import { badRequest, conflict, notFound, pgCode, pgConstraint } from './errors';

const { appointments } = schema;

export const APPOINTMENT_STATUSES = ['requested', 'confirmed', 'cancelled', 'completed'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Which status changes a person may make. A request only becomes "confirmed" through a person. */
const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [],
  completed: [],
};

export type AppointmentInput = {
  title: string;
  person: string;
  startsAt: Date;
  durationMinutes: number;
  timezone: string;
  notes?: string;
  source: 'manual' | 'chat';
  conversationId?: string | null;
  idempotencyKey?: string | null;
};

const SLOT_TAKEN = 'That time overlaps another requested or confirmed appointment. Please choose a different time.';

/**
 * Creates an appointment REQUEST. It holds the slot against other requests but is not a confirmed
 * booking: no external calendar is connected, so real availability is confirmed by a team member.
 */
export async function createAppointment(orgId: string, actor: Actor, input: AppointmentInput) {
  if (!Number.isFinite(input.startsAt.getTime())) throw badRequest('Choose a valid date and time.');
  if (input.startsAt.getTime() <= Date.now()) throw badRequest('Choose a date and time in the future.');
  const endsAt = new Date(input.startsAt.getTime() + input.durationMinutes * 60_000);
  const db = getDb();

  const findReplay = async () => {
    if (!input.idempotencyKey) return null;
    const [existing] = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.orgId, orgId), eq(appointments.idempotencyKey, input.idempotencyKey)))
      .limit(1);
    return existing ?? null;
  };
  const replay = await findReplay();
  if (replay) return replay;

  // Friendly pre-check; the exclusion constraint below is what actually guarantees no overlap.
  const [clash] = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(
      and(
        eq(appointments.orgId, orgId),
        inArray(appointments.status, ['requested', 'confirmed']),
        lt(appointments.startsAt, endsAt),
        gt(appointments.endsAt, input.startsAt),
      ),
    )
    .limit(1);
  if (clash) throw conflict(SLOT_TAKEN, 'slot_taken');

  try {
    const [appointment] = await db
      .insert(appointments)
      .values({
        orgId,
        title: input.title,
        person: input.person,
        startsAt: input.startsAt,
        endsAt,
        timezone: input.timezone,
        notes: input.notes ?? '',
        source: input.source,
        conversationId: input.conversationId ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
        createdBy: actor.type === 'user' ? actor.userId : null,
      })
      .returning();
    await audit(orgId, actor, 'appointment.requested', { type: 'appointment', id: appointment.id, summary: appointment.title });
    return appointment;
  } catch (error) {
    if (pgCode(error) === '23P01' && pgConstraint(error) === 'appointments_no_overlap') throw conflict(SLOT_TAKEN, 'slot_taken');
    if (pgCode(error) === '23505') {
      const again = await findReplay();
      if (again) return again;
    }
    throw error;
  }
}

export async function listAppointments(orgId: string) {
  return getDb().select().from(appointments).where(eq(appointments.orgId, orgId)).orderBy(asc(appointments.startsAt)).limit(500);
}

export async function getAppointment(orgId: string, appointmentId: string) {
  const [row] = await getDb()
    .select()
    .from(appointments)
    .where(and(eq(appointments.orgId, orgId), eq(appointments.id, appointmentId)))
    .limit(1);
  if (!row) throw notFound('Appointment not found');
  return row;
}

export async function updateAppointmentStatus(orgId: string, userId: string, appointmentId: string, status: AppointmentStatus) {
  const current = await getAppointment(orgId, appointmentId);
  if (!TRANSITIONS[current.status as AppointmentStatus]?.includes(status)) {
    throw conflict(`A ${current.status} appointment cannot be marked ${status}.`, 'invalid_transition');
  }
  // The status in the WHERE clause makes the change atomic if two operators act at once.
  const [updated] = await getDb()
    .update(appointments)
    .set({ status, updatedAt: new Date(), ...(status === 'confirmed' ? { confirmedBy: userId } : {}) })
    .where(and(eq(appointments.orgId, orgId), eq(appointments.id, appointmentId), eq(appointments.status, current.status)))
    .returning();
  if (!updated) throw conflict('This appointment was just changed by someone else. Refresh and try again.');
  await audit(orgId, { type: 'user', userId }, `appointment.${status}`, { type: 'appointment', id: appointmentId, summary: updated.title });
  return updated;
}
