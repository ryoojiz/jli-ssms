/**
 * Data gabungan lintas sekolah untuk akun pusat. Semua query berjalan di server
 * dan hanya diizinkan untuk peran `pusat` (baca saja).
 *
 * Fokus metrik tingkat tinggi: cakupan, kontinuitas kehadiran siswa/guru,
 * kecukupan kapasitas, rasio guru, komposisi guru, serapan anggaran,
 * dan kesiapan perangkat. Metrik operasional sempit (nilai, insiden, status KPI)
 * sengaja tidak ditampilkan di level pimpinan daerah.
 */
import { createServerFn } from "@tanstack/react-start";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";

type Metrik = {
  siswa: number;
  guru: number;
  rombel: number;
  kapasitas: number;
  utilisasi: number;
  buku: number;
  kehadiran: number;
  kehadiranSampel: number;
  pagu: number;
  realisasi: number;
  serapan: number;
  perangkat: number;
  perangkatOnline: number;
  kunjunganUks: number;
  audit: number;
};

/** Kapasitas ideal per rombel dipakai bila data capacity belum diisi sekolah. */
const KAPASITAS_PER_ROMBEL = 32;

const angka = (value: unknown) => Number(value ?? 0);
const persen = (bagian: number, total: number) =>
  total > 0 ? Math.round((bagian / total) * 1000) / 10 : 0;

function metrikKosong(): Metrik {
  return {
    siswa: 0,
    guru: 0,
    rombel: 0,
    kapasitas: 0,
    utilisasi: 0,
    buku: 0,
    kehadiran: 0,
    kehadiranSampel: 0,
    pagu: 0,
    realisasi: 0,
    serapan: 0,
    perangkat: 0,
    perangkatOnline: 0,
    kunjunganUks: 0,
    audit: 0,
  };
}

type PoolLike = {
  execute<T extends RowDataPacket[]>(sql: string, params?: unknown[]): Promise<[T, unknown]>;
};

/** Mengambil agregat per sekolah; schoolId mengunci hasil ke satu sekolah. */
async function kumpulkanMetrik(db: PoolLike, schoolId?: string) {
  const read = async (selectFrom: string, groupBy: string): Promise<RowDataPacket[]> => {
    const query = schoolId
      ? `${selectFrom} WHERE school_id=? ${groupBy}`
      : `${selectFrom} ${groupBy}`;
    const [rows] = await db.execute<RowDataPacket[]>(query, schoolId ? [schoolId] : []);
    return rows;
  };
  const GROUP = "GROUP BY school_id";
  const [siswa, guru, rombel, buku, perangkat, uks, absen, dana, audit] = await Promise.all([
    read("SELECT school_id,COUNT(*) n FROM students", GROUP),
    read("SELECT school_id,COUNT(*) n FROM teachers", GROUP),
    read(
      `SELECT school_id,COUNT(*) n,SUM(COALESCE(capacity,${KAPASITAS_PER_ROMBEL})) kapasitas
       FROM classes`,
      GROUP,
    ),
    read("SELECT school_id,COUNT(*) n FROM books", GROUP),
    read("SELECT school_id,COUNT(*) n,SUM(status='Online') online FROM devices", GROUP),
    read("SELECT school_id,COUNT(*) n FROM health_visits", GROUP),
    read(
      "SELECT school_id,COUNT(*) n,SUM(status IN ('Hadir','Terlambat')) hadir FROM attendance_records",
      GROUP,
    ),
    read("SELECT school_id,SUM(budget) pagu,SUM(realized) realisasi FROM budget_lines", GROUP),
    read("SELECT school_id,COUNT(*) n FROM audit_events", GROUP),
  ]);
  const peta = new Map<string, Metrik>();
  const isi = (rows: RowDataPacket[], assign: (m: Metrik, row: RowDataPacket) => void) => {
    for (const row of rows) {
      const id = String(row["school_id"]);
      const m = peta.get(id) ?? metrikKosong();
      assign(m, row);
      peta.set(id, m);
    }
  };
  isi(siswa, (m, r) => (m.siswa = angka(r["n"])));
  isi(guru, (m, r) => (m.guru = angka(r["n"])));
  isi(rombel, (m, r) => {
    m.rombel = angka(r["n"]);
    m.kapasitas = angka(r["kapasitas"]);
  });
  isi(buku, (m, r) => (m.buku = angka(r["n"])));
  isi(perangkat, (m, r) => {
    m.perangkat = angka(r["n"]);
    m.perangkatOnline = angka(r["online"]);
  });
  isi(uks, (m, r) => (m.kunjunganUks = angka(r["n"])));
  isi(absen, (m, r) => {
    m.kehadiranSampel = angka(r["n"]);
    m.kehadiran = persen(angka(r["hadir"]), m.kehadiranSampel);
  });
  isi(dana, (m, r) => {
    m.pagu = angka(r["pagu"]);
    m.realisasi = angka(r["realisasi"]);
    m.serapan = persen(m.realisasi, m.pagu);
  });
  isi(audit, (m, r) => (m.audit = angka(r["n"])));
  for (const m of peta.values()) m.utilisasi = persen(m.siswa, m.kapasitas);
  return peta;
}

function totalMetrik(m: Metrik, akumulasi: Metrik) {
  akumulasi.siswa += m.siswa;
  akumulasi.guru += m.guru;
  akumulasi.rombel += m.rombel;
  akumulasi.kapasitas += m.kapasitas;
  akumulasi.buku += m.buku;
  akumulasi.perangkat += m.perangkat;
  akumulasi.perangkatOnline += m.perangkatOnline;
  akumulasi.kunjunganUks += m.kunjunganUks;
  akumulasi.kehadiranSampel += m.kehadiranSampel;
  akumulasi.pagu += m.pagu;
  akumulasi.realisasi += m.realisasi;
  akumulasi.audit += m.audit;
}

const NAMA_BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Ags",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
const NOMOR_BULAN = new Map(NAMA_BULAN.map((nama, index) => [nama.toLowerCase(), index + 1]));

function nomorBulan(value: string) {
  const bulan = NOMOR_BULAN.get(value.trim().slice(0, 3).toLowerCase());
  return bulan ?? Number(value);
}

async function kumpulkanPerJenjang(db: PoolLike, schoolId?: string) {
  const filterKelas = schoolId ? "WHERE c.school_id=?" : "";
  const filterPenugasanKelas = schoolId ? "WHERE c.school_id=?" : "";
  const filterPenugasanMapel = schoolId ? "WHERE ta.school_id=?" : "";
  const [kelasRows, guruRows] = await Promise.all([
    db.execute<RowDataPacket[]>(
      `SELECT grade,SUM(jumlah_siswa) siswa,COUNT(*) rombel,SUM(kapasitas) kapasitas
       FROM (
         SELECT c.school_id,c.id,c.grade,COALESCE(c.capacity,${KAPASITAS_PER_ROMBEL}) kapasitas,
           COUNT(s.id) jumlah_siswa
         FROM classes c LEFT JOIN students s ON s.school_id=c.school_id AND s.class_id=c.id
         ${filterKelas}
         GROUP BY c.school_id,c.id,c.grade,c.capacity
       ) per_kelas GROUP BY grade ORDER BY grade`,
      schoolId ? [schoolId] : [],
    ),
    db.execute<RowDataPacket[]>(
      `SELECT grade,COUNT(DISTINCT teacher_id) guru FROM (
         SELECT c.school_id,c.grade,c.homeroom_teacher_id teacher_id FROM classes c
           ${filterPenugasanKelas} ${filterPenugasanKelas ? "AND" : "WHERE"} c.homeroom_teacher_id IS NOT NULL
         UNION
         SELECT ta.school_id,c.grade,ta.teacher_id FROM teacher_assignments ta
           JOIN classes c ON c.school_id=ta.school_id AND c.id=ta.class_id
           ${filterPenugasanMapel}
       ) penugasan GROUP BY grade ORDER BY grade`,
      schoolId ? (filterPenugasanKelas ? [schoolId, schoolId] : [schoolId]) : [],
    ),
  ]);
  const grades = new Map<
    number,
    { tingkat: number; siswa: number; guru: number; rombel: number; kapasitas: number }
  >(
    Array.from(
      { length: 6 },
      (_, index) =>
        [index + 1, { tingkat: index + 1, siswa: 0, guru: 0, rombel: 0, kapasitas: 0 }] as const,
    ),
  );
  for (const row of kelasRows[0]) {
    const grade = Number(row["grade"]);
    const item = grades.get(grade);
    if (!item) continue;
    item.siswa = angka(row["siswa"]);
    item.rombel = angka(row["rombel"]);
    item.kapasitas = angka(row["kapasitas"]);
  }
  for (const row of guruRows[0]) {
    const item = grades.get(Number(row["grade"]));
    if (item) item.guru = angka(row["guru"]);
  }
  return [...grades.values()];
}

async function kumpulkanTren(db: PoolLike, schoolId?: string) {
  const filter = schoolId ? "WHERE school_id=?" : "";
  const filterDaily = schoolId ? "WHERE e.school_id=?" : "";
  const [kpiRows, studentRows, teacherRows] = await Promise.all([
    db.execute<RowDataPacket[]>(
      `SELECT period_key,ROUND(AVG(attendance),1) kehadiran,
        ROUND(AVG(budget_absorption),1) serapan
       FROM kpi_trends ${filter} GROUP BY period_key`,
      schoolId ? [schoolId] : [],
    ),
    db.execute<RowDataPacket[]>(
      `SELECT MONTH(attendance_date) bulan,COUNT(*) total,
        SUM(status IN ('Hadir','Terlambat')) hadir FROM attendance_records
       ${schoolId ? "WHERE school_id=?" : ""} GROUP BY MONTH(attendance_date)`,
      schoolId ? [schoolId] : [],
    ),
    db.execute<RowDataPacket[]>(
      `SELECT MONTH(event_date) bulan,SUM(hadir) hadir,SUM(total_guru) total_guru FROM (
         SELECT e.school_id,e.event_date,COUNT(DISTINCT t.id) hadir,
           (SELECT COUNT(*) FROM teachers semua WHERE semua.school_id=e.school_id) total_guru
         FROM access_events e JOIN teachers t
           ON t.school_id=e.school_id AND t.name=e.person_name
         ${filterDaily}
         GROUP BY e.school_id,e.event_date
       ) rekap_harian GROUP BY MONTH(event_date)`,
      schoolId ? [schoolId] : [],
    ),
  ]);
  const periods = new Map<
    number,
    {
      periode: string;
      kehadiran: number | null;
      kehadiranGuru: number | null;
      serapan: number | null;
    }
  >();
  const getPeriod = (month: number) => {
    let period = periods.get(month);
    if (!period) {
      period = {
        periode: NAMA_BULAN[month - 1] ?? String(month),
        kehadiran: null,
        kehadiranGuru: null,
        serapan: null,
      };
      periods.set(month, period);
    }
    return period;
  };
  for (const row of kpiRows[0]) {
    const month = nomorBulan(String(row["period_key"]));
    if (month < 1 || month > 12) continue;
    const period = getPeriod(month);
    period.kehadiran = angka(row["kehadiran"]);
    period.serapan = angka(row["serapan"]);
  }
  for (const row of studentRows[0]) {
    const period = getPeriod(angka(row["bulan"]));
    period.kehadiran = persen(angka(row["hadir"]), angka(row["total"]));
  }
  for (const row of teacherRows[0]) {
    const period = getPeriod(angka(row["bulan"]));
    period.kehadiranGuru = persen(angka(row["hadir"]), angka(row["total_guru"]));
  }
  return [...periods.entries()].sort(([a], [b]) => a - b).map(([, period]) => period);
}

export const getPusatSnapshot = createServerFn({ method: "GET" }).handler(async () => {
  const { requireIdentity } = await import("@/db/auth.server");
  const { mysqlPool } = await import("@/db/mysql.server");
  await requireIdentity(["pusat"]);
  const db = mysqlPool();
  const [schoolRows, komposisiRows, kehadiranGuruRows] = await Promise.all([
    db.execute<RowDataPacket[]>(
      "SELECT id,name,npsn,short_address,address,principal_name,academic_year,semester,data_mode,latitude,longitude FROM schools ORDER BY name",
    ),
    db.execute<RowDataPacket[]>(
      "SELECT employment_status status,COUNT(*) n FROM teachers GROUP BY employment_status ORDER BY employment_status",
    ),
    db.execute<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT CONCAT(e.school_id,'|',t.id,'|',e.event_date)) n
       FROM access_events e JOIN teachers t
         ON t.school_id=e.school_id AND t.name=e.person_name`,
    ),
  ]);
  const [metrik, perJenjang, tren] = await Promise.all([
    kumpulkanMetrik(db as PoolLike),
    kumpulkanPerJenjang(db as PoolLike),
    kumpulkanTren(db as PoolLike),
  ]);
  const sekolah = schoolRows[0].map((row) => {
    const id = String(row["id"]);
    const m = metrik.get(id) ?? metrikKosong();
    return {
      id,
      nama: String(row["name"]),
      npsn: row["npsn"] ? String(row["npsn"]) : "—",
      alamat: String(row["short_address"] ?? row["address"] ?? ""),
      kepalaSekolah: row["principal_name"] ? String(row["principal_name"]) : "—",
      tahunAjaran: row["academic_year"] ? String(row["academic_year"]) : "—",
      semester: row["semester"] ? String(row["semester"]) : "—",
      dataMode: String(row["data_mode"] ?? "operasional"),
      latitude: row["latitude"] === null ? null : angka(row["latitude"]),
      longitude: row["longitude"] === null ? null : angka(row["longitude"]),
      ...m,
      adaData: m.siswa > 0 || m.guru > 0 || m.kehadiranSampel > 0,
    };
  });
  const total = metrikKosong();
  for (const s of sekolah) totalMetrik(s, total);
  total.kehadiran = persen(
    sekolah.reduce((sum, s) => sum + (s.kehadiran * s.kehadiranSampel) / 100, 0),
    total.kehadiranSampel,
  );
  total.utilisasi = persen(total.siswa, total.kapasitas);
  total.serapan = persen(total.realisasi, total.pagu);
  return {
    sekolah,
    total,
    perJenjang,
    komposisiGuru: komposisiRows[0].map((r) => ({
      status: String(r["status"] ?? "—"),
      jumlah: angka(r["n"]),
    })),
    kehadiranGuru: angka(kehadiranGuruRows[0][0]?.["n"]),
    tren,
    dibuatPada: new Date().toISOString(),
  };
});

export const getPusatSchoolDetail = createServerFn({ method: "GET" })
  .inputValidator((value) => z.object({ schoolId: z.string().min(1).max(32) }).parse(value))
  .handler(async ({ data }) => {
    const { requireIdentity } = await import("@/db/auth.server");
    const { mysqlPool } = await import("@/db/mysql.server");
    await requireIdentity(["pusat"]);
    const db = mysqlPool();
    const sid = data.schoolId;
    const [schoolRows] = await db.execute<RowDataPacket[]>(
      "SELECT id,name,npsn,address,short_address,principal_name,academic_year,semester,data_mode FROM schools WHERE id=?",
      [sid],
    );
    const school = schoolRows[0];
    if (!school) throw new Error("Sekolah tidak ditemukan.");
    const metrik = (await kumpulkanMetrik(db as PoolLike, sid)).get(sid) ?? metrikKosong();
    const read = async (sql: string) => (await db.execute<RowDataPacket[]>(sql, [sid]))[0];
    const [
      kelasRows,
      absenRows,
      absenKelasRows,
      absenGuruRows,
      anggaranRows,
      perangkatRows,
      guruRows,
      auditRows,
      perJenjang,
      tren,
    ] = await Promise.all([
      read(
        `SELECT c.id,c.name,c.grade,COUNT(s.id) n,COALESCE(c.capacity,${KAPASITAS_PER_ROMBEL}) kapasitas
           FROM classes c LEFT JOIN students s ON s.school_id=c.school_id AND s.class_id=c.id
           WHERE c.school_id=? GROUP BY c.id,c.name,c.grade,c.capacity ORDER BY c.grade,c.name`,
      ),
      read(
        `SELECT attendance_date tanggal,COUNT(*) total,
            SUM(status IN ('Hadir','Terlambat')) hadir FROM attendance_records
           WHERE school_id=? GROUP BY attendance_date ORDER BY attendance_date DESC LIMIT 20`,
      ),
      read(
        `SELECT a.attendance_date tanggal,c.id class_id,c.name kelas,c.grade,
            COUNT(*) total,SUM(a.status IN ('Hadir','Terlambat')) hadir
           FROM attendance_records a JOIN classes c
             ON c.school_id=a.school_id AND c.id=a.class_id
           WHERE a.school_id=?
           GROUP BY a.attendance_date,c.id,c.name,c.grade
           ORDER BY a.attendance_date DESC,c.grade,c.name LIMIT 60`,
      ),
      read(
        `SELECT e.event_date tanggal,COUNT(DISTINCT t.id) hadir,
            (SELECT COUNT(*) FROM teachers semua WHERE semua.school_id=e.school_id) total_guru
           FROM access_events e JOIN teachers t
             ON t.school_id=e.school_id AND t.name=e.person_name
           WHERE e.school_id=? GROUP BY e.school_id,e.event_date
           ORDER BY e.event_date DESC LIMIT 20`,
      ),
      read("SELECT program,budget,realized FROM budget_lines WHERE school_id=? ORDER BY id"),
      read("SELECT name,type,location,status FROM devices WHERE school_id=? ORDER BY name"),
      read(
        "SELECT employment_status status,COUNT(*) n FROM teachers WHERE school_id=? GROUP BY employment_status ORDER BY employment_status",
      ),
      read(
        "SELECT actor,action_name,occurred_at FROM audit_events WHERE school_id=? ORDER BY occurred_at DESC LIMIT 10",
      ),
      kumpulkanPerJenjang(db as PoolLike, sid),
      kumpulkanTren(db as PoolLike, sid),
    ]);
    return {
      sekolah: {
        id: sid,
        nama: String(school["name"]),
        npsn: school["npsn"] ? String(school["npsn"]) : "—",
        alamat: String(school["short_address"] ?? school["address"] ?? ""),
        kepalaSekolah: school["principal_name"] ? String(school["principal_name"]) : "—",
        tahunAjaran: school["academic_year"] ? String(school["academic_year"]) : "—",
        semester: school["semester"] ? String(school["semester"]) : "—",
        dataMode: String(school["data_mode"] ?? "operasional"),
      },
      metrik,
      perJenjang,
      tren,
      kelas: kelasRows.map((r) => ({
        id: String(r["id"]),
        nama: String(r["name"]),
        tingkat: angka(r["grade"]),
        siswa: angka(r["n"]),
        kapasitas: angka(r["kapasitas"]),
      })),
      kehadiran: absenRows.map((r) => ({
        tanggal: String(r["tanggal"]).slice(0, 10),
        total: angka(r["total"]),
        persen: persen(angka(r["hadir"]), angka(r["total"])),
      })),
      kehadiranPerKelas: absenKelasRows.map((r) => ({
        tanggal: String(r["tanggal"]).slice(0, 10),
        kelas: String(r["kelas"]),
        tingkat: angka(r["grade"]),
        total: angka(r["total"]),
        persen: persen(angka(r["hadir"]), angka(r["total"])),
      })),
      kehadiranGuru: absenGuruRows.map((r) => ({
        tanggal: String(r["tanggal"]).slice(0, 10),
        hadir: angka(r["hadir"]),
        total: angka(r["total_guru"]),
        persen: persen(angka(r["hadir"]), angka(r["total_guru"])),
      })),
      anggaran: anggaranRows.map((r) => ({
        program: String(r["program"]),
        pagu: angka(r["budget"]),
        realisasi: angka(r["realized"]),
        serapan: persen(angka(r["realized"]), angka(r["budget"])),
      })),
      perangkat: perangkatRows.map((r) => ({
        nama: String(r["name"]),
        tipe: String(r["type"]),
        lokasi: String(r["location"]),
        status: String(r["status"]),
      })),
      komposisiGuru: guruRows.map((r) => ({
        status: String(r["status"] ?? "—"),
        jumlah: angka(r["n"]),
      })),
      audit: auditRows.map((r) => ({
        aktor: String(r["actor"]),
        aksi: String(r["action_name"]),
        waktu: String(r["occurred_at"]),
      })),
    };
  });
