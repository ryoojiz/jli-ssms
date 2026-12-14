import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  GraduationCap,
  MapPin,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell, PageHeader, StatusPill } from "@/components/app-shell";
import { TabelData } from "@/components/data-table";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getPusatSchoolDetail, getPusatSnapshot } from "@/lib/pusat.functions";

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
const WARNA_GRAFIK = [
  "var(--color-primary)",
  "var(--color-info)",
  "var(--color-success)",
  "var(--color-warning)",
  "var(--color-destructive)",
];
const WARNA_IKON: Record<string, string> = {
  primary: "text-primary",
  info: "text-info",
  success: "text-success",
  warning: "text-warning-foreground",
  danger: "text-destructive",
};

function useSnapshot() {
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

function useDetail(schoolId: string) {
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
  if (tanpa === rombel) return "Asumsi 32 kursi/rombel (belum diisi)";
  return `${tanpa}/${rombel} rombel pakai asumsi 32 kursi`;
}

function KartuRingkas({
  total,
  rasio,
  jumlahSekolah,
  melapor,
}: {
  total: Snapshot["total"];
  rasio: number;
  jumlahSekolah: number;
  melapor: Snapshot["sekolahMelapor"];
}) {
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
      <Kpi
        label="Sekolah"
        nilai={bilangan(jumlahSekolah)}
        keterangan={`${melapor.data} mengirim data`}
        icon={Building2}
      />
      <Kpi
        label="Siswa"
        nilai={bilangan(total.siswa)}
        keterangan={`${bilangan(total.rombel)} rombel`}
        icon={Users}
        aksen="info"
      />
      <Kpi
        label="Guru"
        nilai={bilangan(total.guru)}
        keterangan="Tenaga pengajar tercatat"
        icon={GraduationCap}
        aksen="success"
      />
      <Kpi
        label="Rasio siswa : guru"
        nilai={rasioLabel(rasio)}
        keterangan="Dibulatkan ke atas"
        icon={GraduationCap}
        aksen="primary"
      />
      <Kpi
        label="Okupansi kursi"
        nilai={total.utilisasi}
        satuan="%"
        keterangan={`${bilangan(total.siswa)} / ${bilangan(total.kapasitas)} kursi`}
        icon={Building2}
        aksen={total.utilisasi > 100 ? "danger" : "warning"}
        bar={{
          nilai: total.utilisasi,
          nada: total.utilisasi > 100 ? "bg-destructive" : "bg-warning",
        }}
      />
      <Kpi
        label="Kehadiran siswa"
        nilai={melapor.kehadiran > 0 ? total.kehadiran : "—"}
        satuan={melapor.kehadiran > 0 ? "%" : ""}
        keterangan={
          melapor.kehadiran > 0
            ? `${melapor.kehadiran} sekolah · ${bilangan(total.kehadiranSampel)} catatan`
            : "Belum ada catatan presensi"
        }
        icon={CalendarCheck}
        aksen="success"
        bar={melapor.kehadiran > 0 ? { nilai: total.kehadiran, nada: "bg-success" } : undefined}
      />
      <Kpi
        label="Serapan anggaran"
        nilai={melapor.anggaran > 0 ? total.serapan : "—"}
        satuan={melapor.anggaran > 0 ? "%" : ""}
        keterangan={
          melapor.anggaran > 0
            ? `${rupiahSingkat(total.realisasi)} / ${rupiahSingkat(total.pagu)}`
            : "Belum ada pagu tercatat"
        }
        icon={Wallet}
        aksen="primary"
        bar={melapor.anggaran > 0 ? { nilai: total.serapan, nada: "bg-primary" } : undefined}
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
  const lewat = [...sekolah]
    .filter((s) => s.utilisasi > 100)
    .sort((a, b) => b.utilisasi - a.utilisasi);
  const hadirRendah = [...sekolah]
    .filter((s) => s.kehadiranSampel > 0 && s.kehadiran < 95)
    .sort((a, b) => a.kehadiran - b.kehadiran);
  const serapanRendah = [...sekolah]
    .filter((s) => s.laporAnggaran && s.serapan < 80)
    .sort((a, b) => a.serapan - b.serapan);
  const rombelPenuh = sekolah.reduce((n, s) => n + s.kelasPenuh, 0);
  const kurangKursi = Math.max(0, total.siswa - total.kapasitas);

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
            nilai: `${s.utilisasi}% (+${bilangan(s.siswa - s.kapasitas)} kursi)`,
          }))}
          kosong="Tidak ada sekolah yang melebihi kapasitas."
          catatan={
            rombelPenuh > 0
              ? `${rombelPenuh} rombel penuh · kekurangan ${bilangan(kurangKursi)} kursi`
              : undefined
          }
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
      <div className="mt-3 h-64">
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
    siswa: s.siswa,
    kapasitas: s.kapasitas,
  }));
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-foreground">Okupansi kursi</h2>
      <p className="text-xs text-muted-foreground">
        Siswa terhadap kapasitas rombel. Garis 100% = kapasitas penuh.
      </p>
      <div className="mt-3 h-64">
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
function GrafikKehadiran({ sekolah }: { sekolah: Sekolah[] }) {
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
function GrafikAnggaran({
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
  judul = "Komposisi guru",
}: {
  data: Array<{ status: string; jumlah: number }>;
  judul?: string;
}) {
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-foreground">{judul}</h2>
      <p className="text-xs text-muted-foreground">
        Berdasarkan status kepegawaian (PNS, PPPK, honorer, dan lainnya).
      </p>
      {data.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">Belum ada data guru.</p>
      ) : (
        <div className="mt-3 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="jumlah"
                nameKey="status"
                innerRadius={44}
                outerRadius={80}
                paddingAngle={2}
                label={labelPersenSektor}
                labelLine={false}
              >
                {data.map((_, i) => (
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

function TabelSekolah({ sekolah }: { sekolah: Sekolah[] }) {
  return (
    <TabelData
      judul="Rekap seluruh sekolah"
      deskripsi="Klik nama sekolah untuk membuka drilldown data sekolah tersebut."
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
          render: (s) => (
            <span className={s.utilisasi > 100 ? "font-semibold text-destructive" : undefined}>
              {bilangan(s.siswa)}/{bilangan(s.kapasitas)} · {s.utilisasi}%
            </span>
          ),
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
      Kapasitas kursi diambil dari kolom kapasitas tiap rombel; bila sekolah belum mengisinya,
      dipakai asumsi 32 kursi/rombel dan jumlahnya ditandai. Rasio siswa : guru = jumlah siswa
      dibagi jumlah guru, dibulatkan ke atas. Serapan anggaran = realisasi dibagi pagu dari baris
      anggaran sekolah.
    </p>
  );
}

function IsiRingkasan({ data }: { data: Snapshot }) {
  return (
    <div className="space-y-4">
      <KartuRingkas
        total={data.total}
        rasio={data.rasio}
        jumlahSekolah={data.sekolah.length}
        melapor={data.sekolahMelapor}
      />
      <SorotanPengawasan sekolah={data.sekolah} total={data.total} />
      <GrafikSiswaGuruRasio sekolah={data.sekolah} />
      <div className="grid gap-4 lg:grid-cols-3">
        <GrafikOkupansi sekolah={data.sekolah} total={data.total} />
        <GrafikKehadiran sekolah={data.sekolah} />
        <GrafikKomposisiGuru data={data.komposisiGuru} />
      </div>
      <GrafikAnggaran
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
  const { data, galat } = useSnapshot();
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
      {data ? <IsiRingkasan data={data} /> : null}
    </AppShell>
  );
}

/** Halaman dashboard pusat (rute /pusat). */
export function DashboardPusat() {
  const { data, galat } = useSnapshot();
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
          <p className="text-xs text-muted-foreground">
            Data diambil{" "}
            {new Date(data.dibuatPada).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB.
            Sekolah tanpa catatan ditampilkan dengan status “Belum ada data”.
          </p>
          <IsiRingkasan data={data} />
        </div>
      ) : null}
    </AppShell>
  );
}

/** Rincian kapasitas per kelas: terisi, kapasitas, dan asal angkanya. */
function PaneKelas({ kelas, metrik }: { kelas: Detail["kelas"]; metrik: Detail["metrik"] }) {
  const penuh = kelas.filter((k) => k.penuh);
  const asumsi = kelas.filter((k) => !k.kapasitasTercatat);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Kapasitas per kelas</h2>
          <p className="text-xs text-muted-foreground">
            Jumlah siswa terhadap kapasitas tiap rombel.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusPill nada={penuh.length > 0 ? "bahaya" : "baik"}>
            {penuh.length} rombel di atas kapasitas
          </StatusPill>
          <StatusPill nada={asumsi.length > 0 ? "peringatan" : "baik"}>
            {asumsi.length} pakai asumsi 32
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
                <div
                  className={cn(
                    "h-full rounded-full",
                    k.penuh ? "bg-destructive" : k.terisi >= 90 ? "bg-warning" : "bg-primary",
                  )}
                  style={{ width: `${Math.max(2, Math.min(100, k.terisi))}%` }}
                />
              </div>
              <span
                className={cn(
                  "text-right text-[11px] tabular-nums",
                  k.penuh ? "font-semibold text-destructive" : "text-muted-foreground",
                )}
              >
                {bilangan(k.siswa)}/{bilangan(k.kapasitas)}
                {k.kapasitasTercatat ? "" : "*"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        {asumsi.length > 0
          ? `* Kapasitas belum diisi sekolah; dipakai asumsi ${32} kursi/rombel. `
          : ""}
        Total {bilangan(metrik.siswa)} siswa di {bilangan(metrik.kapasitas)} kursi (
        {metrik.utilisasi}%).
      </p>
    </Card>
  );
}

/** Drilldown satu sekolah (rute /pusat/$schoolId). */
export function DetailSekolahPusat({ schoolId }: { schoolId: string }) {
  const { data, galat } = useDetail(schoolId);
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
              nilai={data.metrik.utilisasi}
              satuan="%"
              keterangan={`${bilangan(data.metrik.siswa)} / ${bilangan(data.metrik.kapasitas)} kursi`}
              icon={Building2}
              aksen={data.metrik.utilisasi > 100 ? "danger" : "warning"}
              bar={{
                nilai: data.metrik.utilisasi,
                nada: data.metrik.utilisasi > 100 ? "bg-destructive" : "bg-warning",
              }}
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
            <GrafikAnggaran
              data={data.anggaran}
              judul="Pagu vs realisasi per program"
              deskripsi="Rincian pagu dan realisasi dari baris anggaran sekolah ini."
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {data.kehadiran.length === 0 ? (
              <Card className="p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Kehadiran siswa per tanggal
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Persentase hadir dan terlambat dari catatan presensi.
                </p>
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Belum ada catatan kehadiran siswa.
                </p>
              </Card>
            ) : (
              <TabelData
                judul="Kehadiran siswa per tanggal"
                deskripsi="Persentase hadir dan terlambat dari catatan presensi."
                data={data.kehadiran}
                kolom={[
                  { judul: "Tanggal", render: (h) => h.tanggal },
                  { judul: "Catatan", kanan: true, render: (h) => bilangan(h.total) },
                  { judul: "Hadir", kanan: true, render: (h) => `${h.persen}%` },
                ]}
              />
            )}
            <GrafikKomposisiGuru data={data.komposisiGuru} judul="Komposisi guru sekolah ini" />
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
