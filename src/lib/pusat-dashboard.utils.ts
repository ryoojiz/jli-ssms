export type SchoolCapacity = {
  id: string;
  nama: string;
  siswa: number;
  kapasitas: number;
  latitude: number | null;
  longitude: number | null;
};

export type RekomendasiPemerataan = {
  sekolahAsal: string;
  siswaDiAtasKapasitas: number;
  sekolahTujuan: string;
  kursiTersedia: number;
  muridDapatDialihkan: number;
  jarakKm: number;
};

const jarakKm = (a: SchoolCapacity, b: SchoolCapacity) => {
  if (a.latitude === null || a.longitude === null || b.latitude === null || b.longitude === null)
    return null;
  const radian = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * radian;
  const dLon = (b.longitude - a.longitude) * radian;
  const latA = a.latitude * radian;
  const latB = b.latitude * radian;
  const haversine =
    Math.sin(dLat / 2) ** 2 + Math.cos(latA) * Math.cos(latB) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

export function rekomendasiPemerataan(sekolah: SchoolCapacity[]): RekomendasiPemerataan[] {
  return sekolah.flatMap((asal) => {
    const siswaDiAtasKapasitas = asal.siswa - asal.kapasitas;
    if (siswaDiAtasKapasitas <= 0) return [];
    const tujuan = sekolah
      .filter((calon) => calon.id !== asal.id && calon.kapasitas > calon.siswa)
      .map((calon) => ({ calon, jarak: jarakKm(asal, calon) }))
      .filter((hasil): hasil is { calon: SchoolCapacity; jarak: number } => hasil.jarak !== null)
      .sort((a, b) => a.jarak - b.jarak)[0];
    if (!tujuan) return [];
    return [
      {
        sekolahAsal: asal.nama,
        siswaDiAtasKapasitas,
        sekolahTujuan: tujuan.calon.nama,
        kursiTersedia: tujuan.calon.kapasitas - tujuan.calon.siswa,
        muridDapatDialihkan: Math.min(
          siswaDiAtasKapasitas,
          tujuan.calon.kapasitas - tujuan.calon.siswa,
        ),
        jarakKm: Math.round(tujuan.jarak * 10) / 10,
      },
    ];
  });
}
