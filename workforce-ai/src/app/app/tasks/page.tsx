import { TaskList } from '@/components/task-list';
import { PageHeader } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { can } from '@/server/auth/rbac';
import { listTasks } from '@/server/tasks';

export const metadata = { title: 'Approvals' };

export default async function TasksPage() {
  const session = await requireSession('tasks:read');
  const tasks = await listTasks(session.orgId);
  return (
    <>
      <PageHeader eyebrow="Human in the loop" title="Approvals & tasks" description="Actions wait here until a person decides. An approved action runs once, and its result is checked before it is reported as done." />
      <TaskList tasks={tasks} canDecide={can(session.role, 'tasks:decide')} />
    </>
  );
}
