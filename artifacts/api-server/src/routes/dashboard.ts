import { Router, type IRouter } from "express";
import {
  db,
  memosTable,
  playbooksTable,
  rolesTable,
  goalsTable,
  meetingsTable,
  projectsTable,
  tasksTable,
  type Memo,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { getOrg } from "../middlewares/tenancy";
const router: IRouter = Router();

function serializeMemo(m: Memo) {
  return {
    id: m.id,
    title: m.title,
    body: m.body,
    author: m.author,
    category: m.category,
    pinned: m.pinned,
    createdAt: m.createdAt.toISOString(),
  };
}

router.get("/dashboard/summary", async (req, res) => {
  const { organizationId } = getOrg(req);
  const [memos, playbooks, roles, goals, meetings, projects, tasks] =
    await Promise.all([
      db.select().from(memosTable).where(eq(memosTable.organizationId, organizationId)),
      db.select().from(playbooksTable).where(eq(playbooksTable.organizationId, organizationId)),
      db.select().from(rolesTable).where(eq(rolesTable.organizationId, organizationId)),
      db.select().from(goalsTable).where(eq(goalsTable.organizationId, organizationId)),
      db.select().from(meetingsTable).where(eq(meetingsTable.organizationId, organizationId)),
      db.select().from(projectsTable).where(eq(projectsTable.organizationId, organizationId)),
      db.select().from(tasksTable).where(eq(tasksTable.organizationId, organizationId)),
    ]);

  const pinnedMemos = memos
    .filter((m) => m.pinned)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5)
    .map(serializeMemo);

  const activeProjectsRows = projects.filter((p) => p.status === "active");
  const activeProjects = activeProjectsRows.map((p) => {
    const pTasks = tasks.filter((t) => t.projectId === p.id);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      owner: p.owner,
      dueDate: p.dueDate ?? null,
      taskCount: pTasks.length,
      doneCount: pTasks.filter((t) => t.done).length,
    };
  });

  const cadenceRank: Record<string, number> = {
    daily: 0,
    weekly: 1,
    monthly: 2,
    quarterly: 3,
  };
  const upcomingMeetings = [...meetings]
    .sort((a, b) => {
      const da = a.nextDate ?? "";
      const db_ = b.nextDate ?? "";
      if (da && db_) return da.localeCompare(db_);
      if (da) return -1;
      if (db_) return 1;
      return (cadenceRank[a.cadence] ?? 9) - (cadenceRank[b.cadence] ?? 9);
    })
    .slice(0, 5)
    .map((m) => ({ ...m, nextDate: m.nextDate ?? null }));

  res.json({
    memoCount: memos.length,
    playbookCount: playbooks.length,
    roleCount: roles.length,
    goalCount: goals.length,
    meetingCount: meetings.length,
    activeProjectCount: activeProjectsRows.length,
    openTaskCount: tasks.filter((t) => !t.done).length,
    pinnedMemos,
    activeProjects,
    upcomingMeetings,
  });
});

export default router;
