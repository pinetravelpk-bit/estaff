/**
 * Optional demo data for local development: one organization with an owner, a knowledge source and
 * an active receptionist. Everything is fictional. Run with `npm run db:seed`.
 *
 * The password is random and printed once (or taken from SEED_PASSWORD). The script refuses to run
 * with NODE_ENV=production so a known demo account can never be created on a live system by accident.
 */
import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { createAgent, deployAgent, updateAgentConfig } from '../src/server/agents';
import { destroySession, resolveSession } from '../src/server/auth/session';
import { closeDb, getDb, schema } from '../src/server/db/client';
import { createSource } from '../src/server/knowledge';
import { register } from '../src/server/orgs';

const EMAIL = 'demo@workforce.local';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed demo data with NODE_ENV=production.');
  const [existing] = await getDb().select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, EMAIL)).limit(1);
  if (existing) {
    console.log(`Demo account ${EMAIL} already exists. Nothing was changed.`);
    return;
  }
  const password = process.env.SEED_PASSWORD || randomBytes(9).toString('base64url');
  const token = await register({ name: 'Demo Owner', email: EMAIL, password, organization: 'Margalla Guest House (demo)' });
  const session = await resolveSession(token);
  if (!session) throw new Error('Could not create the demo account.');
  // The script only needed the session to know which organization it created.
  await destroySession(token);

  await createSource(session.orgId, session.userId, {
    title: 'Guest handbook',
    kind: 'text',
    visibility: 'public',
    content: [
      'Margalla Guest House is a fictional guest house used for demonstration.',
      'Check-in is from 2 pm and check-out is at 12 noon. Early check-in depends on availability.',
      'Breakfast is served from 7 am to 10 am in the dining room and is included in the room rate.',
      'A standard room costs PKR 9,500 per night and a deluxe room costs PKR 13,000 per night, including taxes.',
      'Free parking is available for guests. Airport pick-up can be arranged for PKR 3,000 with one day of notice.',
      'Reservations can be cancelled free of charge up to 48 hours before arrival.',
    ].join('\n\n'),
  });

  const agent = await createAgent(session.orgId, session.userId, session.plan, { templateId: 'reception' });
  await updateAgentConfig(
    session.orgId,
    session.userId,
    agent.id,
    {
      tools: {
        capture_lead: { enabled: true, approval: 'auto' },
        request_appointment: { enabled: true, approval: 'required' },
        request_handover: { enabled: true, approval: 'auto' },
      },
    },
    'Demo: tools enabled',
  );
  await deployAgent(session.orgId, session.userId, agent.id);

  console.log('Demo organization created.');
  console.log(`  Sign in:  ${EMAIL}`);
  console.log(`  Password: ${password}`);
  console.log('  (Shown once. Fictional data only.)');
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(closeDb);
