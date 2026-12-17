import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  GraduationCap,
  MapPin,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell, PageHeader, StatusPill, nadaStatus } from "@/components/app-shell";
import { TabelData } from "@/components/data-table";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getPusatSchoolDetail, getPusatSnapshot } from "@/lib/pusat.functions";
import { rekomendasiPemerataan } from "@/lib/pusat-dashboard.utils";

type Snapshot = Awaited<ReturnType<typeof getPusatSnapshot>>;
type Detail = Awaited<ReturnType<typeof getPusatSchoolDetail>>;
type Sekolah = Snapshot["sekolah"][number];

const bilangan = (n: number) => Math.round(n).toLocaleString("id-ID");
const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
const rupiahSingkat = (n: number) =>
  n >= 1_000_000_000
    ? `Rp${(n / 1_000_000_000).toFixed(1)} M`
    : n >= 1_000_000
      ? `Rp${(n / 1_000_000).toFixed(0)} jt`
      : rupiah(n);
const rasioLabel = (r: number) => (r > 0 ? `1 : ${r}` : "—");
const namaPendek = (nama: string) =>
  nama
    .replace(/^(SD|SMP)\s+Negeri\s*/i, "")
    .replace(/\s+Jakarta$/i, "")
    .slice(0, 16);
const rasio = (siswa: number, guru: number) => {
  if (guru <= 0) return "—";
  const nilai = siswa / guru;
  return Number.isInteger(nilai) ? String(nilai) : nilai.toFixed(1);
};
const WARNA_GRAFIK = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];
const WARNA_IKON: Record<string, string> = {
  primary: "text-primary",
  info: "text-info",
  success: "text-success",
  warning: "text-warning-foreground",
  danger: "text-destructive",
};

function usePusatSnapshot() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => {
    let aktif = true;
    getPusatSnapshot()
      .then((hasil) => aktif && setData(hasil))
      .catch(
        (error: unknown) =>
          aktif && setGalat(error instanceof Error ? error.message : "Gagal memuat data pusat."),
      );
    return () => {
      aktif = false;
    };
  }, []);
  return { data, galat };
}

function usePusatDetail(schoolId: string) {
  const [data, setData] = useState<Detail | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => {
    let aktif = true;
    setData(null);
    getPusatSchoolDetail({ data: { schoolId } })
      .then((hasil) => aktif && setData(hasil))
      .catch(
        (error: unknown) =>
          aktif &&
          setGalat(error instanceof Error ? error.message : "Gagal memuat detail sekolah."),
      );
    return () => {
      aktif = false;
    };
  }, [schoolId]);
  return { data, galat };
}

function StatusData({ sekolah }: { sekolah: Sekolah }) {
  if (sekolah.dataMode === "simulasi")
    return <StatusPill nada="peringatan">Data simulasi</StatusPill>;
  return (
    <StatusPill nada={sekolah.adaData ? "baik" : "peringatan"}>
      {sekolah.adaData ? "Data tersedia" : "Belum ada data"}
    </StatusPill>
  );
}

/** KPI ringkas: satu baris, tinggi ± separuh kartu statistik lama. */
function Kpi({
  label,
  nilai,
  satuan,
  keterangan,
  icon: Icon,
  aksen = "primary",
  bar,
}: {
  label: string;
  nilai: ReactNode;
  satuan?: string;
  keterangan: string;
  icon: LucideIcon;
  aksen?: keyof typeof WARNA_IKON;
  bar?: { nilai: number; nada: string } | undefined;
}) {
  return (
    <Card className="gap-0 p-3">
      <div className="flex items-center gap-1.5">
        <Icon className={cn("size-3.5 shrink-0", WARNA_IKON[aksen])} aria-hidden />
        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="mt-1 text-lg font-bold leading-tight tabular-nums text-foreground">
        {nilai}
        {satuan ? (
          <span className="ml-0.5 text-xs font-semibold text-muted-foreground">{satuan}</span>
        ) : null}
      </p>
      {bar ? (
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-secondary">
          <div
            className={cn("h-full rounded-full", bar.nada)}
            style={{ width: `${Math.max(0, Math.min(100, bar.nilai))}%` }}
          />
        </div>
      ) : null}
      <p className="mt-1 truncate text-[10px] text-muted-foreground" title={keterangan}>
        {keterangan}
      </p>
    </Card>
  );
}

function catatanKapasitas(tanpa: number, rombel: number) {
  if (rombel === 0) return "Belum ada rombel terdaftar";
  if (tanpa === 0) return "Kapasitas diisi seluruh rombel";
  if (tanpa === rombel) return "Kapasitas belum diisi untuk semua rombel";
  return `${tanpa}/${rombel} rombel belum mengisi kapasitas`;
}

function KartuRingkas({
  total,
  jumlahSekolah,
  kehadiranGuru,
}: {
  total: Snapshot["total"];
  jumlahSekolah: number;
  kehadiranGuru: number;
}) {
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Kpi
        label="Sekolah terdaftar"
        nilai={bilangan(jumlahSekolah)}
        keterangan="Seluruh sekolah dalam sistem"
        icon={Building2}
        aksen="primary"
      />
      <Kpi
        label="Total siswa"
        nilai={bilangan(total.siswa)}
        keterangan={`${bilangan(total.rombel)} rombel · kapasitas ${bilangan(total.kapasitas)} kursi`}
        icon={Users}
        aksen="info"
      />
      <Kpi
        label="Rasio siswa : guru"
        nilai={`1 : ${rasio(total.siswa, total.guru)}`}
        keterangan={`${bilangan(total.siswa)} siswa · ${bilangan(total.guru)} guru`}
        icon={GraduationCap}
        aksen="success"
      />
      <Kpi
        label="Kehadiran siswa"
        nilai={total.kehadiran}
        satuan="%"
        keterangan={`${bilangan(total.kehadiranSampel)} catatan presensi`}
        icon={CalendarCheck}
        aksen="success"
      />
      <Kpi
        label="Kehadiran guru"
        nilai={kehadiranGuru > 0 ? bilangan(kehadiranGuru) : "—"}
        satuan={kehadiranGuru > 0 ? "check-in" : ""}
        keterangan={
          kehadiranGuru > 0
            ? "Dari catatan smart gate / absensi"
            : "Belum ada catatan presensi guru"
        }
        icon={UserCheck}
        aksen="info"
      />
      <Kpi
        label="Kapasitas sekolah"
        nilai={total.kapasitas > 0 ? total.utilisasi : "—"}
        satuan={total.kapasitas > 0 ? "%" : ""}
        keterangan={
          total.kapasitas > 0
            ? `${bilangan(total.siswaDenganKapasitas)} siswa di rombel terisi / ${bilangan(total.kapasitas)} kursi${total.rombelTanpaKapasitas > 0 ? ` · ${total.rombelTanpaKapasitas} rombel tanpa kapasitas` : ""}`
            : `${total.rombelTanpaKapasitas} rombel belum mengisi kapasitas`
        }
        icon={Building2}
        aksen="warning"
      />
      <Kpi
        label="Serapan anggaran"
        nilai={total.serapan}
        satuan="%"
        keterangan={`${rupiah(total.realisasi)} dari ${rupiah(total.pagu)}`}
        icon={Wallet}
        aksen="primary"
      />
    </section>
  );
}

type BarisSorotan = { id: string; nama: string; nilai: string };

function BlokSorotan({
  judul,
  jumlah,
  nada,
  baris,
  kosong,
  catatan,
}: {
  judul: string;
  jumlah: number;
  nada: "netral" | "baik" | "peringatan" | "bahaya" | "info";
  baris: BarisSorotan[];
  kosong: string;
  catatan?: string | undefined;
}) {
  return (
    <div className="rounded-md border border-border/70 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {judul}
        </p>
        <StatusPill nada={jumlah > 0 ? nada : "baik"}>{jumlah}</StatusPill>
      </div>
      {baris.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{kosong}</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {baris.slice(0, 3).map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 text-xs">
              <Link
                to="/pusat/$schoolId"
                params={{ schoolId: b.id }}
                className="min-w-0 truncate font-medium text-primary hover:underline"
              >
                {b.nama}
              </Link>
              <span className="shrink-0 tabular-nums text-muted-foreground">{b.nilai}</span>
            </li>
          ))}
        </ul>
      )}
      {baris.length > 3 ? (
        <p className="mt-1 text-[11px] text-muted-foreground">+{baris.length - 3} lainnya</p>
      ) : null}
      {catatan ? <p className="mt-2 text-[11px] text-muted-foreground">{catatan}</p> : null}
    </div>
  );
}

function SorotanPengawasan({ sekolah, total }: { sekolah: Sekolah[]; total: Snapshot["total"] }) {
  const tanpaData = sekolah.filter((s) => !s.adaData);
  const lewat = sekolah
    .filter((s) => s.kapasitas > 0 && s.siswaDenganKapasitas / s.kapasitas > 1)
    .sort((a, b) => b.siswaDenganKapasitas / b.kapasitas - a.siswaDenganKapasitas / a.kapasitas);
  const hadirRendah = [...sekolah]
    .filter((s) => s.kehadiranSampel > 0 && s.kehadiran < 95)
    .sort((a, b) => a.kehadiran - b.kehadiran);
  const serapanRendah = [...sekolah]
    .filter((s) => s.laporAnggaran && s.serapan < 80)
    .sort((a, b) => a.serapan - b.serapan);
  const rombelPenuh = sekolah.reduce((n, s) => n + s.kelasPenuh, 0);
  const kurangKursi = Math.max(0, total.siswaDenganKapasitas - total.kapasitas);
  const catatanKapasitas = (() => {
    const parts = [`${rombelPenuh} rombel penuh`];
    if (kurangKursi > 0) parts.push(`kekurangan ${bilangan(kurangKursi)} kursi`);
    if (total.rombelTanpaKapasitas > 0)
      parts.push(`${total.rombelTanpaKapasitas} rombel tanpa kapasitas`);
    return parts.join(" · ");
  })();

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Sorotan pengawasan</h2>
          <p className="text-xs text-muted-foreground">
            Daftar sekolah yang perlu tindak lanjut, bukan sekadar angka agregat.
          </p>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Klik nama sekolah untuk membuka rinciannya.
        </p>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <BlokSorotan
          judul="Belum mengirim data"
          jumlah={tanpaData.length}
          nada="peringatan"
          baris={tanpaData.map((s) => ({ id: s.id, nama: s.nama, nilai: "belum ada" }))}
          kosong="Semua sekolah sudah mengirim data."
        />
        <BlokSorotan
          judul="Rombel di atas kapasitas"
          jumlah={rombelPenuh}
          nada="bahaya"
          baris={lewat.map((s) => ({
            id: s.id,
            nama: s.nama,
            nilai: `${Math.round((s.siswaDenganKapasitas / s.kapasitas) * 100)}% (+${bilangan(
              s.siswaDenganKapasitas - s.kapasitas,
            )} kursi)`,
          }))}
          kosong="Tidak ada sekolah yang melebihi kapasitas."
          catatan={rombelPenuh > 0 || total.rombelTanpaKapasitas > 0 ? catatanKapasitas : undefined}
        />
        <BlokSorotan
          judul="Kehadiran siswa di bawah 95%"
          jumlah={hadirRendah.length}
          nada="peringatan"
          baris={hadirRendah.map((s) => ({
            id: s.id,
            nama: s.nama,
            nilai: `${s.kehadiran}%`,
          }))}
          kosong="Tidak ada sekolah dengan kehadiran di bawah 95%."
        />
        <BlokSorotan
          judul="Serapan anggaran di bawah 80%"
          jumlah={serapanRendah.length}
          nada="peringatan"
          baris={serapanRendah.map((s) => ({
            id: s.id,
            nama: s.nama,
            nilai: `${s.serapan}%`,
          }))}
          kosong="Tidak ada sekolah dengan serapan di bawah 80%."
          catatan={`${sekolah.filter((s) => s.laporAnggaran).length} dari ${sekolah.length} sekolah punya pagu tercatat.`}
        />
      </div>
    </Card>
  );
}

type TooltipRow = Record<string, unknown>;

/** Tooltip ringkas: nama sekolah penuh + metrik yang relevan untuk grafiknya. */
function TipSekolah({
  active,
  payload,
  baris,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: TooltipRow }>;
  baris: (row: TooltipRow) => Array<{ label: string; nilai: string }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-foreground">{String(row["lengkap"] ?? row["nama"] ?? "")}</p>
      {baris(row).map((b) => (
        <p key={b.label} className="mt-0.5 text-muted-foreground">
          {b.label}: <span className="font-semibold tabular-nums text-foreground">{b.nilai}</span>
        </p>
      ))}
    </div>
  );
}

/** Siswa & guru ditumpuk, rasio siswa–guru sebagai garis pada sumbu kanan. */
function GrafikSiswaGuruRasio({ sekolah }: { sekolah: Sekolah[] }) {
  const data = sekolah.map((s) => ({
    nama: namaPendek(s.nama),
    lengkap: s.nama,
    siswa: s.siswa,
    guru: s.guru,
    rasio: s.guru > 0 ? s.rasio : null,
  }));
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Siswa, guru & rasio per sekolah</h2>
          <p className="text-xs text-muted-foreground">
            Bar ditumpuk (siswa + guru); garis = rasio siswa : guru, dibulatkan ke atas.
          </p>
        </div>
      </div>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis
              dataKey="nama"
              tick={{ fontSize: 10 }}
              stroke="var(--color-muted-foreground)"
              interval={0}
            />
            <YAxis
              yAxisId="jumlah"
              tick={{ fontSize: 10 }}
              stroke="var(--color-muted-foreground)"
            />
            <YAxis
              yAxisId="rasio"
              orientation="right"
              tick={{ fontSize: 10 }}
              stroke="var(--color-muted-foreground)"
            />
            <Tooltip
              content={
                <TipSekolah
                  baris={(r) => [
                    { label: "Siswa", nilai: bilangan(Number(r["siswa"])) },
                    { label: "Guru", nilai: bilangan(Number(r["guru"])) },
                    {
                      label: "Rasio",
                      nilai: r["rasio"] === null ? "—" : `1 : ${Number(r["rasio"])}`,
                    },
                  ]}
                />
              }
            />
            <Bar
              yAxisId="jumlah"
              dataKey="siswa"
              name="Siswa"
              stackId="orang"
              fill="var(--color-primary)"
            />
            <Bar
              yAxisId="jumlah"
              dataKey="guru"
              name="Guru"
              stackId="orang"
              fill="var(--color-info)"
              radius={[4, 4, 0, 0]}
            />
            <Line
              yAxisId="rasio"
              type="monotone"
              dataKey="rasio"
              name="Rasio"
              stroke="var(--color-warning)"
              strokeWidth={2}
              dot={{ r: 2 }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/** Okupansi kursi: porsi kapasitas yang terisi per sekolah. */
function GrafikOkupansi({ sekolah, total }: { sekolah: Sekolah[]; total: Snapshot["total"] }) {
  const data = sekolah.map((s) => ({
    nama: namaPendek(s.nama),
    lengkap: s.nama,
    terisi: s.utilisasi,
    siswa: s.siswaDenganKapasitas,
    kapasitas: s.kapasitas,
  }));
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-foreground">Okupansi kursi</h2>
      <p className="text-xs text-muted-foreground">
        Siswa di rombel dengan kapasitas terisi terhadap kapasitas tersebut. Garis 100% = kapasitas
        penuh.
      </p>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="nama" tick={{ fontSize: 10 }} />
            <YAxis
              domain={[0, (maks: number) => Math.max(120, Math.ceil(maks / 20) * 20)]}
              tick={{ fontSize: 10 }}
            />
            <Tooltip
              content={
                <TipSekolah
                  baris={(r) => [
                    { label: "Okupansi", nilai: `${Number(r["terisi"])}%` },
                    {
                      label: "Kursi",
                      nilai: `${bilangan(Number(r["siswa"]))} / ${bilangan(Number(r["kapasitas"]))}`,
                    },
                  ]}
                />
              }
            />
            <ReferenceLine y={100} stroke="var(--color-destructive)" strokeDasharray="4 4" />
            <Bar dataKey="terisi" name="Okupansi (%)" radius={[4, 4, 0, 0]}>
              {data.map((d, i) => (
                <Cell
                  key={i}
                  fill={
                    d.terisi > 100
                      ? "var(--color-destructive)"
                      : d.terisi >= 90
                        ? "var(--color-warning)"
                        : "var(--color-primary)"
                  }
                />
              ))}
              <LabelList
                dataKey="terisi"
                position="top"
                formatter={(v: number) => `${v}%`}
                fontSize={10}
                fill="var(--color-muted-foreground)"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        {bilangan(total.kapasitas)} kursi dari {bilangan(total.rombel)} rombel ·{" "}
        {catatanKapasitas(total.rombelTanpaKapasitas, total.rombel)}.
      </p>
    </Card>
  );
}

/** Kehadiran per sekolah dengan ukuran sampel di tooltip. */
function GrafikKehadiranSekolah({ sekolah }: { sekolah: Sekolah[] }) {
  const data = sekolah
    .filter((s) => s.kehadiranSampel > 0)
    .map((s) => ({
      nama: namaPendek(s.nama),
      lengkap: s.nama,
      kehadiran: s.kehadiran,
      catatan: s.kehadiranSampel,
    }));
  if (data.length === 0) {
    return (
      <Card className="p-4">
        <h2 className="text-sm font-semibold text-foreground">Kehadiran siswa per sekolah</h2>
        <p className="mt-6 py-8 text-center text-xs text-muted-foreground">
          Belum ada catatan presensi siswa dari sekolah mana pun.
        </p>
      </Card>
    );
  }
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-foreground">Kehadiran siswa per sekolah</h2>
      <p className="text-xs text-muted-foreground">
        Persentase hadir + terlambat dari catatan presensi yang masuk.
      </p>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="nama" tick={{ fontSize: 10 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
            <Tooltip
              content={
                <TipSekolah
                  baris={(r) => [
                    { label: "Kehadiran", nilai: `${Number(r["kehadiran"])}%` },
                    { label: "Catatan", nilai: bilangan(Number(r["catatan"])) },
                  ]}
                />
              }
            />
            <Bar dataKey="kehadiran" name="Kehadiran (%)" radius={[4, 4, 0, 0]}>
              {data.map((d, i) => (
                <Cell
                  key={i}
                  fill={
                    d.kehadiran >= 95
                      ? "var(--color-success)"
                      : d.kehadiran >= 90
                        ? "var(--color-warning)"
                        : "var(--color-destructive)"
                  }
                />
              ))}
              <LabelList
                dataKey="kehadiran"
                position="top"
                formatter={(v: number) => `${v}%`}
                fontSize={10}
                fill="var(--color-muted-foreground)"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/** Realisasi terhadap pagu, per program anggaran. */
function GrafikAnggaranProgram({
  data,
  judul,
  deskripsi,
}: {
  data: Array<{ program: string; pagu: number; realisasi: number; serapan: number }>;
  judul: string;
  deskripsi: string;
}) {
  if (data.length === 0) {
    return (
      <Card className="p-4">
        <h2 className="text-sm font-semibold text-foreground">{judul}</h2>
        <p className="mt-6 py-8 text-center text-xs text-muted-foreground">
          Belum ada baris pagu/realisasi yang dilaporkan.
        </p>
      </Card>
    );
  }
  const baris = data.map((d) => ({
    ...d,
    sisa: Math.max(0, d.pagu - d.realisasi),
  }));
  const tinggi = Math.max(180, baris.length * 34);
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-foreground">{judul}</h2>
      <p className="text-xs text-muted-foreground">{deskripsi}</p>
      <div className="mt-3" style={{ height: tinggi }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={baris}
            layout="vertical"
            margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 10 }}
              tickFormatter={(v: number) => rupiahSingkat(Number(v))}
            />
            <YAxis
              type="category"
              dataKey="program"
              width={150}
              tick={{ fontSize: 10 }}
              stroke="var(--color-muted-foreground)"
            />
            <Tooltip
              contentStyle={{ borderRadius: 8, borderColor: "var(--color-border)", fontSize: 12 }}
              formatter={(value: number, name: string) => [rupiah(value), name]}
            />
            <Bar dataKey="realisasi" name="Realisasi" stackId="pagu" fill="var(--color-primary)" />
            <Bar
              dataKey="sisa"
              name="Sisa pagu"
              stackId="pagu"
              fill="var(--color-muted-foreground)"
              fillOpacity={0.25}
              radius={[0, 4, 4, 0]}
            >
              <LabelList
                dataKey="serapan"
                position="right"
                formatter={(v: number) => `${v}%`}
                fontSize={10}
                fill="var(--color-muted-foreground)"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

const DERAJAT = Math.PI / 180;

/** Menaruh persentase di tengah tiap sektor donut. */
function labelPersenSektor(props: unknown) {
  const { cx, cy, midAngle, innerRadius, outerRadius, percent, index } = props as {
    cx: number;
    cy: number;
    midAngle: number;
    innerRadius: number;
    outerRadius: number;
    percent: number;
    index: number;
  };
  const jari = innerRadius + (outerRadius - innerRadius) * 0.62;
  const x = cx + jari * Math.cos(-midAngle * DERAJAT);
  const y = cy + jari * Math.sin(-midAngle * DERAJAT);
  return (
    <text
      x={x}
      y={y}
      fill={index === 3 ? "var(--color-foreground)" : "#ffffff"}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fontWeight={700}
      style={{ pointerEvents: "none" }}
    >
      {`${Math.round(percent * 100)}%`}
    </text>
  );
}

function GrafikKomposisiGuru({
  data,
  dataPerJenjang,
  judul = "Komposisi guru",
}: {
  data: Array<{ status: string; jumlah: number }>;
  dataPerJenjang: Snapshot["perJenjang"];
  judul?: string;
}) {
  const [kelompok, setKelompok] = useState<"status" | "jenjang">("status");
  const chartData =
    kelompok === "status"
      ? data
      : dataPerJenjang.map((row) => ({ status: `Kelas ${row.tingkat}`, jumlah: row.guru }));
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{judul}</h2>
          <p className="mb-2 text-xs text-muted-foreground">
            {kelompok === "status"
              ? "Jumlah guru menurut status kepegawaian."
              : "Jumlah guru yang ditugaskan pada tiap jenjang."}
          </p>
        </div>
        <div className="flex gap-1 rounded-md bg-muted p-1" aria-label="Kelompok komposisi guru">
          {(["status", "jenjang"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={kelompok === value}
              onClick={() => setKelompok(value)}
              className={`rounded px-2 py-1 text-[11px] font-medium ${
                kelompok === value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {value === "status" ? "Status" : "Jenjang"}
            </button>
          ))}
        </div>
      </div>
      {chartData.length === 0 || chartData.every((item) => item.jumlah === 0) ? (
        <p className="py-10 text-center text-xs text-muted-foreground">Belum ada data guru.</p>
      ) : (
        <div className="mt-3 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="jumlah"
                nameKey="status"
                innerRadius={44}
                outerRadius={80}
                paddingAngle={2}
                label={labelPersenSektor}
                labelLine={false}
              >
                {chartData.map((_, i) => (
                  <Cell key={i} fill={WARNA_GRAFIK[i % WARNA_GRAFIK.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ borderRadius: 8, borderColor: "var(--color-border)", fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function GrafikSekolah({ sekolah }: { sekolah: Sekolah[] }) {
  const data = sekolah.map((s) => ({
    nama: `${s.nama.replace(/^SD Negeri\s*/i, "").slice(0, 18)} · 1:${rasio(s.siswa, s.guru)}`,
    siswa: s.siswa,
    guru: s.guru,
  }));
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-foreground">Siswa & guru per sekolah</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Rasio siswa:guru dicantumkan pada label tiap sekolah.
      </p>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="nama" tick={{ fontSize: 10 }} stroke="var(--color-muted-foreground)" />
            <YAxis tick={{ fontSize: 11 }} stroke="var(--color-muted-foreground)" />
            <Tooltip
              contentStyle={{ borderRadius: 8, borderColor: "var(--color-border)", fontSize: 12 }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="siswa" name="Siswa" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="guru" name="Guru" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function GrafikJenjang({ data }: { data: Snapshot["perJenjang"] }) {
  const totalMurid = data.reduce((jumlah, row) => jumlah + row.siswa, 0);
  if (totalMurid === 0) return null;
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-foreground">Siswa, guru & rombel per jenjang</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Perbandingan jumlah murid dan guru; jumlah rombel tersedia pada tooltip.
      </p>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="tingkat" tickFormatter={(tingkat) => `Kelas ${tingkat}`} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip
              labelFormatter={(tingkat) => `Kelas ${tingkat}`}
              formatter={(value: number, name: string) => [bilangan(value), name]}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="siswa" name="Murid" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]}>
              {data.map((row) => (
                <Cell
                  key={row.tingkat}
                  fill={
                    row.kapasitas > 0 && row.siswa > row.kapasitas
                      ? "var(--color-destructive)"
                      : "var(--color-chart-1)"
                  }
                />
              ))}
            </Bar>
            <Bar dataKey="guru" name="Guru" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="rombel" name="Rombel" fill="var(--color-chart-3)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        {data
          .map((row) => {
            const utilisasi = row.kapasitas
              ? Math.round((row.siswaDenganKapasitas / row.kapasitas) * 100)
              : 0;
            const over = row.kapasitas > 0 && row.siswaDenganKapasitas > row.kapasitas;
            return row.kapasitas > 0
              ? `K${row.tingkat}: ${row.rombel} rombel · ${utilisasi}%${over ? " (over)" : ""}`
              : `K${row.tingkat}: ${row.rombel} rombel · kapasitas belum diisi`;
          })
          .join(" · ")}
      </p>
    </Card>
  );
}

const TARGET_KEHADIRAN = 99;

function GrafikTrenKehadiran({ tren }: { tren: Snapshot["tren"] }) {
  const data = tren.filter((row) => row.kehadiran !== null || row.kehadiranGuru !== null);
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-foreground">Kehadiran siswa & guru</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Rekap bulanan dari presensi siswa dan log kehadiran guru yang tersedia.
      </p>
      {data.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">
          Belum ada data tren kehadiran bulanan.
        </p>
      ) : (
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="periode" tick={{ fontSize: 11 }} />
              <YAxis domain={[85, 100]} tick={{ fontSize: 11 }} unit="%" />
              <Tooltip
                formatter={(value: number, name: string) => [`${value}%`, name]}
                contentStyle={{ borderRadius: 8, borderColor: "var(--color-border)", fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine
                y={TARGET_KEHADIRAN}
                stroke="var(--color-chart-4)"
                strokeDasharray="5 5"
              />
              <Line
                type="monotone"
                dataKey="kehadiran"
                name="Kehadiran siswa"
                stroke="var(--color-chart-1)"
                strokeWidth={2.5}
                connectNulls={false}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="kehadiranGuru"
                name="Kehadiran guru"
                stroke="var(--color-chart-2)"
                strokeWidth={2.5}
                connectNulls={false}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
        <span className="inline-block w-5 border-t-2 border-dashed border-[var(--color-chart-4)]" />
        Target KPI kehadiran: {TARGET_KEHADIRAN}% (acuan tampilan, sesuaikan kebijakan daerah).
      </p>
    </Card>
  );
}

function SorotanPemerataan({ sekolah }: { sekolah: Sekolah[] }) {
  const rekomendasi = useMemo(() => rekomendasiPemerataan(sekolah), [sekolah]);
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-foreground">Pemerataan kapasitas sekolah</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Sekolah padat dipasangkan dengan sekolah berkapasitas tersedia terdekat berdasarkan
        koordinat sekolah.
      </p>
      {rekomendasi.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Belum ada pasangan sekolah padat dan sekolah tujuan yang memiliki koordinat serta kursi
          tersedia.
        </p>
      ) : (
        <ul className="space-y-2">
          {rekomendasi.map((item) => (
            <li
              key={item.sekolahAsal}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-xs"
            >
              <span>
                <strong>{item.sekolahAsal}</strong> · {bilangan(item.siswaDiAtasKapasitas)} murid di
                atas kapasitas
              </span>
              <span className="text-muted-foreground">
                Tujuan potensial: {item.sekolahTujuan} · {bilangan(item.muridDapatDialihkan)} murid
                · {bilangan(item.kursiTersedia)} kursi tersedia · {item.jarakKm} km
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">
        Rekomendasi jarak bukan penetapan pemindahan murid; verifikasi domisili dan kebijakan
        penerimaan tetap diperlukan.
      </p>
    </Card>
  );
}

function TabelSekolah({ sekolah }: { sekolah: Sekolah[] }) {
  return (
    <TabelData
      judul="Rekap seluruh sekolah"
      deskripsi="Klik nama sekolah untuk membuka drilldown data sekolah tersebut. Kolom kursi hanya memakai rombel yang kapasitasnya terisi; tanda * ada rombel tanpa kapasitas."
      data={sekolah}
      kolom={[
        {
          judul: "Sekolah",
          render: (s) => (
            <Link
              to="/pusat/$schoolId"
              params={{ schoolId: s.id }}
              className="font-semibold text-primary hover:underline"
            >
              {s.nama}
            </Link>
          ),
        },
        { judul: "Siswa", kanan: true, render: (s) => bilangan(s.siswa) },
        { judul: "Guru", kanan: true, render: (s) => bilangan(s.guru) },
        { judul: "Rasio", kanan: true, render: (s) => rasioLabel(s.rasio) },
        {
          judul: "Kursi",
          kanan: true,
          render: (s) => {
            const terisi = s.siswaDenganKapasitas;
            const utilisasi = s.kapasitas > 0 ? Math.round((terisi / s.kapasitas) * 100) : 0;
            return (
              <span
                className={
                  s.kapasitas > 0 && terisi > s.kapasitas
                    ? "font-semibold text-destructive"
                    : undefined
                }
              >
                {s.kapasitas > 0
                  ? `${bilangan(terisi)}/${bilangan(s.kapasitas)} · ${utilisasi}%`
                  : "—"}
                {s.rombelTanpaKapasitas > 0 ? "*" : ""}
              </span>
            );
          },
        },
        {
          judul: "Hadir",
          kanan: true,
          render: (s) => (s.kehadiranSampel > 0 ? `${s.kehadiran}%` : "—"),
        },
        {
          judul: "Serapan",
          kanan: true,
          render: (s) => (s.laporAnggaran ? `${s.serapan}%` : "—"),
        },
        { judul: "Status", render: (s) => <StatusData sekolah={s} /> },
        {
          judul: "Detail",
          render: (s) => (
            <Link
              to="/pusat/$schoolId"
              params={{ schoolId: s.id }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Lihat <ArrowRight className="size-3" />
            </Link>
          ),
        },
      ]}
    />
  );
}

function MuatGagal({ galat }: { galat: string }) {
  return (
    <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
      {galat}
    </div>
  );
}

function Muat() {
  return <p className="py-10 text-center text-sm text-muted-foreground">Memuat data sekolah…</p>;
}

function CatatanSumber() {
  return (
    <p className="text-[11px] leading-relaxed text-muted-foreground">
      Kapasitas kursi diambil dari kolom capacity tiap rombel; rombel yang belum mengisinya ditandai
      dan tidak dipakai sebagai asumsi. Rasio siswa : guru = jumlah siswa dibagi jumlah guru,
      dibulatkan ke atas. Serapan anggaran = realisasi dibagi pagu dari baris anggaran sekolah.
    </p>
  );
}

function IsiRingkasan({ data }: { data: Snapshot }) {
  return (
    <div className="space-y-4">
      <KartuRingkas
        total={data.total}
        jumlahSekolah={data.sekolah.length}
        kehadiranGuru={data.kehadiranGuru}
      />
      <SorotanPengawasan sekolah={data.sekolah} total={data.total} />
      <GrafikSiswaGuruRasio sekolah={data.sekolah} />
      <div className="grid gap-4 lg:grid-cols-3">
        <GrafikOkupansi sekolah={data.sekolah} total={data.total} />
        <GrafikKehadiranSekolah sekolah={data.sekolah} />
        <GrafikKomposisiGuru data={data.komposisiGuru} dataPerJenjang={data.perJenjang} />
      </div>
      <GrafikAnggaranProgram
        data={data.programAnggaran}
        judul="Pagu vs realisasi per program"
        deskripsi={`Gabungan seluruh sekolah yang melaporkan (${data.sekolahMelapor.anggaran} sekolah).`}
      />
      <TabelSekolah sekolah={data.sekolah} />
      <CatatanSumber />
    </div>
  );
}

/** Landing page eksekutif untuk akun pusat. */
export function BerandaPusat() {
  const { data, galat } = usePusatSnapshot();
  return (
    <AppShell>
      <PageHeader
        judul="Ringkasan Eksekutif Sekolah"
        deskripsi="Gambaran gabungan seluruh sekolah: kapasitas kursi, rasio guru, kehadiran, dan serapan anggaran."
        aksi={
          <Link
            to="/pusat"
            className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Buka dashboard lengkap
          </Link>
        }
      />
      {galat ? <MuatGagal galat={galat} /> : null}
      {!data && !galat ? <Muat /> : null}
      {data ? (
        <div className="space-y-4">
          {data.sekolah.some((s) => s.dataMode === "simulasi") ? (
            <div
              role="status"
              className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-foreground"
            >
              Dashboard memuat sekolah dengan data simulasi. Data tersebut ditandai pada tabel dan
              tidak boleh dipakai sebagai laporan operasional resmi.
            </div>
          ) : null}
          <KartuRingkas
            total={data.total}
            jumlahSekolah={data.sekolah.length}
            kehadiranGuru={data.kehadiranGuru}
          />
          <SorotanPengawasan sekolah={data.sekolah} total={data.total} />
          <div className="grid gap-4 lg:grid-cols-2">
            <GrafikSekolah sekolah={data.sekolah} />
            <GrafikKomposisiGuru data={data.komposisiGuru} dataPerJenjang={data.perJenjang} />
            <GrafikJenjang data={data.perJenjang} />
            <GrafikTrenKehadiran tren={data.tren} />
          </div>
          <GrafikAnggaranProgram
            data={data.programAnggaran}
            judul="Pagu vs realisasi per program"
            deskripsi={`Gabungan seluruh sekolah yang melaporkan (${data.sekolahMelapor.anggaran} sekolah).`}
          />
          <SorotanPemerataan sekolah={data.sekolah} />
          <TabelSekolah sekolah={data.sekolah} />
          <CatatanSumber />
        </div>
      ) : null}
    </AppShell>
  );
}

/** Halaman dashboard pusat (rute /pusat). */
export function DashboardPusat() {
  const { data, galat } = usePusatSnapshot();
  return (
    <AppShell>
      <PageHeader
        judul="Dashboard Pusat — Data Gabungan Sekolah"
        deskripsi="Agregasi data seluruh sekolah untuk pengawasan daerah. Baca saja."
      />
      {galat ? <MuatGagal galat={galat} /> : null}
      {!data && !galat ? <Muat /> : null}
      {data ? (
        <div className="space-y-4">
          {data.sekolah.some((s) => s.dataMode === "simulasi") ? (
            <div
              role="status"
              className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-foreground"
            >
              Dashboard memuat sekolah dengan data simulasi. Data tersebut ditandai pada tabel dan
              tidak boleh dipakai sebagai laporan operasional resmi.
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">
            Data diambil{" "}
            {new Date(data.dibuatPada).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB.
          </p>
          <KartuRingkas
            total={data.total}
            jumlahSekolah={data.sekolah.length}
            kehadiranGuru={data.kehadiranGuru}
          />
          <SorotanPengawasan sekolah={data.sekolah} total={data.total} />
          <div className="grid gap-4 lg:grid-cols-2">
            <GrafikSekolah sekolah={data.sekolah} />
            <GrafikKomposisiGuru data={data.komposisiGuru} dataPerJenjang={data.perJenjang} />
            <GrafikJenjang data={data.perJenjang} />
            <GrafikTrenKehadiran tren={data.tren} />
          </div>
          <GrafikAnggaranProgram
            data={data.programAnggaran}
            judul="Pagu vs realisasi per program"
            deskripsi={`Gabungan seluruh sekolah yang melaporkan (${data.sekolahMelapor.anggaran} sekolah).`}
          />
          <SorotanPemerataan sekolah={data.sekolah} />
          <TabelSekolah sekolah={data.sekolah} />
          <CatatanSumber />
        </div>
      ) : null}
    </AppShell>
  );
}

/** Rincian kapasitas per kelas: terisi, kapasitas, dan status datanya. */
function PaneKelas({ kelas, metrik }: { kelas: Detail["kelas"]; metrik: Detail["metrik"] }) {
  const penuh = kelas.filter((k) => k.penuh);
  const tanpaKapasitas = kelas.filter((k) => !k.kapasitasTercatat);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Kapasitas per kelas</h2>
          <p className="text-xs text-muted-foreground">
            Jumlah siswa terhadap kapasitas tiap rombel; kapasitas yang belum diisi tidak dipakai
            sebagai asumsi.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusPill nada={penuh.length > 0 ? "bahaya" : "baik"}>
            {penuh.length} rombel di atas kapasitas
          </StatusPill>
          <StatusPill nada={tanpaKapasitas.length > 0 ? "peringatan" : "baik"}>
            {tanpaKapasitas.length} rombel tanpa kapasitas
          </StatusPill>
        </div>
      </div>
      {kelas.length === 0 ? (
        <p className="py-8 text-center text-xs text-muted-foreground">
          Belum ada rombel terdaftar di sekolah ini.
        </p>
      ) : (
        <ul className="mt-3 max-h-80 space-y-2 overflow-auto pr-1">
          {kelas.map((k) => (
            <li
              key={k.id}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_5.5rem] items-center gap-2"
            >
              <span className="text-[11px] font-semibold text-foreground">{k.nama}</span>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                {k.kapasitas === null ? (
                  <div className="h-full w-0" />
                ) : (
                  <div
                    className={cn(
                      "h-full rounded-full",
                      k.penuh
                        ? "bg-destructive"
                        : (k.terisi ?? 0) >= 90
                          ? "bg-warning"
                          : "bg-primary",
                    )}
                    style={{ width: `${Math.max(2, Math.min(100, k.terisi ?? 0))}%` }}
                  />
                )}
              </div>
              <span
                className={cn(
                  "text-right text-[11px] tabular-nums",
                  k.penuh ? "font-semibold text-destructive" : "text-muted-foreground",
                )}
              >
                {bilangan(k.siswa)}/{k.kapasitas === null ? "—" : bilangan(k.kapasitas)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        {metrik.rombelTanpaKapasitas > 0
          ? `${metrik.rombelTanpaKapasitas} rombel belum mengisi kapasitas dan tidak dihitung sebagai kapasitas. `
          : ""}
        Total {bilangan(metrik.siswaDenganKapasitas)} siswa di rombel terisi di{" "}
        {bilangan(metrik.kapasitas)} kursi ({metrik.utilisasi}%).{" "}
        {metrik.siswa - metrik.siswaDenganKapasitas > 0
          ? `${bilangan(metrik.siswa - metrik.siswaDenganKapasitas)} siswa ada di rombel tanpa kapasitas.`
          : ""}
      </p>
    </Card>
  );
}

/** Drilldown satu sekolah (rute /pusat/$schoolId). */
export function DetailSekolahPusat({ schoolId }: { schoolId: string }) {
  const { data, galat } = usePusatDetail(schoolId);
  return (
    <AppShell>
      <PageHeader
        judul={data ? `Detail — ${data.sekolah.nama}` : "Detail Sekolah"}
        deskripsi="Rincian data sekolah terpilih. Akses baca saja; perubahan data tetap melalui akun sekolah."
        aksi={
          <Link
            to="/pusat"
            className="inline-flex items-center gap-1 rounded-md border border-input px-3 py-2 text-xs font-semibold hover:bg-accent"
          >
            <ArrowLeft className="size-3" /> Kembali ke dashboard
          </Link>
        }
      />
      {galat ? <MuatGagal galat={galat} /> : null}
      {!data && !galat ? <Muat /> : null}
      {data ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">{data.sekolah.nama}</h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3" /> {data.sekolah.alamat || "Alamat belum diisi"}
                </p>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                <p>NPSN {data.sekolah.npsn}</p>
                <p>{data.sekolah.kepalaSekolah}</p>
                <p>
                  {data.sekolah.tahunAjaran} · Semester {data.sekolah.semester}
                </p>
              </div>
            </div>
          </Card>
          {data.sekolah.dataMode === "simulasi" ? (
            <div
              role="status"
              className="rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-foreground"
            >
              Data sekolah ini sintetis untuk presentasi dan bukan catatan operasional resmi.
            </div>
          ) : null}

          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Kpi
              label="Siswa"
              nilai={bilangan(data.metrik.siswa)}
              keterangan={`${bilangan(data.metrik.rombel)} rombel`}
              icon={Users}
              aksen="info"
            />
            <Kpi
              label="Guru"
              nilai={bilangan(data.metrik.guru)}
              keterangan="Tenaga pengajar tercatat"
              icon={GraduationCap}
              aksen="success"
            />
            <Kpi
              label="Rasio siswa : guru"
              nilai={rasioLabel(data.rasio)}
              keterangan="Dibulatkan ke atas"
              icon={GraduationCap}
              aksen="primary"
            />
            <Kpi
              label="Okupansi kursi"
              nilai={data.metrik.kapasitas > 0 ? data.metrik.utilisasi : "—"}
              satuan={data.metrik.kapasitas > 0 ? "%" : ""}
              keterangan={
                data.metrik.kapasitas > 0
                  ? `${bilangan(data.metrik.siswaDenganKapasitas)} / ${bilangan(data.metrik.kapasitas)} kursi` +
                    (data.metrik.rombelTanpaKapasitas > 0
                      ? ` · ${data.metrik.rombelTanpaKapasitas} rombel tanpa kapasitas`
                      : "")
                  : "Kapasitas belum diisi"
              }
              icon={Building2}
              aksen={
                data.metrik.kapasitas > 0
                  ? data.metrik.utilisasi > 100
                    ? "danger"
                    : "warning"
                  : "info"
              }
              bar={
                data.metrik.kapasitas > 0
                  ? {
                      nilai: data.metrik.utilisasi,
                      nada: data.metrik.utilisasi > 100 ? "bg-destructive" : "bg-warning",
                    }
                  : undefined
              }
            />
            <Kpi
              label="Kehadiran siswa"
              nilai={data.metrik.kehadiranSampel > 0 ? data.metrik.kehadiran : "—"}
              satuan={data.metrik.kehadiranSampel > 0 ? "%" : ""}
              keterangan={`${bilangan(data.metrik.kehadiranSampel)} catatan`}
              icon={CalendarCheck}
              aksen="success"
              bar={
                data.metrik.kehadiranSampel > 0
                  ? { nilai: data.metrik.kehadiran, nada: "bg-success" }
                  : undefined
              }
            />
            <Kpi
              label="Serapan anggaran"
              nilai={data.metrik.laporAnggaran ? data.metrik.serapan : "—"}
              satuan={data.metrik.laporAnggaran ? "%" : ""}
              keterangan={
                data.metrik.laporAnggaran
                  ? `${rupiahSingkat(data.metrik.realisasi)} / ${rupiahSingkat(data.metrik.pagu)}`
                  : "Belum ada pagu tercatat"
              }
              icon={Wallet}
              aksen="primary"
              bar={
                data.metrik.laporAnggaran
                  ? { nilai: data.metrik.serapan, nada: "bg-primary" }
                  : undefined
              }
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <PaneKelas kelas={data.kelas} metrik={data.metrik} />
            <GrafikAnggaranProgram
              data={data.anggaran}
              judul="Pagu vs realisasi per program"
              deskripsi="Rincian pagu dan realisasi dari baris anggaran sekolah ini."
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Kehadiran siswa per tanggal
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Persentase hadir dan terlambat dari catatan presensi.
                </p>
              </div>
              {data.kehadiran.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Belum ada catatan kehadiran siswa.
                </p>
              ) : (
                <TabelData
                  judul="Presensi siswa"
                  data={data.kehadiran}
                  kolom={[
                    { judul: "Tanggal", render: (h) => h.tanggal },
                    { judul: "Catatan", kanan: true, render: (h) => bilangan(h.total) },
                    { judul: "Hadir", kanan: true, render: (h) => `${h.persen}%` },
                  ]}
                />
              )}
            </Card>
          </div>

          <TabelData
            judul="Rekap kehadiran harian per kelas"
            deskripsi="Kehadiran dihitung dari siswa hadir dan terlambat pada setiap kelas."
            data={data.kehadiranPerKelas}
            kolom={[
              { judul: "Tanggal", render: (h) => h.tanggal },
              { judul: "Kelas", render: (h) => h.kelas },
              { judul: "Catatan", kanan: true, render: (h) => bilangan(h.total) },
              { judul: "Hadir", kanan: true, render: (h) => `${h.persen}%` },
            ]}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Kehadiran guru per tanggal
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Dari catatan smart gate / absensi ASN yang tersedia.
                </p>
              </div>
              {data.kehadiranGuru.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Belum ada catatan kehadiran guru. Data akan muncul saat smart gate atau absensi
                  ASN terhubung.
                </p>
              ) : (
                <TabelData
                  judul="Presensi guru"
                  data={data.kehadiranGuru}
                  kolom={[
                    { judul: "Tanggal", render: (h) => h.tanggal },
                    { judul: "Guru masuk", kanan: true, render: (h) => bilangan(h.hadir) },
                    {
                      judul: "Cakupan",
                      kanan: true,
                      render: (h) => `${h.hadir}/${h.total} · ${h.persen}%`,
                    },
                  ]}
                />
              )}
            </Card>
            <TabelData
              judul="Serapan anggaran per program"
              deskripsi="Realisasi terhadap pagu yang tercatat."
              data={data.anggaran}
              kolom={[
                { judul: "Program", render: (a) => a.program },
                { judul: "Pagu", kanan: true, render: (a) => rupiah(a.pagu) },
                { judul: "Realisasi", kanan: true, render: (a) => rupiah(a.realisasi) },
                { judul: "Serapan", kanan: true, render: (a) => `${a.serapan}%` },
              ]}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <GrafikKomposisiGuru
              data={data.komposisiGuru}
              dataPerJenjang={data.perJenjang}
              judul="Komposisi guru sekolah ini"
            />
            <TabelData
              judul="Perangkat tercatat"
              deskripsi="Status perangkat smart school."
              data={data.perangkat}
              kolom={[
                { judul: "Nama", render: (d) => d.nama },
                { judul: "Tipe", render: (d) => d.tipe },
                {
                  judul: "Status",
                  render: (d) => <StatusPill nada={nadaStatus(d.status)}>{d.status}</StatusPill>,
                },
              ]}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <GrafikJenjang data={data.perJenjang} />
            <GrafikTrenKehadiran tren={data.tren} />
          </div>

          <TabelData
            judul="Aktivitas audit terbaru"
            deskripsi="Riwayat perubahan data di sekolah ini."
            data={data.audit}
            kolom={[
              { judul: "Aksi", render: (a) => a.aksi },
              { judul: "Oleh", render: (a) => a.aktor },
              { judul: "Waktu", render: (a) => a.waktu },
            ]}
          />
          <CatatanSumber />
        </div>
      ) : null}
    </AppShell>
  );
}
