/**
 * Browser run of the vertical slice against a RUNNING app (offline mode):
 * sign up → add knowledge → configure an employee → sandbox test → activate → live chat with a
 * cited answer → lead captured → appointment request approved by a person → usage.
 *
 *   BASE_URL=http://localhost:3000 npm run test:e2e
 *
 * Every run registers a fresh throw-away organization. Screenshots are written to docs/screenshots.
 * Requires Playwright with a Chromium build (not a dependency of the app; see README).
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const BASE = (process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/screenshots');
const stamp = Date.now().toString(36);
const account = { name: 'Ayesha Malik', organization: `Margalla Guest House ${stamp}`, email: `owner-${stamp}@example.test`, password: `e2e-${stamp}-password` };
mkdirSync(SHOTS, { recursive: true });

const results = [];
const problems = [];
async function step(name, run) {
  const started = Date.now();
  try {
    await run();
    results.push({ name, ok: true, ms: Date.now() - started });
    console.log(`  ✓ ${name} (${Date.now() - started} ms)`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n    ${String(error.message).split('\n').slice(0, 6).join('\n    ')}`);
    throw error;
  }
}
const shot = (page, name, fullPage = true) => page.screenshot({ path: path.join(SHOTS, `${name}.jpg`), type: 'jpeg', quality: 70, fullPage });

function watch(page, label) {
  page.on('console', (message) => message.type() === 'error' && problems.push(`[${label}] console: ${message.text()}`));
  page.on('pageerror', (error) => problems.push(`[${label}] page error: ${error.message}`));
  page.on('response', (response) => response.status() >= 500 && problems.push(`[${label}] HTTP ${response.status()} ${response.url()}`));
}

/** Sends a chat message and waits for the employee's finished reply. Returns the reply bubble text. */
async function chat(page, text) {
  const log = page.getByRole('log');
  const before = await log.locator('[data-message]').count();
  await page.getByPlaceholder('Type a customer message…').fill(text);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  // Two new bubbles: the customer's and the employee's. The Send button is busy until the stream ends.
  await log.locator('[data-message]').nth(before + 1).waitFor();
  await page.getByPlaceholder('Type a customer message…').waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.querySelector('[role="log"] .caret'));
  return (await log.locator('[data-message]').nth(before + 1).innerText()).trim();
}

const expectIncludes = (text, part, what) => {
  if (!text.toLowerCase().includes(part.toLowerCase())) throw new Error(`${what}: expected to find "${part}" in:\n${text}`);
};

const browser = await chromium.launch();
let failed = false;
try {
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(page, 'desktop');
  page.on('dialog', (dialog) => dialog.accept());

  await step('public pages render', async () => {
    await page.goto(`${BASE}/`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await shot(page, '01-home-desktop');
    await page.goto(`${BASE}/pricing`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.goto(`${BASE}/ai-employees`);
    await page.getByRole('heading', { level: 1 }).waitFor();
  });

  await step('signed-out visitors are sent to sign in', async () => {
    await page.goto(`${BASE}/app/leads`);
    await page.waitForURL('**/login**');
  });

  await step('sign up creates an organization', async () => {
    await page.goto(`${BASE}/register`);
    await page.getByLabel('Your name').fill(account.name);
    await page.getByLabel('Organization name').fill(account.organization);
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(account.password);
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await page.waitForURL('**/app');
    await page.getByText(account.organization).first().waitFor();
    await shot(page, '02-overview-empty-desktop');
  });

  await step('knowledge is ingested and searchable', async () => {
    await page.goto(`${BASE}/app/knowledge`);
    await page.getByLabel('Title').fill('Guest handbook');
    await page.getByLabel('Who may it be used for').selectOption('public');
    await page.getByLabel('Content').fill(
      [
        'Check-in is from 2 pm and check-out is at 12 noon.',
        'Breakfast is served from 7 am to 10 am in the dining room and is included in the room rate.',
        'A standard room costs PKR 9,500 per night including taxes.',
        'Free parking is available for guests.',
      ].join('\n\n'),
    );
    await page.getByRole('button', { name: 'Add to knowledge base' }).click();
    const row = page.locator('li', { hasText: 'Guest handbook' }).first();
    await row.getByText('Ready', { exact: true }).waitFor();
    await page.getByPlaceholder('e.g. When is breakfast served?').fill('When is breakfast served?');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.getByText(/match \d+%/).first().waitFor();
    await shot(page, '03-knowledge-desktop');
  });

  let employeeUrl = '';
  await step('an employee is configured from a template', async () => {
    await page.goto(`${BASE}/app/marketplace`);
    await page.getByPlaceholder('Search roles…').fill('reception');
    await page.getByRole('button', { name: 'Configure' }).first().click();
    await page.waitForURL('**/app/employees/*');
    employeeUrl = page.url();
    await page.getByRole('tab', { name: 'Knowledge & tools' }).click();
    for (const tool of ['Capture a lead', 'Request an appointment', 'Hand over to a person']) {
      await page.getByRole('switch', { name: tool }).check({ force: true });
    }
    await page.getByLabel('Approval rule for Capture a lead').selectOption('auto');
    await page.getByRole('button', { name: 'Save as new version' }).click();
    await page.getByText(/Saved as version 2/).waitFor();
    await shot(page, '04-builder-tools-desktop');
  });

  await step('sandbox test answers with a citation and writes nothing', async () => {
    await page.getByRole('tab', { name: 'Test', exact: true }).click();
    const answer = await chat(page, 'What time is breakfast served?');
    expectIncludes(answer, '7 am', 'sandbox answer');
    expectIncludes(answer, 'Guest handbook', 'sandbox citation');
    const lead = await chat(page, 'My name is Test Person and my email is test.person@example.test. Please call me about a room.');
    expectIncludes(lead, 'Sandbox only', 'sandbox tool outcome');
    await shot(page, '05-builder-test-desktop');
    await page.goto(`${BASE}/app/leads`);
    await page.getByText('No leads yet').waitFor();
  });

  await step('the employee is activated', async () => {
    await page.goto(employeeUrl);
    await page.getByRole('button', { name: 'Activate', exact: true }).click();
    await page.getByRole('button', { name: 'Pause', exact: true }).waitFor();
  });

  await step('live chat: cited answer, unknown question, lead, appointment request', async () => {
    await page.goto(`${BASE}/app/conversations`);
    const answer = await chat(page, 'How much is a standard room per night?');
    expectIncludes(answer, '9,500', 'live answer');
    expectIncludes(answer, 'Guest handbook', 'live citation');
    const unknown = await chat(page, 'Do you have a swimming pool?');
    if (/\bpool is\b|\byes\b/i.test(unknown)) throw new Error(`The employee invented an answer:\n${unknown}`);
    const lead = await chat(page, 'My name is Sara Khan and my email is sara.khan@example.test. I need a room for two nights.');
    expectIncludes(lead, 'Done', 'lead outcome');
    if (/breakfast/i.test(lead)) throw new Error(`A contact-details message was answered with an unrelated quote:\n${lead}`);
    const appointment = await chat(page, 'My name is Sara Khan, phone 0300 5550123. Please book a visit tomorrow at 3pm.');
    expectIncludes(appointment, 'Needs approval', 'appointment outcome');
    await shot(page, '06-live-chat-desktop');
  });

  await step('conversation history keeps the transcript', async () => {
    await page.goto(`${BASE}/app/conversations`);
    await page.locator('a[href^="/app/conversations/"]').first().click();
    await page.waitForURL('**/app/conversations/*');
    await page.locator('[data-message="user"]', { hasText: 'How much is a standard room per night?' }).waitFor();
    await page.locator('[data-message="assistant"]', { hasText: '9,500' }).first().waitFor();
    await page.getByRole('button', { name: 'Take over from the AI' }).waitFor();
  });

  await step('the lead is in the CRM', async () => {
    await page.goto(`${BASE}/app/leads`);
    await page.getByText('Sara Khan').first().waitFor();
    await page.getByText('sara.khan@example.test').first().waitFor();
    await shot(page, '07-leads-desktop');
  });

  await step('a person approves the appointment request', async () => {
    await page.goto(`${BASE}/app/appointments`);
    await page.getByText('No open appointments').waitFor(); // nothing exists before approval
    await page.goto(`${BASE}/app/tasks`);
    await page.getByText('Awaiting approval').first().waitFor();
    await shot(page, '08-approvals-desktop');
    await page.getByRole('button', { name: 'Approve', exact: true }).first().click();
    await page.getByText('Nothing is waiting for you').waitFor();
    await page.getByRole('tab', { name: /Finished/ }).click();
    await page.getByText(/checked against the saved record/).first().waitFor();
    await page.goto(`${BASE}/app/appointments`);
    await page.getByText('Requested', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Confirm', exact: true }).first().click();
    await page.getByText('Confirmed', { exact: true }).first().waitFor();
    await shot(page, '09-appointments-desktop');
  });

  await step('usage and the overview show real counts', async () => {
    await page.goto(`${BASE}/app/usage`);
    await page.getByText('Offline extractive mode').first().waitFor();
    await page.getByText(/^6\s+of 500$/).waitFor();
    await shot(page, '10-usage-desktop');
    await page.goto(`${BASE}/app`);
    await shot(page, '11-overview-desktop');
    for (const route of ['workflows', 'team', 'settings', 'employees']) {
      await page.goto(`${BASE}/app/${route}`);
      await page.getByRole('heading', { level: 1 }).waitFor();
    }
    await shot(page, '12-employees-desktop');
  });

  await step('mobile layout: no horizontal overflow on key screens', async () => {
    const mobile = await browser.newContext({ ...devices['iPhone 13'] });
    await mobile.addCookies(await context.cookies());
    const phone = await mobile.newPage();
    watch(phone, 'mobile');
    const pages = [
      ['/', 'm1-home-mobile'],
      ['/app', 'm2-overview-mobile'],
      ['/app/conversations', 'm3-conversations-mobile'],
      ['/app/tasks', 'm4-approvals-mobile'],
      ['/app/leads', 'm5-leads-mobile'],
      [new URL(employeeUrl).pathname, 'm6-builder-mobile'],
      ['/app/usage', null],
      ['/app/knowledge', null],
      ['/app/appointments', null],
      ['/app/workflows', null],
      ['/app/team', null],
      ['/app/settings', null],
      ['/pricing', null],
    ];
    for (const [route, name] of pages) {
      await phone.goto(`${BASE}${route}`);
      await phone.getByRole('heading', { level: 1 }).first().waitFor();
      const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) throw new Error(`${route} scrolls sideways by ${overflow}px on a phone`);
      if (name) await shot(phone, name);
    }
    await phone.goto(`${BASE}/app`);
    await phone.getByRole('button', { name: /menu/i }).first().click();
    await phone.getByRole('link', { name: 'Approvals' }).first().waitFor();
    await shot(phone, 'm7-menu-mobile', false);
    await mobile.close();
  });

  await step('sign out ends the session', async () => {
    await page.goto(`${BASE}/app`);
    await page.getByRole('button', { name: /sign out/i }).first().click();
    await page.waitForURL((url) => !url.pathname.startsWith('/app'));
    await page.goto(`${BASE}/app`);
    await page.waitForURL('**/login**');
  });
} catch {
  failed = true;
} finally {
  await browser.close();
}

const passed = results.filter((item) => item.ok).length;
console.log(`\n${passed}/${results.length} steps passed${failed ? ' — run stopped at the first failure' : ''}.`);
if (problems.length) {
  console.log(`Browser problems (${problems.length}):`);
  for (const problem of [...new Set(problems)].slice(0, 20)) console.log(`  - ${problem}`);
}
process.exit(failed || problems.length ? 1 : 0);
