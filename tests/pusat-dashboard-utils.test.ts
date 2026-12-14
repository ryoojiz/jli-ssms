import assert from "node:assert/strict";
import { test } from "node:test";

import { rekomendasiPemerataan } from "../src/lib/pusat-dashboard.utils";

test("recommends the nearest school with available capacity for over-capacity schools", () => {
  const rekomendasi = rekomendasiPemerataan([
    {
      id: "over",
      nama: "Sekolah padat",
      siswa: 120,
      kapasitas: 100,
      latitude: -6.2,
      longitude: 106.8,
    },
    {
      id: "near",
      nama: "Sekolah dekat",
      siswa: 70,
      kapasitas: 100,
      latitude: -6.201,
      longitude: 106.8,
    },
    {
      id: "far",
      nama: "Sekolah jauh",
      siswa: 50,
      kapasitas: 100,
      latitude: -6.3,
      longitude: 106.8,
    },
  ]);

  assert.deepEqual(rekomendasi, [
    {
      sekolahAsal: "Sekolah padat",
      siswaDiAtasKapasitas: 20,
      sekolahTujuan: "Sekolah dekat",
      kursiTersedia: 30,
      muridDapatDialihkan: 20,
      jarakKm: 0.1,
    },
  ]);
});

test("does not recommend destinations without coordinates or spare capacity", () => {
  const rekomendasi = rekomendasiPemerataan([
    {
      id: "over",
      nama: "Sekolah padat",
      siswa: 120,
      kapasitas: 100,
      latitude: -6.2,
      longitude: 106.8,
    },
    {
      id: "unknown",
      nama: "Lokasi belum ada",
      siswa: 50,
      kapasitas: 100,
      latitude: null,
      longitude: null,
    },
    {
      id: "full",
      nama: "Sekolah penuh",
      siswa: 100,
      kapasitas: 100,
      latitude: -6.21,
      longitude: 106.8,
    },
  ]);

  assert.deepEqual(rekomendasi, []);
});
