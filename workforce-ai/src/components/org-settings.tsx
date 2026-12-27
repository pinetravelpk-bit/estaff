'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api-client';
import { useAction } from '@/lib/use-action';
import { Button, Field, Input, Notice, Select } from './ui';

export function OrgSettings({ name, timezone, timezones, canManage }: { name: string; timezone: string; timezones: string[]; canManage: boolean }) {
  const router = useRouter();
  const { run, error, isPending } = useAction();
  const [form, setForm] = useState({ name, timezone });
  const [saved, setSaved] = useState(false);
  const dirty = form.name.trim() !== name || form.timezone !== timezone;

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const done = await run('save', () => api('PATCH', '/organizations/current', form).then(() => true));
    if (done) {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
      {error && <Notice tone="danger" title={error} className="sm:col-span-2" />}
      {saved && !dirty && <Notice tone="ok" title="Saved" className="sm:col-span-2" />}
      <Field label="Organization name">
        <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={120} disabled={!canManage} />
      </Field>
      <Field label="Timezone" hint="Used when an employee reads a time such as “tomorrow at 3pm”, and to show appointments.">
        <Select value={form.timezone} onChange={(event) => setForm({ ...form, timezone: event.target.value })} disabled={!canManage}>
          {timezones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, ' ')}
            </option>
          ))}
        </Select>
      </Field>
      {canManage && (
        <div className="sm:col-span-2">
          <Button type="submit" busy={isPending('save')} disabled={!dirty || !form.name.trim()}>
            Save changes
          </Button>
        </div>
      )}
    </form>
  );
}
