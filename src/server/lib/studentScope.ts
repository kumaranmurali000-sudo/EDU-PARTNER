import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { students } from '../../db/schema.ts';
import type { HydratedAppUser } from '../../db/users.ts';

export async function resolveTargetStudentId(
  appUser: HydratedAppUser,
  requestedStudentId?: unknown,
): Promise<number | null> {
  // Students can strictly access only their own records
  if (appUser.role === 'student') {
    return appUser.studentId;
  }

  // Admin / faculty may pass a specific studentId when inspecting records
  const parsed = Number(requestedStudentId);
  if (Number.isInteger(parsed) && parsed > 0) {
    const existing = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, parsed))
      .limit(1);
    if (existing[0]) return existing[0].id;
  }

  // Default to the seeded primary demo student for admin/faculty portal previews
  const demo = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.rollNo, '21CSE048'))
    .limit(1);
  if (demo[0]) return demo[0].id;

  const first = await db.select({ id: students.id }).from(students).limit(1);
  return first[0]?.id ?? null;
}
