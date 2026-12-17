import { useEffect, useMemo, useState } from "react";
import { Check, ListRestart, Plus, Save, WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  applyTransformRules,
  TRANSFORM_OPERATIONS,
  type TransformOperation,
  type TransformRule,
  type TransformSheet,
} from "@/lib/data-transformation";
import { ambilResepImpor, simpanResepImpor } from "@/lib/data-import-recipes.functions";

type Props = {
  channel: string;
  sheets: TransformSheet[];
  onApply: (rules: TransformRule[]) => void;
  onCancel: () => void;
};

const OPERATION_LABEL: Record<TransformOperation, string> = {
  trim: "Hapus spasi di awal/akhir",
  "normalize-space": "Rapikan spasi berlebih",
  uppercase: "Huruf besar",
  lowercase: "Huruf kecil",
  replace: "Ganti teks",
  default: "Isi nilai kosong",
  "parse-number": "Ubah menjadi angka",
  "normalize-date": "Standarkan tanggal (YYYY-MM-DD)",
};

export function DataTransformationWizard({ channel, sheets, onApply, onCancel }: Props) {
  const [rules, setRules] = useState<TransformRule[]>([]);
  const [recipes, setRecipes] = useState<Awaited<ReturnType<typeof ambilResepImpor>>>([]);
  const [selectedField, setSelectedField] = useState("");
  const [operation, setOperation] = useState<TransformOperation>("trim");
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const [value, setValue] = useState("");
  const [recipeName, setRecipeName] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const fields = useMemo(
    () =>
      sheets.flatMap((sheet) =>
        [...new Set(sheet.rows.flatMap((row) => Object.keys(row)))].map((column) => ({
          id: JSON.stringify([sheet.name, column]),
          sheet: sheet.name,
          column,
          sample: sheet.rows.find((row) => row[column] !== null && row[column] !== undefined)?.[
            column
          ],
        })),
      ),
    [sheets],
  );
  const preview = useMemo(() => {
    try {
      return { sheets: applyTransformRules(sheets, rules), error: null };
    } catch (error) {
      return { sheets, error: error instanceof Error ? error.message : "Pratinjau gagal." };
    }
  }, [sheets, rules]);

  useEffect(() => {
    let active = true;
    void ambilResepImpor({ data: { channel } })
      .then((items) => {
        if (active) setRecipes(items);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (active)
          setMessage({
            ok: false,
            text: error instanceof Error ? error.message : "Resep transformasi gagal dimuat.",
          });
      });
    return () => {
      active = false;
    };
  }, [channel]);

  function addRule() {
    const field = fields.find((item) => item.id === selectedField);
    if (!field) return;
    const rule: TransformRule = {
      sheet: field.sheet,
      column: field.column,
      operation,
      ...(operation === "replace" ? { find, replacement } : {}),
      ...(operation === "default" ? { value } : {}),
    };
    setRules((current) => [
      ...current.filter((item) => item.sheet !== rule.sheet || item.column !== rule.column),
      rule,
    ]);
    setMessage(null);
  }

  async function saveRecipe() {
    if (!recipeName.trim()) {
      setMessage({ ok: false, text: "Masukkan nama resep terlebih dahulu." });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      await simpanResepImpor({ data: { channel, name: recipeName.trim(), rules } });
      setRecipes(await ambilResepImpor({ data: { channel } }));
      setMessage({ ok: true, text: "Resep transformasi tersimpan dan siap digunakan kembali." });
    } catch (error) {
      console.error(error);
      setMessage({
        ok: false,
        text: error instanceof Error ? error.message : "Resep transformasi gagal disimpan.",
      });
    } finally {
      setLoading(false);
    }
  }

  function loadRecipe(id: string) {
    const recipe = recipes.find((item) => item.id === id);
    if (recipe) {
      setRules(recipe.rules);
      setMessage({ ok: true, text: `Resep "${recipe.name}" dimuat.` });
    }
  }

  const selected = fields.find((field) => field.id === selectedField);
  const sampleText = (input: unknown) =>
    input === null || input === undefined || input === "" ? "—" : String(input);

  return (
    <Card className="mt-4 p-5">
      <div className="mb-5 flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          <WandSparkles className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-semibold">Wizard transformasi data</h2>
          <p className="text-sm text-muted-foreground">
            Atur pembersihan data, tinjau hasilnya, lalu simpan sebagai resep untuk impor
            berikutnya.
          </p>
        </div>
      </div>

      <div className="mb-5 grid gap-3 rounded-lg bg-muted/50 p-4 md:grid-cols-[1fr_auto] md:items-end">
        <label className="grid gap-1.5 text-sm font-medium">
          Gunakan resep tersimpan
          <Select value="" onValueChange={loadRecipe} disabled={!recipes.length}>
            <SelectTrigger aria-label="Pilih resep transformasi">
              <SelectValue placeholder={recipes.length ? "Pilih resep" : "Belum ada resep"} />
            </SelectTrigger>
            <SelectContent>
              {recipes.map((recipe) => (
                <SelectItem key={recipe.id} value={recipe.id}>
                  {recipe.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <span className="text-xs text-muted-foreground">
          Resep tersimpan hanya tersedia pada sekolah dan kanal impor ini.
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(12rem,1.3fr)_minmax(12rem,1fr)_minmax(12rem,1fr)_auto] lg:items-end">
        <label className="grid gap-1.5 text-sm font-medium">
          Kolom
          <Select value={selectedField} onValueChange={setSelectedField}>
            <SelectTrigger aria-label="Pilih kolom untuk ditransformasi">
              <SelectValue placeholder="Pilih sheet dan kolom" />
            </SelectTrigger>
            <SelectContent>
              {fields.map((field) => (
                <SelectItem key={field.id} value={field.id}>
                  {field.sheet} · {field.column.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Transformasi
          <Select
            value={operation}
            onValueChange={(next) => setOperation(next as TransformOperation)}
          >
            <SelectTrigger aria-label="Pilih jenis transformasi">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRANSFORM_OPERATIONS.map((item) => (
                <SelectItem key={item} value={item}>
                  {OPERATION_LABEL[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {operation === "replace" ? (
          <div className="grid grid-cols-2 gap-2">
            <Input
              aria-label="Cari teks"
              placeholder="Cari teks"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
            <Input
              aria-label="Ganti dengan"
              placeholder="Ganti dengan"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
            />
          </div>
        ) : operation === "default" ? (
          <Input
            aria-label="Nilai pengganti kosong"
            placeholder="Nilai pengganti kosong"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        ) : (
          <div className="rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground">
            Contoh: {sampleText(selected?.sample)}
          </div>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={addRule}
          disabled={!selected || (operation === "replace" && !find)}
        >
          <Plus className="mr-2 h-4 w-4" />
          Tambah aturan
        </Button>
      </div>

      {rules.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {rules.map((rule) => (
            <span
              key={`${rule.sheet}:${rule.column}`}
              className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs"
            >
              {rule.sheet} · {rule.column}: {OPERATION_LABEL[rule.operation]}
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Hapus aturan ${rule.column}`}
                onClick={() =>
                  setRules((current) =>
                    current.filter(
                      (item) => item.sheet !== rule.sheet || item.column !== rule.column,
                    ),
                  )
                }
              >
                ×
              </button>
            </span>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => setRules([])}>
            <ListRestart className="mr-1 h-4 w-4" />
            Hapus semua
          </Button>
        </div>
      )}

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Pratinjau hasil</h3>
          <span className="text-xs text-muted-foreground">
            {sheets.reduce((total, sheet) => total + sheet.rows.length, 0)} baris · maksimal 3 baris
            per sheet
          </span>
        </div>
        {preview.error ? (
          <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {preview.error}
          </p>
        ) : (
          <div className="max-h-72 space-y-3 overflow-auto">
            {preview.sheets.map((sheet) => {
              const columns = [...new Set(sheet.rows.flatMap((row) => Object.keys(row)))];
              return (
                <div key={sheet.name}>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">{sheet.name}</p>
                  {sheet.rows.length ? (
                    <div className="overflow-x-auto rounded-md border">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted">
                          <tr>
                            {columns.map((column) => (
                              <th
                                key={column}
                                className="whitespace-nowrap px-2 py-1.5 font-medium"
                              >
                                {column}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sheet.rows.slice(0, 3).map((row, index) => (
                            <tr key={index} className="border-t">
                              {columns.map((column) => (
                                <td key={column} className="max-w-56 truncate px-2 py-1.5">
                                  {sampleText(row[column])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Tidak ada baris pada sheet ini.</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Nama resep transformasi"
            placeholder="Nama resep untuk disimpan"
            value={recipeName}
            onChange={(event) => setRecipeName(event.target.value)}
            className="sm:w-64"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => void saveRecipe()}
            disabled={loading || rules.length === 0}
          >
            <Save className="mr-2 h-4 w-4" />
            Simpan resep
          </Button>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Kembali
          </Button>
          <Button type="button" onClick={() => onApply(rules)} disabled={!!preview.error}>
            <Check className="mr-2 h-4 w-4" />
            Terapkan & lanjutkan
          </Button>
        </div>
      </div>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-3 rounded-md p-3 text-sm ${message.ok ? "bg-accent text-foreground" : "bg-destructive/10 text-destructive"}`}
        >
          {message.text}
        </p>
      )}
    </Card>
  );
}
