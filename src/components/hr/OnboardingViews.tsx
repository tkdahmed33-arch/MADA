"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, LogOut, ShieldAlert } from "lucide-react";
import { invokeFunction, sb } from "@/lib/supabase";
import { MagneticButton } from "@/components/motion/MagneticButton";

export function MessageCard({
  message,
  onLogout,
}: {
  message: string;
  onLogout: () => Promise<void>;
}) {
  return (
    <div className="relative z-10 grid min-h-screen place-items-center p-5">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-[22px] border border-[var(--border)] bg-[var(--surface-elevated)] p-7 shadow-[var(--shadow-lg)] backdrop-blur-xl"
      >
        <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-[var(--amber-soft)] text-[var(--amber)]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-bold">تنبيه الصلاحية</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-2)]">{message}</p>
        <div className="mt-6">
          <MagneticButton variant="secondary" onClick={onLogout}>
            <LogOut className="h-4 w-4" />
            <span>خروج</span>
          </MagneticButton>
        </div>
      </motion.div>
    </div>
  );
}

export function PasswordChangeCard({
  mode,
  onSuccess,
  onToast,
}: {
  mode: "owner" | "emp";
  onSuccess: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const [p, setP] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "owner") {
        const { error } = await sb.auth.updateUser({ password: p });
        if (error) throw error;
      } else {
        await invokeFunction("change-password", { new_password: p });
      }
      await sb.auth.signOut();
      onToast("تم تغيير كلمة السر. سجّل الدخول بيها");
      onSuccess();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر الحفظ", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 grid min-h-screen place-items-center p-5">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-[22px] border border-[var(--border)] bg-[var(--surface-elevated)] p-7 shadow-[var(--shadow-lg)] backdrop-blur-xl"
      >
        <h1 className="text-xl font-bold">
          {mode === "owner" ? "كلمة سر جديدة" : "غيّر كلمة السر"}
        </h1>
        {mode !== "owner" && (
          <p className="mt-1.5 text-sm text-[var(--mut)]">
            لازم تغيّر كلمة السر في أول دخول لحسابك.
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
              كلمة السر الجديدة (8 أحرف على الأقل)
            </label>
            <input
              type="password"
              minLength={8}
              required
              value={p}
              onChange={(e) => setP(e.target.value)}
              className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
            />
          </div>
          <MagneticButton type="submit" disabled={busy} className="w-full">
            <span>{busy ? "جاري الحفظ..." : "حفظ كلمة السر"}</span>
          </MagneticButton>
        </form>
      </motion.div>
    </div>
  );
}

export function RegisterCompanyCard({
  onEnterDashboard,
  onLogout,
  onToast,
}: {
  onEnterDashboard: () => Promise<void>;
  onLogout: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}) {
  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await sb.rpc("register_company", {
        p_company: companyName,
        p_owner_name: ownerName,
      });
      if (error) throw error;
      setCreatedCode(data.company_code);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر إنشاء الشركة", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 grid min-h-screen place-items-center p-5">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-[22px] border border-[var(--border)] bg-[var(--surface-elevated)] p-7 shadow-[var(--shadow-lg)] backdrop-blur-xl"
      >
        {createdCode ? (
          <div>
            <h1 className="text-xl font-bold">تم إنشاء الشركة</h1>
            <p className="mt-1.5 text-sm text-[var(--mut)]">
              كود الشركة (الموظفون هيدخلوا بيه في التطبيق):
            </p>
            <div className="font-mono-num my-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-xl font-bold tracking-[0.2em]">
              {createdCode}
            </div>
            <MagneticButton onClick={onEnterDashboard} className="w-full">
              <span>ادخل للوحة</span>
              <ArrowLeft className="h-4 w-4" />
            </MagneticButton>
          </div>
        ) : (
          <div>
            <h1 className="text-xl font-bold">إنشاء ملف الشركة</h1>
            <p className="mt-1.5 text-sm text-[var(--mut)]">
              آخر خطوة. هيتولّد كود للشركة يدخل بيه الموظفون.
            </p>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                  اسم الشركة
                </label>
                <input
                  minLength={2}
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                  اسمك
                </label>
                <input
                  minLength={2}
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex gap-2.5 pt-1">
                <MagneticButton type="submit" disabled={busy} className="flex-1">
                  {busy ? "جاري الإنشاء..." : "إنشاء الشركة"}
                </MagneticButton>
                <MagneticButton type="button" variant="secondary" onClick={onLogout}>
                  خروج
                </MagneticButton>
              </div>
            </form>
          </div>
        )}
      </motion.div>
    </div>
  );
}
