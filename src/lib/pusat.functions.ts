/**
 * Data gabungan lintas sekolah untuk akun pusat. Semua query berjalan di server
 * dan hanya diizinkan untuk peran `pusat` (baca saja).
 *
 * Fokus metrik tingkat tinggi: cakupan, kapasitas kursi per rombel,
 * rasio siswa–guru, kontinuitas kehadiran, dan serapan anggaran (pagu vs realisasi).
 *
 * Sumber data:
 * - Kapasitas kursi  : `classes.capacity` per rombel. Bila sekolah belum mengisi
 *                      kolom tersebut, dipakai asumsi KAPASITAS_PER_ROMBEL dan
 *                      jumlah rombel tanpa kapasitas ikut dilaporkan agar tidak
 *                      terbaca sebagai data riil.
 * - Rasio siswa–guru : COUNT(students) dibanding COUNT(teachers), dibulatkan ke atas.
 * - Serapan anggaran : `budget_lines.budget` (pagu) dan `budget_lines.realized`.
 *
 * Metrik operasional sempit (nilai, insiden, status KPI, perangkat) sengaja tidak
 * ditampilkan di level pimpinan daerah.
 */
import { createServerFn } from "@tanstack/react-start";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";

type Metrik = {
  siswa: number;
  guru: number;
  rombel: number;
  kapasitas: number;
  rombelTanpaKapasitas: number;
  kelasPenuh: number;
  utilisasi: number;
  buku: number;
  kehadiran: number;
  kehadiranSampel: number;
  pagu: number;
  realisasi: number;
  serapan: number;
  laporAnggaran: boolean;
  kunjunganUks: number;
  audit: number;
};

/** Kapasitas ideal per rombel dipakai bila data capacity belum diisi sekolah. */
const KAPASITAS_PER_ROMBEL = 32;

const angka = (value: unknown) => Number(value ?? 0);
const persen = (bagian: number, total: number) =>
  total > 0 ? Math.round((bagian / total) * 1000) / 10 : 0;

/** Rasio siswa dibanding guru, selalu dibulatkan ke atas. */
const rasioBulat = (siswa: number, guru: number) => (guru > 0 ? Math.ceil(siswa / guru) : 0);

function metrikKosong(): Metrik {
  return {
    siswa: 0,
    guru: 0,
    rombel: 0,
    kapasitas: 0,
    rombelTanpaKapasitas: 0,
    kelasPenuh: 0,
    utilisasi: 0,
    buku: 0,
    kehadiran: 0,
    kehadiranSampel: 0,
    pagu: 0,
    realisasi: 0,
    serapan: 0,
    laporAnggaran: false,
    kunjunganUks: 0,
    audit: 0,
  };
}

type PoolLike = {
  execute<T extends RowDataPacket[]>(sql: string, params?: unknown[]): Promise<[T, unknown]>;
};

/** Agregat per rombel: kapasitas, rombel tanpa kapasitas, dan rombel penuh. */
const QUERY_KELAS = `
  SELECT c.school_id,
    COUNT(*) rombel,
    SUM(COALESCE(c.capacity,${KAPASITAS_PER_ROMBEL})) kapasitas,
    SUM(c.capacity IS NULL) tanpa_kapasitas,
    SUM(COALESCE(t.n,0)) siswa_kelas,
    SUM(COALESCE(t.n,0) > COALESCE(c.capacity,${KAPASITAS_PER_ROMBEL})) penuh
  FROM classes c
  LEFT JOIN (
    SELECT school_id,class_id,COUNT(*) n FROM students GROUP BY school_id,class_id
  ) t ON t.school_id=c.school_id AND t.class_id=c.id`;

/** Mengambil agregat per sekolah; schoolId mengunci hasil ke satu sekolah. */
async function kumpulkanMetrik(db: PoolLike, schoolId?: string) {
  const params = schoolId ? [schoolId] : [];
  const read = async (selectFrom: string, filterOn: string, groupBy: string) => {
    const query = schoolId
      ? `${selectFrom} WHERE ${filterOn}=? ${groupBy}`
      : `${selectFrom} ${groupBy}`;
    const [rows] = await db.execute<RowDataPacket[]>(query, params);
    return rows;
  };
  const GROUP = "GROUP BY school_id";
  const [siswa, guru, kelas, buku, uks, absen, dana, audit] = await Promise.all([
    read("SELECT school_id,COUNT(*) n FROM students", "school_id", GROUP),
    read("SELECT school_id,COUNT(*) n FROM teachers", "school_id", GROUP),
    schoolId
      ? db
          .execute<RowDataPacket[]>(`${QUERY_KELAS} WHERE c.school_id=? GROUP BY c.school_id`, [
            schoolId,
          ])
          .then(([rows]) => rows)
      : db.execute<RowDataPacket[]>(`${QUERY_KELAS} GROUP BY c.school_id`).then(([rows]) => rows),
    read("SELECT school_id,COUNT(*) n FROM books", "school_id", GROUP),
    read("SELECT school_id,COUNT(*) n FROM health_visits", "school_id", GROUP),
    read(
      "SELECT school_id,COUNT(*) n,SUM(status IN ('Hadir','Terlambat')) hadir FROM attendance_records",
      "school_id",
      GROUP,
    ),
    read(
      "SELECT school_id,SUM(budget) pagu,SUM(realized) realisasi FROM budget_lines",
      "school_id",
      GROUP,
    ),
    read("SELECT school_id,COUNT(*) n FROM audit_events", "school_id", GROUP),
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
  isi(kelas, (m, r) => {
    m.rombel = angka(r["rombel"]);
    m.kapasitas = angka(r["kapasitas"]);
    m.rombelTanpaKapasitas = angka(r["tanpa_kapasitas"]);
    m.kelasPenuh = angka(r["penuh"]);
  });
  isi(buku, (m, r) => (m.buku = angka(r["n"])));
  isi(uks, (m, r) => (m.kunjunganUks = angka(r["n"])));
  isi(absen, (m, r) => {
    m.kehadiranSampel = angka(r["n"]);
    m.kehadiran = persen(angka(r["hadir"]), m.kehadiranSampel);
  });
  isi(dana, (m, r) => {
    m.pagu = angka(r["pagu"]);
    m.realisasi = angka(r["realisasi"]);
    m.serapan = persen(m.realisasi, m.pagu);
    m.laporAnggaran = m.pagu > 0;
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
  akumulasi.rombelTanpaKapasitas += m.rombelTanpaKapasitas;
  akumulasi.kelasPenuh += m.kelasPenuh;
  akumulasi.buku += m.buku;
  akumulasi.kunjunganUks += m.kunjunganUks;
  akumulasi.kehadiranSampel += m.kehadiranSampel;
  akumulasi.pagu += m.pagu;
  akumulasi.realisasi += m.realisasi;
  akumulasi.audit += m.audit;
}

export const getPusatSnapshot = createServerFn({ method: "GET" }).handler(async () => {
  const { requireIdentity } = await import("@/db/auth.server");
  const { mysqlPool } = await import("@/db/mysql.server");
  await requireIdentity(["pusat"]);
  const db = mysqlPool();
  const [schoolRows, komposisiRows, programRows] = await Promise.all([
    db.execute<RowDataPacket[]>(
      "SELECT id,name,npsn,short_address,address,principal_name,academic_year,semester FROM schools ORDER BY name",
    ),
    db.execute<RowDataPacket[]>(
      "SELECT employment_status status,COUNT(*) n FROM teachers GROUP BY employment_status ORDER BY employment_status",
    ),
    db.execute<RowDataPacket[]>(
      `SELECT program,SUM(budget) pagu,SUM(realized) realisasi FROM budget_lines
       GROUP BY program ORDER BY pagu DESC`,
    ),
  ]);
  const metrik = await kumpulkanMetrik(db as PoolLike);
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
      ...m,
      rasio: rasioBulat(m.siswa, m.guru),
      adaData: m.siswa > 0 || m.guru > 0 || m.kehadiranSampel > 0 || m.pagu > 0,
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
  total.laporAnggaran = total.pagu > 0;
  return {
    sekolah,
    total,
    rasio: rasioBulat(total.siswa, total.guru),
    sekolahMelapor: {
      data: sekolah.filter((s) => s.adaData).length,
      anggaran: sekolah.filter((s) => s.laporAnggaran).length,
      kehadiran: sekolah.filter((s) => s.kehadiranSampel > 0).length,
    },
    komposisiGuru: komposisiRows[0].map((r) => ({
      status: String(r["status"] ?? "—"),
      jumlah: angka(r["n"]),
    })),
    programAnggaran: programRows[0].map((r) => ({
      program: String(r["program"]),
      pagu: angka(r["pagu"]),
      realisasi: angka(r["realisasi"]),
      serapan: persen(angka(r["realisasi"]), angka(r["pagu"])),
    })),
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
      "SELECT id,name,npsn,address,short_address,principal_name,academic_year,semester FROM schools WHERE id=?",
      [sid],
    );
    const school = schoolRows[0];
    if (!school) throw new Error("Sekolah tidak ditemukan.");
    const metrik = (await kumpulkanMetrik(db as PoolLike, sid)).get(sid) ?? metrikKosong();
    const read = async (sql: string) => (await db.execute<RowDataPacket[]>(sql, [sid]))[0];
    const [kelasRows, absenRows, anggaranRows, guruRows, auditRows] = await Promise.all([
      read(
        `SELECT c.id,c.name,c.grade,c.capacity,COUNT(s.id) n
         FROM classes c LEFT JOIN students s ON s.school_id=c.school_id AND s.class_id=c.id
         WHERE c.school_id=? GROUP BY c.id,c.name,c.grade,c.capacity ORDER BY c.grade,c.name`,
      ),
      read(
        `SELECT attendance_date tanggal,COUNT(*) total,
          SUM(status IN ('Hadir','Terlambat')) hadir FROM attendance_records
         WHERE school_id=? GROUP BY attendance_date ORDER BY attendance_date DESC LIMIT 20`,
      ),
      read(
        "SELECT program,budget,realized FROM budget_lines WHERE school_id=? ORDER BY budget DESC",
      ),
      read(
        "SELECT employment_status status,COUNT(*) n FROM teachers WHERE school_id=? GROUP BY employment_status ORDER BY employment_status",
      ),
      read(
        "SELECT actor,action_name,occurred_at FROM audit_events WHERE school_id=? ORDER BY occurred_at DESC LIMIT 10",
      ),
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
      },
      metrik,
      rasio: rasioBulat(metrik.siswa, metrik.guru),
      kelas: kelasRows.map((r) => {
        const tercatat = r["capacity"] !== null && r["capacity"] !== undefined;
        const kapasitas = angka(r["capacity"]) || KAPASITAS_PER_ROMBEL;
        return {
          id: String(r["id"]),
          nama: String(r["name"]),
          tingkat: angka(r["grade"]),
          siswa: angka(r["n"]),
          kapasitas,
          kapasitasTercatat: tercatat,
          terisi: persen(angka(r["n"]), kapasitas),
          penuh: angka(r["n"]) > kapasitas,
        };
      }),
      kehadiran: absenRows.map((r) => ({
        tanggal: String(r["tanggal"]).slice(0, 10),
        total: angka(r["total"]),
        persen: persen(angka(r["hadir"]), angka(r["total"])),
      })),
      anggaran: anggaranRows.map((r) => ({
        program: String(r["program"]),
        pagu: angka(r["budget"]),
        realisasi: angka(r["realized"]),
        serapan: persen(angka(r["realized"]), angka(r["budget"])),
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
