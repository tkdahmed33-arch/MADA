"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Copy,
  FileSpreadsheet,
  LogOut,
  Moon,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import {
  CompanyInfo,
  Department,
  Employee,
  ROLE_LABELS,
  SubscriptionInfo,
} from "@/lib/types";
import { getAvatarTone, getInitials } from "@/lib/utils";
import { AnimatedCheckIcon, BrandMark } from "./BrandMark";
import { EmployeesView } from "./EmployeesView";
import { ExcelImportView } from "./ExcelImportView";

interface DashboardShellProps {
  me: Employee;
  company: CompanyInfo;
  subscription: SubscriptionInfo | null;
  employees: Employee[];
  departments: Department[];
  isDemo: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onDemoUpdate: (nextEmps: Employee[], nextDeps?: Department[]) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

type NavKey = "emps" | "imp";

export function DashboardShell({
  me,
  company,
  subscription,
  employees,
  departments,
  isDemo,
  theme,
  onToggleTheme,
  onLogout,
  onRefresh,
  onDemoUpdate,
  onToast,
}: DashboardShellProps) {
  const [view, setView] = useState<NavKey>("emps");
  const [copiedCode, setCopiedCode] = useState(false);

  const [bg, fg] = getAvatarTone(me.full_name);

  const handleCopyCompanyCode = async () => {
    try {
      await navigator.clipboard.writeText(company.company_code || "");
      setCopiedCode(true);
      onToast("تم نسخ كود الشركة");
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onToast("تعذر النسخ التلقائي", true);
    }
  };

  const navItems: { key: NavKey; label: string; icon: React.ReactNode }[] = [
    { key: "emps", label: "الموظفون", icon: <Users className="h-4 w-4" /> },
    {
      key: "imp",
      label: "استيراد من Excel",
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
  ];

  return (
    <div id="app-shell" className="relative z-10 grid min-h-screen grid-cols-1 lg:grid-cols-[268px_1fr]">
      {/* Architectural Sidebar */}
      <aside className="flex flex-col justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)]/92 px-4 py-5 backdrop-blur-xl lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-l lg:px-4 lg:py-6">
        <div className="space-y-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--ink)] text-[var(--surface)]">
                <BrandMark className="h-[18px] w-[18px]" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[var(--ink)]">
                  {company.name || "الشركة"}
                </div>
                <div className="text-[11px] text-[var(--mut)]">لوحة الموارد البشرية</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              data-cursor="button"
              aria-label="تبديل المظهر"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          {/* Company Code Pill */}
          <button
            type="button"
            onClick={handleCopyCompanyCode}
            data-cursor="button"
            title="اضغط لنسخ كود الشركة"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/45 px-3.5 py-2.5 text-right transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)]/75 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--mut)]">
              <span>كود الشركة للموظفين</span>
              <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-2)]">
                {copiedCode ? (
                  <>
                    <AnimatedCheckIcon className="h-3 w-3 text-[var(--jade)]" />
                    <span className="text-[var(--jade)]">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>نسخ</span>
                  </>
                )}
              </span>
            </div>
            <div
              dir="ltr"
              className="font-mono-num mt-1 text-right text-lg font-bold tracking-[0.22em] text-[var(--ink)]"
            >
              {company.company_code || "—"}
            </div>
          </button>

          {/* Navigation with Spring Shared Indicator */}
          <nav className="flex flex-row gap-1.5 lg:flex-col">
            {navItems.map((item) => {
              const active = view === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setView(item.key)}
                  data-cursor="button"
                  className={`relative z-10 flex flex-1 items-center justify-center gap-2.5 rounded-[11px] px-3.5 py-2.5 text-sm transition-colors cursor-pointer lg:flex-none lg:justify-start ${
                    active
                      ? "font-semibold text-[var(--ink)]"
                      : "font-medium text-[var(--mut)] hover:text-[var(--ink)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-nav-pill"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-[11px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-xs)]"
                    />
                  )}
                  <span className={active ? "text-[var(--accent)]" : ""}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Card */}
        <div className="flex items-center justify-between gap-2.5 border-t border-[var(--border)] pt-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              style={{ backgroundColor: bg, color: fg }}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold"
            >
              {getInitials(me.full_name)}
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[var(--ink)]">
                {me.full_name}
              </div>
              <div className="text-[11px] text-[var(--mut)]">{ROLE_LABELS[me.role]}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            data-cursor="button"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--crimson)]/40 hover:bg-[var(--crimson-soft)] hover:text-[var(--crimson)] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="mx-auto w-full min-w-0 max-w-[1320px] px-4 py-6 sm:px-6 lg:px-7 2xl:px-10 sm:py-8">
        {isDemo && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--accent)]">
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5" />
              <span>وضع المعاينة التفاعلية — التعديلات تُحفظ محلياً في الجلسة فقط.</span>
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="underline underline-offset-4 hover:opacity-80 cursor-pointer"
            >
              العودة لتسجيل الدخول الحقيقي
            </button>
          </div>
        )}

        {subscription && !subscription.is_active && (
          <div className="mb-5 rounded-xl border border-[var(--crimson)]/30 bg-[var(--crimson-soft)] px-4 py-3 text-sm text-[var(--crimson)]">
            الاشتراك منتهي. بياناتك محفوظة لكن التعديل متوقف لحد التجديد.
          </div>
        )}

        {subscription && subscription.is_active && subscription.days_left <= 7 && (
          <div className="mb-5 rounded-xl border border-[var(--amber)]/30 bg-[var(--amber-soft)] px-4 py-3 text-sm text-[var(--amber)]">
            متبقي {subscription.days_left} يوم على نهاية الاشتراك.
          </div>
        )}

        <motion.div
          key={view}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          {view === "emps" ? (
            <EmployeesView
              me={me}
              company={company}
              employees={employees}
              departments={departments}
              isDemo={isDemo}
              onRefresh={onRefresh}
              onDemoUpdate={onDemoUpdate}
              onToast={onToast}
            />
          ) : (
            <ExcelImportView
              company={company}
              isDemo={isDemo}
              onRefresh={onRefresh}
              onToast={onToast}
            />
          )}
        </motion.div>
      </main>
    </div>
  );
}
