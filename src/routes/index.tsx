import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  ClipboardList,
  Cpu,
  HeartPulse,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell, PageHeader, StatusPill, nadaStatus } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { IntegrasiSistem } from "@/components/integrasi-sistem";
import { BerandaPusat } from "@/components/pusat-dashboard";
import { PriorityUsageDashboard } from "@/components/priority-usage-dashboard";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import {
  announcementVisible,
  todayLocal,
  useDemoWorkflow,
  type AnnouncementTarget,
} from "@/lib/workflow-store";
import {
  DISTRIBUSI_NILAI,
  TREN_KEHADIRAN,
  TREN_KPI,
  NILAI,
  PRESENSI_HARI_INI,
  SISWA,
  SIRKULASI,
  TUGAS,
  rasioGuruSiswa,
  rekapPresensi,
  ringkasan,
  rupiah,
} from "@/lib/demo-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "School Command Center — SMS Sekolah" },
      {
        name: "description",
        content:
          "Pusat kendali sekolah dengan laporan penggunaan modul prioritas dan ringkasan operasional.",
      },
      { property: "og:title", content: "School Command Center — SMS Sekolah" },
      {
        property: "og:description",
        content: "Laporan penggunaan dan ringkasan operasional sekolah dalam satu layar.",
      },
      {
        property: "og:image",
        content: "/cover.png",
      },
      { property: "og:type", content: "website"
      }
    ],
  }),
  component: CommandCenter,
});

function CommandCenter() {
  const { sesi } = useAuth();
  if (sesi?.peran === "pusat") return <BerandaPusat />;
  if (sesi?.peran === "walimurid") return <BerandaWaliMurid />;

  const r = ringkasan();
  const rasio = rasioGuruSiswa();
  const latestAttendanceDate = PRESENSI_HARI_INI.reduce(
    (latest, row) => (row.tanggal > latest ? row.tanggal : latest),
    "",
  );
  const rekap = rekapPresensi(
    PRESENSI_HARI_INI.filter((row) => row.tanggal === latestAttendanceDate),
  );

  return (
    <AppShell>
      <PageHeader
        judul="School Command Center"
        deskripsi="Ringkasan operasional sekolah dan laporan penggunaan modul prioritas."
      />

      <PriorityUsageDashboard />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Kehadiran · ${latestAttendanceDate || "belum ada data"}`}
          nilai={r.persenHadir}
          satuan="%"
          keterangan={`${rekap[0]!.jumlah} hadir · ${rekap[1]!.jumlah} terlambat · ${rekap[4]!.jumlah} alfa`}
          aksen="success"
          icon={CalendarCheck}
        />
        <StatCard
          label="Siswa & guru aktif"
          nilai={r.totalSiswa}
          keterangan={`${r.totalGuru} guru · ${r.totalKelas} rombel · rasio ${rasio.teks}`}
          aksen="info"
          icon={Users}
        />
        <StatCard
          label="Serapan anggaran"
          nilai={r.persenSerapan}
          satuan="%"
          keterangan={`${rupiah(r.totalRealisasi)} dari ${rupiah(r.totalPagu)}`}
          aksen="warning"
          icon={Wallet}
        />
        <StatCard
          label="Perangkat IoT online"
          nilai={`${r.perangkatOnline}/${r.totalPerangkat}`}
          keterangan="CCTV, smart gate, RFID reader, sensor"
          aksen="info"
          icon={Cpu}
        />
      </section>

      <IntegrasiSistem />

      <section className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tugas aktif"
          nilai={r.tugasAktif}
          keterangan="Menunggu pengumpulan siswa"
          aksen="primary"
          icon={ClipboardList}
        />
        <StatCard
          label="Buku dipinjam"
          nilai={r.bukuDipinjam}
          keterangan="Termasuk 1 keterlambatan"
          aksen="primary"
          icon={BookOpen}
        />
        <StatCard
          label="Kunjungan UKS"
          nilai={r.kunjunganUks}
          keterangan="1 rujukan ke Puskesmas"
          aksen="warning"
          icon={HeartPulse}
        />
        <StatCard
          label="Insiden terbuka"
          nilai={r.insidenTerbuka}
          keterangan="Perlu tindak lanjut security"
          aksen="danger"
          icon={AlertTriangle}
        />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Kehadiran siswa mingguan</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Persentase hadir siswa dibandingkan target KPI 99%.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={TREN_KEHADIRAN}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="hari"
                  tick={{ fontSize: 12 }}
                  stroke="var(--color-muted-foreground)"
                />
                <YAxis
                  domain={[85, 100]}
                  tick={{ fontSize: 12 }}
                  stroke="var(--color-muted-foreground)"
                  unit="%"
                />
                <Tooltip
                  formatter={(v: number) => [`${v}%`, "Kehadiran siswa"]}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: "var(--color-border)",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={99} stroke="var(--color-chart-4)" strokeDasharray="5 5" />
                <Line
                  type="monotone"
                  dataKey="persen"
                  name="Kehadiran siswa"
                  stroke="var(--color-chart-1)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "var(--color-primary)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-block w-5 border-t-2 border-dashed border-[var(--color-chart-4)]" />
            Target KPI kehadiran: 99%.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Distribusi nilai</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Seluruh mata pelajaran, semester berjalan.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DISTRIBUSI_NILAI}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  dataKey="rentang"
                  tick={{ fontSize: 11 }}
                  stroke="var(--color-muted-foreground)"
                />
                <YAxis tick={{ fontSize: 12 }} stroke="var(--color-muted-foreground)" />
                <Tooltip
                  formatter={(v: number) => [`${v} nilai`, "Jumlah"]}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: "var(--color-border)",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="jumlah"
                  name="Jumlah nilai"
                  fill="var(--color-chart-2)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Serapan anggaran bulanan</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Progres bulanan serapan anggaran sekolah.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={TREN_KPI}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="periode" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                <Tooltip
                  formatter={(value: number) => [`${value}%`, "Serapan anggaran"]}
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: "var(--color-border)",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="serapan"
                  name="Serapan anggaran"
                  stroke="var(--color-chart-3)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "var(--color-chart-3)" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </section>
    </AppShell>
  );
}

function BerandaWaliMurid() {
  const { sesi } = useAuth();
  const workflow = useDemoWorkflow();
  const anak = SISWA.find((s) => s.id === sesi?.siswaId);
  if (!anak)
    return (
      <AppShell>
        <PageHeader judul="Beranda Anak" deskripsi="Akun ini belum terhubung ke data anak." />
      </AppShell>
    );
  const tanggal = todayLocal();
  const perubahan = workflow.attendance.find(
    (item) => item.siswaId === anak.id && item.date === tanggal,
  );
  const presensi = perubahan
    ? { status: perubahan.status, jam: "-" }
    : PRESENSI_HARI_INI.find((p) => p.siswaId === anak.id && p.tanggal === tanggal);
  const belumDibaca = workflow.notifications.filter(
    (item) => item.siswaId === anak.id && !workflow.readIds.includes(item.id),
  ).length;
  const demoAnnouncements = workflow.announcements.map((item) => ({
    id: item.id,
    judul: item.title,
    isi: item.body,
    target: item.target,
  }));
  const pengumuman = demoAnnouncements.filter(
    (item) => sesi && announcementVisible(item.target as AnnouncementTarget, sesi),
  );
  const nilai = NILAI.filter((n) => n.siswaId === anak.id);
  const rataRata = nilai.length
    ? Math.round(nilai.reduce((jumlah, item) => jumlah + item.nilai, 0) / nilai.length)
    : 0;
  const tugas = TUGAS.filter((t) => t.kelasId === anak.kelasId && t.status === "Aktif");
  const pinjaman = SIRKULASI.filter((s) => s.peminjam === anak.nama && s.status !== "Dikembalikan");

  return (
    <AppShell>
      <PageHeader
        judul={`Beranda ${anak.nama}`}
        deskripsi={`Informasi anak Anda · Kelas ${anak.kelasId.replace("K", "")} · NISN ${anak.nisn}`}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Kehadiran ${tanggal}`}
          nilai={presensi?.status ?? "Belum tercatat"}
          keterangan={
            presensi?.jam && presensi.jam !== "-"
              ? `Tercatat pukul ${presensi.jam}`
              : "Lihat catatan dan pengajuan di Kehadiran"
          }
          icon={CalendarCheck}
        />
        <StatCard
          label="Rata-rata nilai"
          nilai={rataRata}
          keterangan={`${nilai.length} mata pelajaran tercatat`}
          icon={GraduationCap}
        />
        <StatCard
          label="Tugas aktif"
          nilai={tugas.length}
          keterangan="Untuk kelas anak Anda"
          icon={ClipboardList}
        />
        <StatCard
          label="Buku dipinjam"
          nilai={pinjaman.length}
          keterangan="Peminjaman milik anak Anda"
          icon={BookOpen}
        />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">Nilai terbaru</h2>
          <ul className="mt-4 space-y-3">
            {nilai.map((item) => (
              <li
                key={item.mapel}
                className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"
              >
                <span className="text-sm text-foreground">{item.mapel}</span>
                <StatusPill
                  nada={item.nilai >= 80 ? "baik" : item.nilai >= 70 ? "peringatan" : "bahaya"}
                >
                  {item.nilai}
                </StatusPill>
              </li>
            ))}
          </ul>
          <Link
            to="/akademik"
            className="mt-5 inline-block text-xs font-semibold text-primary hover:underline"
          >
            Lihat akademik anak →
          </Link>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-foreground">
            Informasi sekolah · {belumDibaca} pembaruan belum dibaca
          </h2>
          <ul className="mt-4 space-y-3">
            {pengumuman.slice(0, 3).map((p) => (
              <li key={p.id} className="rounded-md border border-border p-3">
                <p className="text-sm font-medium text-foreground">{p.judul}</p>
                <p className="mt-1 text-xs text-muted-foreground">{p.isi}</p>
              </li>
            ))}
          </ul>
          <Link
            to="/komunikasi"
            className="mt-5 inline-block text-xs font-semibold text-primary hover:underline"
          >
            Lihat semua informasi →
          </Link>
        </Card>
      </section>
    </AppShell>
  );
}
