import { z } from 'zod';
import type { ToolId } from '../agents';
import { createAppointment, getAppointment } from '../appointments';
import type { Actor } from '../audit';
import { getConversation, setConversationStatus } from '../conversations';
import { createLead, getLead } from '../crm';
import { formatInZone } from '../time';

/**
 * The only operations an AI employee can ever cause. Each tool has a strict input schema, runs inside
 * the caller's organization, takes an idempotency key, and verifies its own result by reading the
 * record back. Text from a model or a document never reaches the database except through these.
 * Every tool here writes internal records only; none sends a message or contacts an outside system.
 */
export type ToolContext = {
  orgId: string;
  agentId: string | null;
  conversationId: string | null;
  timezone: string;
  /** Same key ⇒ same result. A retried job or a double click cannot create a second record. */
  idempotencyKey: string;
  actor: Actor;
};

export type ToolResult = { ref: { type: string; id: string }; summary: string };

type ToolDefinition<I> = {
  id: ToolId;
  title: string;
  description: string;
  effect: 'internal_record';
  input: z.ZodType<I>;
  /** Human-readable description of what approving would do. */
  describe(input: I, timezone: string): string;
  execute(ctx: ToolContext, input: I): Promise<ToolResult>;
  /** Confirms the effect really exists before anyone is told it succeeded. */
  verify(ctx: ToolContext, result: ToolResult): Promise<boolean>;
};

const captureLeadInput = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(150).optional(),
    phone: z.string().trim().min(7).max(40).optional(),
    requirement: z.string().trim().max(2000).default(''),
  })
  .refine((value) => value.email || value.phone, { message: 'An email address or phone number is required' });

const requestAppointmentInput = z.object({
  title: z.string().trim().min(1).max(150),
  person: z.string().trim().min(1).max(120),
  startsAt: z.string().datetime({ offset: true }),
  durationMinutes: z.number().int().min(15).max(480).default(30),
});

const requestHandoverInput = z.object({ reason: z.string().trim().max(300).default('Requested by the customer') });

const define = <I>(tool: ToolDefinition<I>) => tool;

export const TOOLS = {
  capture_lead: define({
    id: 'capture_lead',
    title: 'Capture a lead',
    description: 'Saves the visitor\'s contact details and requirement as a lead in the CRM. Nothing is sent to the visitor.',
    effect: 'internal_record',
    input: captureLeadInput,
    describe: (input) => `Create a lead for ${input.name} (${[input.email, input.phone].filter(Boolean).join(', ')})`,
    async execute(ctx, input) {
      const { lead, contactWasExisting } = await createLead(ctx.orgId, ctx.actor, {
        ...input,
        source: 'chat',
        conversationId: ctx.conversationId,
        idempotencyKey: ctx.idempotencyKey,
      });
      return { ref: { type: 'lead', id: lead.id }, summary: contactWasExisting ? 'Lead added to an existing contact' : 'Lead and new contact created' };
    },
    async verify(ctx, result) {
      return (await getLead(ctx.orgId, result.ref.id)).id === result.ref.id;
    },
  }),
  request_appointment: define({
    id: 'request_appointment',
    title: 'Request an appointment',
    description: 'Records an appointment request that holds the time slot. A team member must confirm it; the employee never confirms.',
    effect: 'internal_record',
    input: requestAppointmentInput,
    describe: (input, timezone) => `Request "${input.title}" for ${input.person} on ${formatInZone(new Date(input.startsAt), timezone)} (${input.durationMinutes} min)`,
    async execute(ctx, input) {
      const appointment = await createAppointment(ctx.orgId, ctx.actor, {
        title: input.title,
        person: input.person,
        startsAt: new Date(input.startsAt),
        durationMinutes: input.durationMinutes,
        timezone: ctx.timezone,
        source: 'chat',
        conversationId: ctx.conversationId,
        idempotencyKey: ctx.idempotencyKey,
      });
      return { ref: { type: 'appointment', id: appointment.id }, summary: `Appointment requested for ${formatInZone(appointment.startsAt, ctx.timezone)} (awaiting confirmation)` };
    },
    async verify(ctx, result) {
      const appointment = await getAppointment(ctx.orgId, result.ref.id);
      return appointment.status === 'requested' || appointment.status === 'confirmed';
    },
  }),
  request_handover: define({
    id: 'request_handover',
    title: 'Hand over to a person',
    description: 'Pauses the AI employee in this conversation and flags it for a team member in the inbox.',
    effect: 'internal_record',
    input: requestHandoverInput,
    describe: (input) => `Hand this conversation to a team member (${input.reason})`,
    async execute(ctx) {
      if (!ctx.conversationId) throw new Error('No conversation to hand over');
      await setConversationStatus(ctx.orgId, ctx.actor, ctx.conversationId, 'request_handover');
      return { ref: { type: 'conversation', id: ctx.conversationId }, summary: 'Conversation handed to the team' };
    },
    async verify(ctx, result) {
      return (await getConversation(ctx.orgId, result.ref.id)).status === 'human';
    },
  }),
} as const;

export type ToolProposal = { tool: ToolId; input: unknown };

export function parseToolInput(tool: ToolId, input: unknown) {
  return (TOOLS[tool].input as z.ZodType).safeParse(input);
}

export function describeProposal(tool: ToolId, input: unknown, timezone: string): string {
  const parsed = parseToolInput(tool, input);
  if (!parsed.success) return TOOLS[tool].title;
  return (TOOLS[tool] as ToolDefinition<unknown>).describe(parsed.data, timezone);
}

/** Validate → execute → verify. Throws if any step fails; callers must not report success otherwise. */
export async function executeTool(tool: ToolId, ctx: ToolContext, input: unknown): Promise<ToolResult> {
  const definition = TOOLS[tool] as ToolDefinition<unknown> | undefined;
  if (!definition) throw new Error(`Unknown tool: ${tool}`);
  const parsed = parseToolInput(tool, input);
  if (!parsed.success) throw new Error(`Invalid input for ${definition.title}: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
  const result = await definition.execute(ctx, parsed.data);
  if (!(await definition.verify(ctx, result))) throw new Error(`${definition.title} could not be verified`);
  return result;
}
