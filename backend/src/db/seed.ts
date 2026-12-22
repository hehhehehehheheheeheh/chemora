import { and, eq, isNull, or } from 'drizzle-orm';
import { env } from '../config/env.js';
import { findTeacherByIdentifier } from '../modules/admin-auth/adminAuth.repository.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';
import { closeDb, db } from './index.js';
import { grades, students, teachers } from './schema.js';

const INITIAL_GRADES = [
  { id: 10, name: 'Hóa học 10', slug: 'hoa-10', colorToken: 'grade-10' },
  { id: 11, name: 'Hóa học 11', slug: 'hoa-11', colorToken: 'grade-11' },
  { id: 12, name: 'Hóa học 12', slug: 'hoa-12', colorToken: 'grade-12' },
] as const;

type SeedOutcome = 'created' | 'existing' | 'attached_username';

async function runSeed(): Promise<void> {
  const adminOnly = process.argv.includes('--admin-only');
  const email = env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const username = env.SEED_ADMIN_USERNAME ?? 'admin';
  const password = env.SEED_ADMIN_PASSWORD;
  const fullName = env.SEED_ADMIN_NAME?.trim();

  if (!email || !password || !fullName) {
    console.error(
      'Thiếu biến môi trường bắt buộc để khởi tạo tài khoản Owner: SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (12–200 ký tự), SEED_ADMIN_NAME.',
    );
    process.exitCode = 1;
    return;
  }

  try {
    if (!adminOnly) {
      for (const grade of INITIAL_GRADES) {
        await db
          .insert(grades)
          .values(grade)
          .onConflictDoUpdate({
            target: grades.id,
            set: {
              name: grade.name,
              slug: grade.slug,
              colorToken: grade.colorToken,
            },
          });
      }
      console.log('Đã đồng bộ 3 khối lớp: Hóa học 10, 11, 12.');
    }

    const passwordHash = await hashPassword(password);

    const txResult = db.transaction(
      (tx) => {
        const studentConflict = tx
          .select({ id: students.id })
          .from(students)
          .where(or(eq(students.email, email), eq(students.username, username)))
          .get();

        if (studentConflict) {
          return { kind: 'conflict' as const, reason: 'Xung đột tài khoản học sinh đã tồn tại.' };
        }

        const existingTeachers = tx
          .select({
            id: teachers.id,
            email: teachers.email,
            username: teachers.username,
            passwordHash: teachers.passwordHash,
            role: teachers.role,
            isActive: teachers.isActive,
          })
          .from(teachers)
          .where(or(eq(teachers.email, email), eq(teachers.username, username)))
          .all();

        if (existingTeachers.length === 0) {
          const inserted = tx
            .insert(teachers)
            .values({
              email,
              username,
              passwordHash,
              fullName,
              role: 'owner',
              isActive: true,
            })
            .onConflictDoNothing()
            .returning({ id: teachers.id })
            .get();

          if (!inserted) {
            return { kind: 'conflict' as const, reason: 'Xung đột ràng buộc duy nhất khi tạo tài khoản.' };
          }
          return { kind: 'created' as const };
        }

        if (existingTeachers.length > 1) {
          return {
            kind: 'conflict' as const,
            reason: 'Email và tên đăng nhập thuộc về hai tài khoản quản trị khác nhau.',
          };
        }

        return { kind: 'existing_check' as const, record: existingTeachers[0]! };
      },
      { behavior: 'immediate' },
    );

    let outcome: SeedOutcome;

    if (txResult.kind === 'conflict') {
      console.error(`Không thể cấp tài khoản Owner: ${txResult.reason} Không tự động ghi đè.`);
      process.exitCode = 1;
      return;
    }

    if (txResult.kind === 'created') {
      outcome = 'created';
    } else {
      const record = txResult.record;
      const passwordMatches = await verifyPassword(record.passwordHash, password);
      if (
        record.role !== 'owner' ||
        !record.isActive ||
        record.email !== email ||
        !passwordMatches
      ) {
        console.error(
          'Xung đột tài khoản seed: tài khoản đã tồn tại nhưng không khớp vai trò Owner hoạt động, email hoặc mật khẩu. Không tự động ghi đè.',
        );
        process.exitCode = 1;
        return;
      }

      if (record.username === username) {
        outcome = 'existing';
      } else if (record.username === null) {
        const attached = db.transaction(
          (tx) => {
            const studentDup = tx
              .select({ id: students.id })
              .from(students)
              .where(eq(students.username, username))
              .get();
            if (studentDup) return false;

            const teacherDup = tx
              .select({ id: teachers.id })
              .from(teachers)
              .where(eq(teachers.username, username))
              .get();
            if (teacherDup) return false;

            const updated = tx
              .update(teachers)
              .set({ username })
              .where(and(eq(teachers.id, record.id), isNull(teachers.username)))
              .returning({ id: teachers.id })
              .get();

            return Boolean(updated);
          },
          { behavior: 'immediate' },
        );

        if (!attached) {
          console.error(
            'Không thể gắn tên đăng nhập cho tài khoản Owner hiện có do xung đột dữ liệu. Không tự động ghi đè.',
          );
          process.exitCode = 1;
          return;
        }
        outcome = 'attached_username';
      } else {
        console.error(
          'Xung đột tài khoản seed: tài khoản Owner đã có tên đăng nhập khác. Không tự động ghi đè.',
        );
        process.exitCode = 1;
        return;
      }
    }

    // Readback verification through existing auth lookup + password verifier
    const verifiedRecord = await findTeacherByIdentifier(username);
    const verifiedPassword = verifiedRecord
      ? await verifyPassword(verifiedRecord.passwordHash, password)
      : false;

    if (
      !verifiedRecord ||
      verifiedRecord.username !== username ||
      verifiedRecord.email !== email ||
      verifiedRecord.role !== 'owner' ||
      !verifiedRecord.isActive ||
      !verifiedPassword
    ) {
      console.error('Xác minh sau khi cấp tài khoản Owner thất bại.');
      process.exitCode = 1;
      return;
    }

    const statusLabel =
      outcome === 'created'
        ? 'Đã tạo mới'
        : outcome === 'attached_username'
          ? 'Đã gắn tên đăng nhập cho'
          : 'Đã tồn tại và khớp';

    console.log(
      `${statusLabel} tài khoản Owner (username="${verifiedRecord.username}", email="${verifiedRecord.email}", role="${verifiedRecord.role}", active=true, verified=true).`,
    );
  } finally {
    await closeDb();
  }
}

runSeed().catch((err: unknown) => {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : 'UNKNOWN';
  console.error(`Lỗi khi chạy seed (code=${code}).`);
  process.exit(1);
});
