import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { departments, faculty, users } from '../../../db/schema.ts';
import { requireAuth } from '../../../middleware/auth.ts';
import { handleRouteError, parsePagination } from '../../../lib/errors.ts';

const router = Router();

router.get('/departments', requireAuth, async (_req, res) => {
  try {
    const items = await db
      .select({
        id: departments.id,
        code: departments.code,
        name: departments.name,
        hodName: departments.hodName,
        adoptionPct: departments.adoptionPct,
      })
      .from(departments)
      .orderBy(asc(departments.code));
    return res.json({ items });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load departments.');
  }
});

router.get('/staff', requireAuth, async (req, res) => {
  try {
    const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>, 20, 50);
    const deptFilter = typeof req.query['department'] === 'string' ? req.query['department'].trim().toUpperCase() : '';
    const search = typeof req.query['q'] === 'string' ? req.query['q'].trim().toLowerCase() : '';

    const rows = await db
      .select({
        id: faculty.id,
        employeeCode: faculty.employeeCode,
        fullName: users.fullName,
        email: users.email,
        designation: faculty.designation,
        departmentCode: departments.code,
        departmentName: departments.name,
        officeHours: faculty.officeHours,
        room: faculty.room,
        availability: faculty.availability,
        teachingLoadHrs: faculty.teachingLoadHrs,
      })
      .from(faculty)
      .innerJoin(users, eq(faculty.userId, users.id))
      .innerJoin(departments, eq(faculty.departmentId, departments.id))
      .orderBy(asc(users.fullName));

    const filtered = rows.filter((row) => {
      if (deptFilter && deptFilter !== 'ALL' && row.departmentCode !== deptFilter) {
        return false;
      }
      if (search) {
        return (
          row.fullName.toLowerCase().includes(search) ||
          row.designation.toLowerCase().includes(search) ||
          row.departmentCode.toLowerCase().includes(search)
        );
      }
      return true;
    });

    return res.json({
      items: filtered.slice(offset, offset + limit),
      total: filtered.length,
      page,
      limit,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load staff directory.');
  }
});

export default router;
