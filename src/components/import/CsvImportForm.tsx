"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Textarea } from "@/components/ui";

const FIELDS = ["email", "first_name", "last_name", "company", "title"] as const;

function parseCsv(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
}

export function CsvImportForm() {
  const router = useRouter();
  const [raw, setRaw] = useState(
    "Email,First,Last,Company,Title\nalex@acme.com,Alex,Reed,Acme,VP Sales",
  );
  const [filename, setFilename] = useState("paste.csv");
  const [mapping, setMapping] = useState<Record<string, string>>({
    email: "Email",
    first_name: "First",
    last_name: "Last",
    company: "Company",
    title: "Title",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const headers = useMemo(() => {
    const rows = parseCsv(raw);
    return rows[0] || [];
  }, [raw]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const rows = parseCsv(raw);
      if (rows.length < 2) throw new Error("Need a header row and at least one data row");
      const header = rows[0];
      const dataRows = rows.slice(1, 201).map((cols) => {
        const obj: Record<string, string> = {};
        header.forEach((h, i) => {
          obj[h] = cols[i] || "";
        });
        return obj;
      });

      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ filename, mapping, rows: dataRows }),
      });
      const data = (await res.json()) as {
        error?: string;
        success?: number;
        skipped?: number;
        importId?: string;
      };
      if (!res.ok) throw new Error(data.error || "Import failed");
      setResult(
        `Imported ${data.success ?? 0} contacts` +
          (data.skipped ? `, skipped ${data.skipped}` : ""),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-surface space-y-4 p-5">
      <h3 className="font-display text-lg font-semibold">CSV paste mapper</h3>
      <Input
        value={filename}
        onChange={(e) => setFilename(e.target.value)}
        placeholder="Filename"
      />
      <Textarea
        rows={8}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        placeholder="Paste CSV with header row"
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <label key={field} className="text-xs">
            <span className="mb-1 block font-medium capitalize text-ink-muted">
              {field.replace("_", " ")}
            </span>
            <select
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              value={mapping[field] || ""}
              onChange={(e) =>
                setMapping((m) => ({ ...m, [field]: e.target.value }))
              }
            >
              <option value="">— skip —</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {result ? <p className="text-sm text-success">{result}</p> : null}
      <Button type="submit" disabled={busy}>
        {busy ? "Importing…" : "Import contacts"}
      </Button>
    </form>
  );
}
