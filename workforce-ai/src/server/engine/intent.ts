import type { AgentConfig, ToolId } from '../agents';
import { todayInZone, zonedTimeToUtc } from '../time';
import type { ToolProposal } from '../tools/registry';

/**
 * Rule-based proposer. It reads a customer message and proposes at most one operation per tool,
 * using patterns only (email, phone, date and a few intent phrases). It is deliberately not a
 * language model: its output is predictable and testable, and it runs in both the offline and the
 * Ollama modes. A proposal is only a suggestion — the tool registry validates it, the employee's
 * configuration must allow it, and its approval rule decides whether a person has to agree first.
 */
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE = /(?:\+?\d[\d\s().-]{6,}\d)/;
// The lead-in is case-insensitive; the name itself must be capitalised so "I am looking for…" is not a name.
const NAME = /\b(?:[Mm]y name is|[Ii] am|[Ii]'m|[Tt]his is|[Nn]ame\s*[:-])\s*([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+){0,2})/u;
const HANDOVER =
  /\b(?:talk|speak|chat|connect)\b[^.?!]{0,30}\b(?:human|person|someone|agent|representative|operator|manager|staff)\b|\b(?:human|real person|live agent|operator)\b[^.?!]{0,20}\bplease\b|\bcall me back\b|\bhuman\b.*\bhelp\b/i;
const APPOINTMENT = /\b(?:appointment|book(?:ing)?|schedule|meeting|consultation|viewing|visit|reserve|reservation)\b/i;

export type DateParse = { startsAt: Date } | null;

/** Understands "2027-01-15 14:30", "15/01/2027 2:30pm", and "today|tomorrow at 3pm" in the org timezone. */
export function parseDateTime(text: string, timeZone: string, now = new Date()): DateParse {
  const time = (hour: string, minute: string | undefined, meridiem: string | undefined) => {
    let h = Number(hour);
    const m = Number(minute ?? 0);
    const mer = meridiem?.toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return h <= 23 && m <= 59 ? { h, m } : null;
  };

  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]|\s+at\s+)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(text);
  if (iso) {
    const t = time(iso[4], iso[5], iso[6]);
    if (t) return valid(Number(iso[1]), Number(iso[2]), Number(iso[3]), t.h, t.m, timeZone);
  }
  const dmy = /(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:,?\s+(?:at\s+)?)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(text);
  if (dmy) {
    const t = time(dmy[4], dmy[5], dmy[6]);
    if (t) return valid(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]), t.h, t.m, timeZone);
  }
  const relative = /\b(today|tomorrow)\b(?:\s+at)?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(text);
  if (relative) {
    const t = time(relative[2], relative[3], relative[4]);
    if (t) {
      const base = todayInZone(timeZone, now);
      const shifted = new Date(Date.UTC(base.year, base.month - 1, base.day + (relative[1].toLowerCase() === 'tomorrow' ? 1 : 0)));
      return valid(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate(), t.h, t.m, timeZone);
    }
  }
  return null;
}

function valid(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): DateParse {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const startsAt = zonedTimeToUtc(year, month, day, hour, minute, timeZone);
  return Number.isFinite(startsAt.getTime()) ? { startsAt } : null;
}

export type Proposed = {
  proposals: ToolProposal[];
  /** Things the employee should ask for because a tool could not be proposed yet. */
  missing: Array<'appointment_time' | 'contact_details'>;
};

export function proposeTools(message: string, tools: AgentConfig['tools'], timeZone: string, now = new Date()): Proposed {
  const proposals: ToolProposal[] = [];
  const missing: Proposed['missing'] = [];
  const enabled = (tool: ToolId) => tools[tool]?.enabled === true;

  const email = EMAIL.exec(message)?.[0];
  // A date such as 2027-01-15 14:30 also looks like digits; strip dates before looking for a phone number.
  const withoutDates = message.replace(/\d{4}-\d{1,2}-\d{1,2}(?:[ T]\d{1,2}:\d{2})?/g, ' ').replace(/\d{1,2}[/.]\d{1,2}[/.]\d{4}/g, ' ');
  const phoneMatch = PHONE.exec(withoutDates)?.[0];
  const phone = phoneMatch && phoneMatch.replace(/\D/g, '').length >= 7 ? phoneMatch.trim() : undefined;
  const name = NAME.exec(message)?.[1]?.trim();
  const wantsAppointment = APPOINTMENT.test(message);
  const wantsHuman = HANDOVER.test(message);

  if (enabled('capture_lead') && (email || phone)) {
    proposals.push({
      tool: 'capture_lead',
      input: { name: name ?? 'Unnamed (from chat)', email, phone, requirement: message.slice(0, 2000) },
    });
  }

  if (enabled('request_appointment') && wantsAppointment) {
    const parsed = parseDateTime(message, timeZone, now);
    if (parsed) {
      proposals.push({
        tool: 'request_appointment',
        input: {
          title: 'Appointment requested in chat',
          person: name ?? email ?? phone ?? 'Chat visitor',
          startsAt: parsed.startsAt.toISOString(),
          durationMinutes: 30,
        },
      });
    } else {
      missing.push('appointment_time');
    }
  }

  if (enabled('request_handover') && wantsHuman) {
    proposals.push({ tool: 'request_handover', input: { reason: 'The customer asked for a person' } });
  }

  return { proposals, missing };
}

const QUESTION_WORD = /^(?:and |so |also |please |ok(?:ay)?,? )?(?:what|when|where|who|whom|whose|which|why|how|do|does|did|is|are|am|was|were|can|could|will|would|should|may|have|has|any)\b/i;

/** True when any sentence of the message asks something (a question mark, or it starts with a question word). */
export function looksLikeQuestion(message: string): boolean {
  if (message.includes('?') || message.includes('؟')) return true;
  return message
    .split(/[.!\n]+/)
    .map((sentence) => sentence.trim())
    .some((sentence) => QUESTION_WORD.test(sentence));
}
