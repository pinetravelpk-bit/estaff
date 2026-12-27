import { and, desc, eq, or, sql } from 'drizzle-orm';
import { audit, type Actor } from './audit';
import { getDb, schema } from './db/client';
import { badRequest, notFound, pgCode } from './errors';

const { contacts, leads } = schema;

export const LEAD_STAGES = ['new', 'qualified', 'contacted', 'won', 'lost'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const normalizeEmail = (email: string | undefined | null) => {
  const value = (email ?? '').trim().toLowerCase();
  return value || null;
};

/** Digits only (with a leading + kept), so "0300-1234567" and "0300 1234567" are the same contact. */
export const normalizePhone = (phone: string | undefined | null) => {
  const raw = (phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7) return null;
  return (raw.startsWith('+') ? '+' : '') + digits;
};

export type LeadInput = {
  name: string;
  email?: string;
  phone?: string;
  requirement?: string;
  consent?: boolean;
  source: 'manual' | 'chat';
  conversationId?: string | null;
  /** Repeating a request with the same key returns the first result instead of creating a duplicate. */
  idempotencyKey?: string | null;
};

export async function createLead(orgId: string, actor: Actor, input: LeadInput) {
  const emailNorm = normalizeEmail(input.email);
  const phoneNorm = normalizePhone(input.phone);
  if (!emailNorm && !phoneNorm) throw badRequest('Provide an email address or a phone number so the team can follow up.');
  const db = getDb();

  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.idempotencyKey, input.idempotencyKey)))
      .limit(1);
    if (existing) return { lead: existing, contactId: existing.contactId, contactWasExisting: true, replayed: true };
  }

  const attempt = () =>
    db.transaction(async (tx) => {
      const matchers = [emailNorm ? eq(contacts.emailNorm, emailNorm) : undefined, phoneNorm ? eq(contacts.phoneNorm, phoneNorm) : undefined].filter(
        (m) => m !== undefined,
      );
      const [existing] = await tx
        .select()
        .from(contacts)
        .where(and(eq(contacts.orgId, orgId), or(...matchers)))
        .limit(1);

      let contactId: string;
      if (existing) {
        contactId = existing.id;
        // Fill in details we did not have; never overwrite what a person already recorded.
        await tx
          .update(contacts)
          .set({
            email: existing.email || (input.email ?? '').trim(),
            emailNorm: existing.emailNorm ?? emailNorm,
            phone: existing.phone || (input.phone ?? '').trim(),
            phoneNorm: existing.phoneNorm ?? phoneNorm,
            consent: existing.consent || Boolean(input.consent),
            updatedAt: new Date(),
          })
          .where(and(eq(contacts.orgId, orgId), eq(contacts.id, existing.id)));
      } else {
        const [contact] = await tx
          .insert(contacts)
          .values({
            orgId,
            name: input.name,
            email: (input.email ?? '').trim(),
            phone: (input.phone ?? '').trim(),
            emailNorm,
            phoneNorm,
            consent: Boolean(input.consent),
          })
          .returning();
        contactId = contact.id;
      }

      const [lead] = await tx
        .insert(leads)
        .values({
          orgId,
          contactId,
          requirement: input.requirement ?? '',
          source: input.source,
          conversationId: input.conversationId ?? null,
          idempotencyKey: input.idempotencyKey ?? null,
          createdBy: actor.type === 'user' ? actor.userId : null,
        })
        .returning();
      await audit(orgId, actor, 'lead.created', { type: 'lead', id: lead.id, summary: existing ? 'Existing contact' : 'New contact' }, tx);
      return { lead, contactId, contactWasExisting: Boolean(existing), replayed: false };
    });

  let result;
  try {
    result = await attempt();
  } catch (error) {
    // A concurrent request created the same contact or the same idempotent lead: run again and reuse it.
    if (pgCode(error) !== '23505') throw error;
    if (input.idempotencyKey) {
      const [existing] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.orgId, orgId), eq(leads.idempotencyKey, input.idempotencyKey)))
        .limit(1);
      if (existing) return { lead: existing, contactId: existing.contactId, contactWasExisting: true, replayed: true };
    }
    result = await attempt();
  }

  // Imported lazily: workflows depend on tasks, which depend on the tool registry, which uses this module.
  const { triggerWorkflows } = await import('./workflows');
  await triggerWorkflows(orgId, 'lead.created', `lead:${result.lead.id}`, {
    input: input.requirement ?? '',
    'lead.name': input.name,
    'lead.requirement': input.requirement ?? '',
  });
  return result;
}

export async function listLeads(orgId: string) {
  const rows = await getDb()
    .select({
      id: leads.id,
      stage: leads.stage,
      requirement: leads.requirement,
      source: leads.source,
      conversationId: leads.conversationId,
      createdAt: leads.createdAt,
      contactId: contacts.id,
      name: contacts.name,
      email: contacts.email,
      phone: contacts.phone,
      consent: contacts.consent,
      leadCount: sql<number>`(select count(*) from ${leads} l2 where l2.contact_id = ${contacts.id})`,
    })
    .from(leads)
    .innerJoin(contacts, and(eq(contacts.id, leads.contactId), eq(contacts.orgId, leads.orgId)))
    .where(eq(leads.orgId, orgId))
    .orderBy(desc(leads.createdAt))
    .limit(500);
  return rows.map((row) => ({ ...row, leadCount: Number(row.leadCount) }));
}

export async function getLead(orgId: string, leadId: string) {
  const [lead] = await getDb()
    .select()
    .from(leads)
    .where(and(eq(leads.orgId, orgId), eq(leads.id, leadId)))
    .limit(1);
  if (!lead) throw notFound('Lead not found');
  return lead;
}

export async function updateLeadStage(orgId: string, userId: string, leadId: string, stage: LeadStage) {
  await getLead(orgId, leadId);
  await getDb()
    .update(leads)
    .set({ stage, updatedAt: new Date() })
    .where(and(eq(leads.orgId, orgId), eq(leads.id, leadId)));
  await audit(orgId, { type: 'user', userId }, 'lead.stage_changed', { type: 'lead', id: leadId, summary: stage });
}
