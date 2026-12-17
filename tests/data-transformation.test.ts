import assert from "node:assert/strict";
import test from "node:test";

import { applyTransformRules, type TransformSheet } from "../src/lib/data-transformation";

const sheets: TransformSheet[] = [
  {
    name: "Siswa",
    rows: [
      { nama: "  Siti   Aminah ", nisn: " 00123 ", tanggal: "17/08/2012", kelas: "VII A" },
      { nama: "BUDI", nisn: "00456", tanggal: null, kelas: "VII B" },
    ],
  },
];

test("applies string cleanup and date normalization only to configured fields", () => {
  const result = applyTransformRules(sheets, [
    { sheet: "Siswa", column: "nama", operation: "normalize-space" },
    { sheet: "Siswa", column: "nisn", operation: "trim" },
    { sheet: "Siswa", column: "tanggal", operation: "normalize-date" },
  ]);
  assert.deepEqual(result[0]?.rows, [
    { nama: "Siti Aminah", nisn: "00123", tanggal: "2012-08-17", kelas: "VII A" },
    { nama: "BUDI", nisn: "00456", tanggal: null, kelas: "VII B" },
  ]);
  assert.equal(sheets[0]?.rows[0]?.nama, "  Siti   Aminah ");
});

test("fills blank cells and parses decimal values", () => {
  const result = applyTransformRules(
    [{ name: "Nilai", rows: [{ skor: "87,5", catatan: "" }] }],
    [
      { sheet: "Nilai", column: "skor", operation: "parse-number" },
      { sheet: "Nilai", column: "catatan", operation: "default", value: "Belum ada" },
    ],
  );
  assert.deepEqual(result[0]?.rows, [{ skor: 87.5, catatan: "Belum ada" }]);
});

test("reports invalid values with sheet, row, and column context", () => {
  assert.throws(
    () =>
      applyTransformRules(
        [{ name: "Nilai", rows: [{ skor: "delapan puluh" }] }],
        [{ sheet: "Nilai", column: "skor", operation: "parse-number" }],
      ),
    /Nilai baris 2, kolom skor/,
  );
});
