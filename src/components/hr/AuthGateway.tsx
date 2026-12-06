"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Moon,
  Sparkles,
  Sun,
  Building2,
  KeyRound,
  ShieldCheck,
  FileSpreadsheet,
} from "lucide-react";
import { invokeFunction, sb } from "@/lib/supabase";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { SharedPillTabs } from "@/components/motion/SharedPillTabs";
import { KineticMarquee } from "@/components/motion/KineticMarquee";
import { BrandMark } from "./BrandMark";

interface AuthGatewayProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onAuthenticated: () => Promise<void>;
  onEnterDemo: () => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export function AuthGateway({
  theme,
  onToggleTheme,
  onAuthenticated,
  onEnterDemo,
  onToast,
}: AuthGatewayProps) {
  const [tab, setTab] = useState<"co" | "emp">("co");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cc, setCc] = useState("");
  const [ec, setEc] = useState("");
  const [empPw, setEmpPw] = useState("");

  const handleCompanyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        throw new Error("الإيميل أو كلمة السر غلط، أو الإيميل لسه ما اتأكدش");
      }
      await onAuthenticated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر تسجيل الدخول", true);
    } finally {
      setBusy(false);
    }
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await invokeFunction<{
        session: { access_token: string; refresh_token: string };
      }>("employee-login", {
        company_code: cc,
        employee_code: ec,
        password: empPw,
      });
      await sb.auth.setSession({
        access_token: res.session.access_token,
        refresh_token: res.session.refresh_token,
      });
      await onAuthenticated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر تسجيل الدخول", true);
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async () => {
    if (!email || !password || password.length < 6) {
      onToast("اكتب الإيميل وكلمة السر (6 على الأقل)", true);
      return;
    }
    setBusy(true);
    try {
      const { error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: location.origin + location.pathname },
      });
      if (error) throw error;
      onToast("اتبعتت رسالة تأكيد على إيميلك. أكّده وبعدها سجّل الدخول");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر إنشاء الحساب", true);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!email) {
      onToast("اكتب الإيميل الأول", true);
      return;
    }
    setBusy(true);
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname,
      });
      if (error) throw error;
      onToast("اتبعت رابط تغيير كلمة السر على إيميلك");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر إرسال الرابط", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col justify-between">
      {/* Top Minimal Editorial Bar */}
      <header className="mx-auto flex w-full max-w-[1380px] items-center justify-between px-5 py-5 sm:px-10">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-[10px] bg-[var(--ink)] text-[var(--surface)] shadow-[var(--shadow-xs)]">
            <BrandMark className="h-[18px] w-[18px]" />
          </div>
          <div>
            <span className="block text-sm font-bold tracking-tight">أتيليه HR</span>
            <span className="block text-[11px] text-[var(--mut)]">منصة الموارد البشرية</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <MagneticButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={onEnterDemo}
            className="hidden sm:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>معاينة حية للوحة</span>
          </MagneticButton>
          <button
            type="button"
            onClick={onToggleTheme}
            data-cursor="button"
            aria-label="تبديل المظهر"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--ink-2)] backdrop-blur-md transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Editorial Stage */}
      <main className="mx-auto grid w-full max-w-[1380px] flex-1 items-center gap-10 px-5 py-6 sm:px-10 lg:grid-cols-12 lg:gap-14">
        {/* Right Column: Editorial Story & Visual Architecture */}
        <section className="space-y-7 lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-2)] backdrop-blur-md"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--jade)]" />
            <span>إدارة متكاملة للفرق، الصلاحيات، واستيراد Excel</span>
          </motion.div>

          <SplitTextReveal
            as="h1"
            text="إدارة الموارد البشرية، بصياغة بصرية تليق بفريقك."
            className="text-3xl leading-[1.22] font-bold tracking-tight text-[var(--ink)] sm:text-5xl lg:text-[52px]"
          />

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl text-base leading-relaxed text-[var(--ink-2)] sm:text-[17px]"
          >
            لوحة موحدة لإدارة هيكل الشركة، متابعة حسابات الموظفين، ضبط صلاحيات الـ HR
            وأيام الراحة الأسبوعية، واستيراد مئات السجلات من Excel بدقة تامة.
          </motion.p>

          {/* 3 Compact Editorial Pillars */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="grid gap-3.5 sm:grid-cols-3"
          >
            {[
              {
                icon: ShieldCheck,
                title: "صلاحيات دقيقة",
                desc: "تحكم مرن بأدوار الأدمن والـ HR وطلبات الخدمة الذاتية",
              },
              {
                icon: FileSpreadsheet,
                title: "استيراد ذكي",
                desc: "فحص فوري لملفات Excel وربط تلقائي بالمدراء",
              },
              {
                icon: KeyRound,
                title: "دخول موحد وآمن",
                desc: "توليد كلمات مرور مؤقتة وكود شركة خاص للموظفين",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  data-cursor="card"
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
                >
                  <div className="mb-2.5 grid h-8 w-8 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--ink)]">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--mut)]">{item.desc}</p>
                </div>
              );
            })}
          </motion.div>
        </section>

        {/* Left Column: Tactile Auth Card */}
        <section className="lg:col-span-5">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.58, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[22px] border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-lg)] backdrop-blur-xl sm:p-8"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold tracking-tight">بوابة الدخول</h2>
                <p className="mt-0.5 text-xs text-[var(--mut)]">
                  اختر طريقة الدخول لحساب شركتك
                </p>
              </div>
              <div className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)]">
                <Building2 className="h-[18px] w-[18px]" />
              </div>
            </div>

            <SharedPillTabs
              layoutId="auth-tab-pill"
              value={tab}
              onChange={setTab}
              fullWidth
              className="mb-5"
              items={[
                { key: "co", label: "حساب الشركة" },
                { key: "emp", label: "دخول بالكود (HR)" },
              ]}
            />

            <AnimatePresence mode="wait">
              {tab === "co" ? (
                <motion.form
                  key="co-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={handleCompanyLogin}
                  className="space-y-4"
                >
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                      البريد الإلكتروني
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="hr@company.com"
                      className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                      كلمة السر
                    </label>
                    <div className="relative">
                      <input
                        type={showPw ? "text" : "password"}
                        minLength={6}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 pl-10 text-sm text-[var(--ink)] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label="إظهار أو إخفاء كلمة السر"
                        className="absolute top-1/2 left-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-1">
                    <MagneticButton type="submit" disabled={busy} className="w-full" size="lg">
                      <span>{busy ? "جاري الدخول..." : "دخول للوحة"}</span>
                      <ArrowLeft className="h-4 w-4" />
                    </MagneticButton>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <MagneticButton
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={busy}
                      onClick={handleSignUp}
                    >
                      إنشاء حساب شركة
                    </MagneticButton>
                    <MagneticButton
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={busy}
                      onClick={handleReset}
                    >
                      نسيت كلمة السر
                    </MagneticButton>
                  </div>
                </motion.form>
              ) : (
                <motion.form
                  key="emp-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={handleEmployeeLogin}
                  className="space-y-4"
                >
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                      كود الشركة
                    </label>
                    <input
                      dir="ltr"
                      required
                      autoCapitalize="characters"
                      value={cc}
                      onChange={(e) => setCc(e.target.value)}
                      placeholder="COMP01"
                      className="font-mono-num w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                      الكود الوظيفي
                    </label>
                    <input
                      dir="ltr"
                      required
                      value={ec}
                      onChange={(e) => setEc(e.target.value)}
                      placeholder="HR002"
                      className="font-mono-num w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                      كلمة السر
                    </label>
                    <div className="relative">
                      <input
                        type={showPw ? "text" : "password"}
                        required
                        value={empPw}
                        onChange={(e) => setEmpPw(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 pl-10 text-sm text-[var(--ink)] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label="إظهار أو إخفاء كلمة السر"
                        className="absolute top-1/2 left-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-1">
                    <MagneticButton type="submit" disabled={busy} className="w-full" size="lg">
                      <span>{busy ? "جاري التحقق..." : "دخول بالكود"}</span>
                      <ArrowLeft className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Quick Interactive Demo Switch */}
            <div className="mt-5 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={onEnterDemo}
                data-cursor="button"
                className="flex w-full items-center justify-between rounded-[11px] border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/70 px-3.5 py-2.5 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>تجربة تفاعلية فورية للوحة (بيانات افتراضية)</span>
                </span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Bottom Kinetic Marquee */}
      <footer className="mt-6">
        <KineticMarquee
          items={[
            "إدارة دليل الموظفين بالكامل",
            "صلاحيات الـ HR المخصصة",
            "استيراد جماعي من Excel مع التحقق الفوري",
            "توليد كلمات المرور الآمنة",
            "ربط الهيكل الإداري والمدراء",
            "تحديد أيام الراحة الأسبوعية",
            "تصدير كشوف بيانات الدخول",
          ]}
        />
      </footer>
    </div>
  );
}
