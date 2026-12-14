import "dotenv/config";
import mysql from "mysql2/promise";
import { createDemoSchoolDataset } from "../src/lib/demo-school-data.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL wajib diisi sebelum seed simulasi.");
if (process.env.CONFIRM_SYNTHETIC_SEED !== "yes")
  throw new Error("Set CONFIRM_SYNTHETIC_SEED=yes untuk menjalankan seed data simulasi.");

const sekolah = [
  { id: "SDN-MGR-09", name: "SDN 09 Manggarai" },
  { id: "SIM-SCHOOL-01", name: "Sekolah 1 (Simulasi)", latitude: -6.312, longitude: 106.827 },
  { id: "SIM-SCHOOL-02", name: "Sekolah 2 (Simulasi)", latitude: -6.307, longitude: 106.834 },
  { id: "SIM-SCHOOL-03", name: "Sekolah 3 (Simulasi)", latitude: -6.319, longitude: 106.819 },
  { id: "SIM-SCHOOL-04", name: "Sekolah 4 (Simulasi)", latitude: -6.322, longitude: 106.831 },
  { id: "SIM-SCHOOL-05", name: "Sekolah 5 (Simulasi)", latitude: -6.304, longitude: 106.822 },
] as const;

const db = await mysql.createConnection(url);

async function insertRows(
  table: string,
  columns: readonly string[],
  rows: readonly Record<string, unknown>[],
) {
  for (let start = 0; start < rows.length; start += 400) {
    const batch = rows.slice(start, start + 400);
    const tuple = `(${columns.map(() => "?").join(",")})`;
    const values = batch.flatMap((row) => columns.map((column) => row[column]));
    await db.execute(
      `INSERT INTO ${table} (${columns.join(",")}) VALUES ${batch.map(() => tuple).join(",")}
       ON DUPLICATE KEY UPDATE ${columns[0]}=${columns[0]}`,
      values,
    );
  }
}

try {
  await db.beginTransaction();
  for (const [schoolIndex, target] of sekolah.entries()) {
    if (target.id === "SDN-KBG-01")
      throw new Error("Sekolah Kebagusan tidak boleh menerima data simulasi.");

    const [existingSchools] = await db.execute<mysql.RowDataPacket[]>(
      "SELECT id,data_mode FROM schools WHERE id=? FOR UPDATE",
      [target.id],
    );
    if (!existingSchools.length) {
      if (!("latitude" in target))
        throw new Error(`Sekolah ${target.id} belum terdaftar; seed simulasi dibatalkan.`);
      await db.execute(
        `INSERT INTO schools (id,name,address,short_address,latitude,longitude,data_mode)
         VALUES (?,?,?, ?,?,?, 'simulasi')`,
        [
          target.id,
          target.name,
          "Lokasi sekolah contoh untuk presentasi (data simulasi)",
          "Lokasi simulasi",
          target.latitude,
          target.longitude,
        ],
      );
    }

    const alreadySimulated = existingSchools[0]?.["data_mode"] === "simulasi";
    for (const table of ["teachers", "classes", "students"] as const) {
      const [counts] = await db.execute<mysql.RowDataPacket[]>(
        `SELECT COUNT(*) total, SUM(id NOT LIKE 'SIM-%') non_simulasi FROM ${table} WHERE school_id=?`,
        [target.id],
      );
      if (Number(counts[0]?.["non_simulasi"] ?? 0) > 0)
        throw new Error(
          `${target.id} sudah memiliki data operasional ${table}; tidak akan dicampur dengan simulasi.`,
        );
    }
    for (const [table, column] of [
      ["attendance_records", "student_id"],
      ["access_events", "row_key"],
      ["budget_lines", "id"],
    ] as const) {
      const [counts] = await db.execute<mysql.RowDataPacket[]>(
        `SELECT COUNT(*) total, SUM(${column} NOT LIKE 'SIM-%') non_simulasi FROM ${table} WHERE school_id=?`,
        [target.id],
      );
      if (Number(counts[0]?.["non_simulasi"] ?? 0) > 0)
        throw new Error(
          `${target.id} sudah memiliki data operasional ${table}; tidak akan dicampur dengan simulasi.`,
        );
    }
    const [existingTrends] = await db.execute<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) total FROM kpi_trends WHERE school_id=?",
      [target.id],
    );
    if (!alreadySimulated && Number(existingTrends[0]?.["total"] ?? 0) > 0)
      throw new Error(
        `${target.id} sudah memiliki tren KPI operasional; tidak akan dicampur dengan simulasi.`,
      );

    await db.execute("UPDATE schools SET data_mode='simulasi' WHERE id=?", [target.id]);
    const data = createDemoSchoolDataset(schoolIndex, target.name);
    const scoped = <T extends Record<string, unknown>>(rows: readonly T[]) =>
      rows.map((row) => ({ school_id: target.id, ...row }));

    await insertRows(
      "teachers",
      ["school_id", "id", "name", "employment_status", "homeroom_class"],
      scoped(data.teachers),
    );
    await insertRows(
      "classes",
      ["school_id", "id", "name", "grade", "group_name", "room", "capacity", "homeroom_teacher_id"],
      scoped(data.classes),
    );
    await insertRows(
      "students",
      ["school_id", "id", "nisn", "name", "sex", "class_id", "address"],
      scoped(data.students),
    );
    await insertRows(
      "attendance_records",
      ["school_id", "student_id", "attendance_date", "class_id", "status", "source"],
      scoped(data.attendance.map((row) => ({ ...row, source: "Simulasi" }))),
    );
    await insertRows(
      "access_events",
      [
        "school_id",
        "row_key",
        "event_date",
        "event_time",
        "person_name",
        "role_name",
        "access_point",
        "direction_name",
        "method_name",
      ],
      scoped(data.teacherEvents),
    );
    await insertRows(
      "budget_lines",
      ["school_id", "id", "code", "program", "budget", "realized"],
      [
        {
          school_id: target.id,
          id: "SIM-BUDGET",
          code: "SIM-BOS",
          program: "Anggaran pendidikan (simulasi)",
          budget: 100_000_000,
          realized: 88_000_000,
        },
      ],
    );
    await insertRows(
      "kpi_trends",
      ["school_id", "period_key", "attendance", "grade_average", "budget_absorption"],
      scoped(data.trends),
    );
    console.log(`${target.id}: 100 murid, 12 rombel, data simulasi ditambahkan.`);
  }
  await db.commit();
  console.log("Seed simulasi selesai. Data produksi Kebagusan tidak diubah.");
} catch (error) {
  await db.rollback();
  throw error;
} finally {
  await db.end();
}
