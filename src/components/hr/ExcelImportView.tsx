"use client";

import { useState } from "react";
import { motion } from "motion/react";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { invokeFunction } from "@/lib/supabase";
import {
  CompanyInfo,
  ImportCredential,
  ImportErrorItem,
  ImportRow,
} from "@/lib/types";
import { downloadCsv, generatePassword, normalizeDigits } from "@/lib/utils";
import { MagneticButton } from "@/components/motion/MagneticButton";

interface ExcelImportViewProps {
  company: CompanyInfo;
  isDemo: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export function ExcelImportView({
  company,
  isDemo,
  onRefresh,
  onToast,
}: ExcelImportViewProps) {
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<
    | { type: "idle" }
    | { type: "msg"; text: string; progress?: number }
    | { type: "err"; text: string; errors?: ImportErrorItem[] }
    | { type: "ready"; count: number; rows: ImportRow[] }
    | {
        type: "done";
        created: ImportCredential[];
        linked: number;
        failed: ImportErrorItem[];
      }
  >({ type: "idle" });

  const handleFile = async (file: File) => {
    try {
      setStatus({ type: "msg", text: "جاري قراءة الملف والفحص..." });
      const wb = XLSX.read(await file.arrayBuffer());
      const ws = wb.Sheets["الموظفين"] || wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils
        .sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: "" })
        .slice(1);
      while (raw.length && raw[raw.length - 1].every((c) => String(c).trim() === "")) {
        raw.pop();
      }
      const keys: (keyof ImportRow)[] = [
        "code",
        "full_name",
        "department",
        "manager_code",
        "self_service",
        "role",
        "password",
        "email",
        "annual_balance",
      ];
      const rows = raw.map((r) =>
        Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""])) as unknown as ImportRow
      );

      if (isDemo) {
        if (!rows.length) {
          setStatus({ type: "err", text: "الملف فارغ — أضف سطراً واحداً على الأقل." });
          return;
        }
        setStatus({ type: "ready", count: rows.length, rows });
        return;
      }

      const v = await invokeFunction<{
        ok: boolean;
        count: number;
        errors: ImportErrorItem[];
      }>("import-employees", { mode: "validate", rows });

      if (!v.ok) {
        setStatus({
          type: "err",
          text: `فيه ${v.errors.length} خطأ. صحّحهم في الملف وارفعه تاني:`,
          errors: v.errors,
        });
        return;
      }
      setStatus({ type: "ready", count: v.count, rows });
    } catch (err) {
      setStatus({
        type: "err",
        text: err instanceof Error ? err.message : "تعذر قراءة الملف",
      });
    }
  };

  const runImport = async () => {
    if (status.type !== "ready") return;
    const rows = status.rows;
    try {
      if (isDemo) {
        setStatus({ type: "msg", text: "جاري المعالجة في وضع المعاينة...", progress: 70 });
        const creds: ImportCredential[] = rows.map((r, i) => ({
          code: r.code || `EMP${100 + i}`,
          name: r.full_name || "موظف جديد",
          password: r.password || generatePassword(8),
        }));
        setStatus({ type: "done", created: creds, linked: 0, failed: [] });
        onToast(`تمت محاكاة استيراد ${creds.length} موظف`);
        return;
      }

      const cr: ImportCredential[] = [];
      const fl: ImportErrorItem[] = [];
      for (let i = 0; i < rows.length; i += 50) {
        const done = Math.min(i + 50, rows.length);
        const pct = Math.round((done / Math.max(rows.length, 1)) * 100);
        setStatus({
          type: "msg",
          text: `جاري الإضافة... ${done} من ${rows.length}`,
          progress: pct,
        });
        const r = await invokeFunction<{
          credentials: ImportCredential[];
          failed: ImportErrorItem[];
        }>("import-employees", {
          mode: "create",
          rows: rows.slice(i, i + 50),
          start_line: i + 2,
        });
        cr.push(...r.credentials);
        fl.push(...r.failed);
      }

      const okCodes = new Set(cr.map((c) => c.code));
      const links = rows
        .filter((r) => r.manager_code && okCodes.has(normalizeDigits(r.code)))
        .map((r) => ({ code: r.code, manager_code: r.manager_code }));

      setStatus({ type: "msg", text: "جاري ربط المدراء...", progress: 95 });
      const k = links.length
        ? await invokeFunction<{ linked: number; failed: ImportErrorItem[] }>(
            "import-employees",
            { mode: "link", links }
          )
        : { linked: 0, failed: [] };

      await onRefresh();
      setStatus({
        type: "done",
        created: cr,
        linked: k.linked,
        failed: [...fl, ...k.failed],
      });
    } catch (err) {
      setStatus({
        type: "err",
        text: err instanceof Error ? err.message : "فشل الاستيراد",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-[26px]">
          استيراد الموظفين من Excel
        </h1>
        <p className="mt-1 text-sm text-[var(--mut)]">
          فحص كامل للأعمدة والبيانات قبل الإضافة مع توليد كلمات السر وربط المدراء
        </p>
      </div>

      <div className="grid gap-3.5 md:grid-cols-3">
        {[
          {
            n: "1",
            title: "تنزيل القالب المعتمد",
            desc: "املأ بيانات الموظفين طبقاً لشرح الأعمدة الموضح داخل القالب.",
            action: (
              <a
                href="employees_template.xlsx"
                download
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-2)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تنزيل القالب (.xlsx)</span>
              </a>
            ),
          },
          {
            n: "2",
            title: "الفحص التلقائي",
            desc: "ارفع الملف هنا لفحص جميع السطور والتأكد من خلوّها من الأخطاء قبل الإضافة.",
          },
          {
            n: "3",
            title: "تصدير بيانات الدخول",
            desc: "بعد اكتمال الإضافة، نزّل كشف بيانات الدخول لأن كلمات السر تظهر مرة واحدة فقط.",
          },
        ].map((step, i) => (
          <motion.div
            key={step.n}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-xs)]"
          >
            <span className="font-mono-num mb-3 inline-grid h-7 w-7 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 text-xs font-bold">
              {step.n}
            </span>
            <h3 className="text-sm font-semibold">{step.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--mut)]">{step.desc}</p>
            {step.action}
          </motion.div>
        ))}
      </div>

      {/* Dropzone */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed px-6 py-12 text-center transition-all duration-200 ${
          dragging
            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
            : "border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]/30"
        }`}
      >
        <input
          type="file"
          accept=".xlsx"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--ink-2)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:text-[var(--accent)]">
          <Upload className="h-5 w-5" />
        </div>
        <div className="text-sm font-semibold">
          اسحب ملف Excel (.xlsx) هنا أو اضغط للاختيار
        </div>
        <div className="mt-1 text-xs text-[var(--mut)]">
          سيتم التحقق من جميع السطور قبل حفظ أي حساب
        </div>
      </label>

      {/* Output Area */}
      {status.type === "msg" && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <div>{status.text}</div>
          {typeof status.progress === "number" && (
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <div
                style={{ width: `${status.progress}%` }}
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              />
            </div>
          )}
        </div>
      )}

      {status.type === "ready" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--jade)]/30 bg-[var(--jade-soft)] px-4 py-3 text-sm text-[var(--jade)]">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            <span>
              الملف سليم: <b>{status.count}</b> موظف جاهزين للإضافة.
            </span>
          </div>
          <MagneticButton onClick={runImport}>ابدأ الاستيراد</MagneticButton>
        </div>
      )}

      {status.type === "err" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[var(--crimson)]/30 bg-[var(--crimson-soft)] px-4 py-3 text-sm text-[var(--crimson)]">
            {status.text}
          </div>
          {status.errors && status.errors.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)]/50 text-xs text-[var(--mut)]">
                    <th className="px-4 py-3">السطر</th>
                    <th className="px-4 py-3">العمود</th>
                    <th className="px-4 py-3">المشكلة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {status.errors.map((x, idx) => (
                    <tr key={idx}>
                      <td className="font-mono-num px-4 py-2.5">{x.line}</td>
                      <td className="px-4 py-2.5">{x.field}</td>
                      <td className="px-4 py-2.5 text-[var(--crimson)]">{x.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {status.type === "done" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--jade)]/30 bg-[var(--jade-soft)] px-4 py-3 text-sm text-[var(--jade)]">
            <span>
              تمت إضافة <b>{status.created.length}</b> موظف وربط <b>{status.linked}</b>{" "}
              مدير.
            </span>
            {status.created.length > 0 && (
              <MagneticButton
                onClick={() =>
                  downloadCsv("بيانات-الدخول.csv", [
                    ["كود الشركة", "الكود الوظيفي", "الاسم", "كلمة السر"],
                    ...status.created.map((c) => [
                      company.company_code || "",
                      c.code,
                      c.name,
                      c.password,
                    ]),
                  ])
                }
              >
                تنزيل كشف بيانات الدخول
              </MagneticButton>
            )}
          </div>
          {status.created.length > 0 && (
            <p className="text-xs text-[var(--mut)]">
              احفظ الكشف الآن، كلمات السر المتولدة مش بتظهر تاني.
            </p>
          )}
          {status.failed.length > 0 && (
            <div className="rounded-xl border border-[var(--crimson)]/30 bg-[var(--crimson-soft)] p-4 text-xs leading-relaxed text-[var(--crimson)]">
              فشل {status.failed.length}:
              {status.failed.map((x, idx) => (
                <div key={idx}>
                  {(x.line ? `سطر ${x.line} — ` : "") +
                    (x.code || "") +
                    ": " +
                    x.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
