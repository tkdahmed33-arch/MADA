"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Switch from "@radix-ui/react-switch";
import {
  Check,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  CompanyInfo,
  Department,
  Employee,
  EmployeeRole,
  HR_PERMS,
  ROLE_LABELS,
  WEEK_DAYS,
} from "@/lib/types";
import { invokeFunction, sb } from "@/lib/supabase";
import { generatePassword, getAvatarTone, getInitials } from "@/lib/utils";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { SharedPillTabs } from "@/components/motion/SharedPillTabs";
import { TiltCard } from "@/components/motion/TiltCard";
import { AnimatedCheckIcon } from "./BrandMark";

interface EmployeesViewProps {
  me: Employee;
  company: CompanyInfo;
  employees: Employee[];
  departments: Department[];
  isDemo: boolean;
  onRefresh: () => Promise<void>;
  onDemoUpdate: (
    nextEmps: Employee[],
    nextDeps?: Department[]
  ) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

type FilterMode = "all" | "active" | "off" | "mgr";

export function EmployeesView({
  me,
  company,
  employees,
  departments,
  isDemo,
  onRefresh,
  onDemoUpdate,
  onToast,
}: EmployeesViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const searchRef = useRef<HTMLInputElement>(null);

  // Drawer / Modal states
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [pwModalEmp, setPwModalEmp] = useState<Employee | null>(null);
  const [toggleModalEmp, setToggleModalEmp] = useState<Employee | null>(null);
  const [credModal, setCredModal] = useState<{
    title: string;
    subtitle: string;
    lines: string[];
  } | null>(null);
  const [copiedCred, setCopiedCred] = useState(false);

  // Form states
  const [fCode, setFCode] = useState("");
  const [fName, setFName] = useState("");
  const [fDept, setFDept] = useState("");
  const [fMgr, setFMgr] = useState("");
  const [fRole, setFRole] = useState<EmployeeRole>("employee");
  const [fPerms, setFPerms] = useState<Record<string, boolean>>({});
  const [fSelf, setFSelf] = useState(true);
  const [fOffMode, setFOffMode] = useState<"def" | "cus">("def");
  const [fOffDays, setFOffDays] = useState<number[]>([]);
  const [fPw, setFPw] = useState("");
  const [resetPwVal, setResetPwVal] = useState("");
  const [busy, setBusy] = useState(false);

  // Keyboard shortcut "/" focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag || "")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Spatial background scale when any sheet/drawer is open
  useEffect(() => {
    const anyOpen = drawerOpen || Boolean(pwModalEmp || toggleModalEmp || credModal);
    document.body.classList.toggle("drawer-open", anyOpen);
    return () => document.body.classList.remove("drawer-open");
  }, [drawerOpen, pwModalEmp, toggleModalEmp, credModal]);

  const namesById = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.id, e.full_name])),
    [employees]
  );
  const deptsById = useMemo(
    () => Object.fromEntries(departments.map((d) => [d.id, d.name])),
    [departments]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((e) => {
      if (filter === "active" && !e.is_active) return false;
      if (filter === "off" && e.is_active) return false;
      if (filter === "mgr" && e.role === "employee") return false;
      if (!q) return true;
      return e.full_name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q);
    });
  }, [employees, filter, query]);

  const openEmployeeDrawer = (emp?: Employee) => {
    setEditingEmp(emp || null);
    setFCode(emp?.code || "");
    setFName(emp?.full_name || "");
    setFDept(departments.find((d) => d.id === emp?.department_id)?.name || "");
    setFMgr(emp?.manager_id || "");
    setFRole(emp?.role || "employee");
    const defaultPerms: Record<string, boolean> = {};
    HR_PERMS.forEach(([k]) => {
      defaultPerms[k] = emp?.permissions?.[k] ?? !emp;
    });
    setFPerms(defaultPerms);
    setFSelf(emp?.is_self_service !== false);
    setFOffMode(emp?.weekly_off_days ? "cus" : "def");
    setFOffDays(emp?.weekly_off_days || []);
    setFPw(emp ? "" : generatePassword(8));
    setDrawerOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const finalRole: EmployeeRole =
        editingEmp && editingEmp.role === "admin" ? "admin" : fRole;
      const perms =
        finalRole === "hr"
          ? Object.fromEntries(HR_PERMS.map(([k]) => [k, Boolean(fPerms[k])]))
          : {};
      const offDays = fOffMode === "cus" ? fOffDays : null;
      const deptName = fDept.trim();

      if (isDemo) {
        let nextDeps = [...departments];
        let deptId: string | null = null;
        if (deptName) {
          const found = nextDeps.find((d) => d.name === deptName);
          if (found) deptId = found.id;
          else {
            const newDep = { id: `dep-${Date.now()}`, name: deptName };
            nextDeps.push(newDep);
            deptId = newDep.id;
          }
        }
        if (editingEmp) {
          const nextEmps = employees.map((item) =>
            item.id === editingEmp.id
              ? {
                  ...item,
                  full_name: fName.trim(),
                  department_id: deptId,
                  manager_id: fMgr || null,
                  is_self_service: fSelf,
                  role: finalRole,
                  permissions: perms,
                  weekly_off_days: offDays,
                }
              : item
          );
          onDemoUpdate(nextEmps, nextDeps);
          setDrawerOpen(false);
          onToast("تم حفظ التعديلات (وضع المعاينة)");
        } else {
          const code = fCode.trim();
          const newEmp: Employee = {
            id: `emp-${Date.now()}`,
            company_id: "demo-co",
            department_id: deptId,
            code,
            full_name: fName.trim(),
            role: finalRole,
            manager_id: fMgr || null,
            is_self_service: fSelf,
            is_active: true,
            permissions: perms,
            weekly_off_days: offDays,
          };
          onDemoUpdate([...employees, newEmp], nextDeps);
          setDrawerOpen(false);
          setCredModal({
            title: "تم إنشاء الموظف",
            subtitle: "سلّم الموظف بيانات الدخول دي (هيغيّر كلمة السر في أول دخول):",
            lines: [company.company_code || "ATLR24", code, fPw],
          });
        }
        return;
      }

      // Real Supabase Persistence
      let deptId: string | null = null;
      if (deptName) {
        const existing = departments.find((x) => x.name === deptName);
        if (existing) deptId = existing.id;
        else {
          const { data, error } = await sb
            .from("departments")
            .insert({ company_id: me.company_id, name: deptName })
            .select("id,name")
            .single();
          if (error) throw error;
          deptId = data.id;
        }
      }

      if (editingEmp) {
        const { error } = await sb
          .from("employees")
          .update({
            full_name: fName.trim(),
            department_id: deptId,
            manager_id: fMgr || null,
            is_self_service: fSelf,
            role: finalRole,
            permissions: perms,
            weekly_off_days: offDays,
          })
          .eq("id", editingEmp.id);
        if (error) throw error;
        setDrawerOpen(false);
        onToast("تم الحفظ");
        await onRefresh();
      } else {
        const code = fCode.trim();
        const r = await invokeFunction<{ employee_id: string }>("create-employee", {
          employee_code: code,
          full_name: fName.trim(),
          password: fPw,
          department_id: deptId,
          manager_id: fMgr || null,
          is_self_service: fSelf,
          role: finalRole,
          permissions: perms,
        });
        if (offDays) {
          const { error } = await sb
            .from("employees")
            .update({ weekly_off_days: offDays })
            .eq("id", r.employee_id);
          if (error) throw error;
        }
        setDrawerOpen(false);
        setCredModal({
          title: "تم إنشاء الموظف",
          subtitle: "سلّم الموظف بيانات الدخول دي (هيغيّر كلمة السر في أول دخول):",
          lines: [company.company_code || "", code, fPw],
        });
        await onRefresh();
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر الحفظ", true);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwModalEmp) return;
    setBusy(true);
    try {
      if (!isDemo) {
        await invokeFunction("create-employee", {
          action: "reset_password",
          employee_code: pwModalEmp.code,
          password: resetPwVal,
        });
      }
      const savedPw = resetPwVal;
      setPwModalEmp(null);
      setCredModal({
        title: "تم تحديث كلمة السر",
        subtitle: `سلّم ${pwModalEmp.full_name} كلمة السر الجديدة:`,
        lines: [savedPw],
      });
      onToast("تم تحديث كلمة السر");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر التحديث", true);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleModalEmp) return;
    setBusy(true);
    try {
      const nextActive = !toggleModalEmp.is_active;
      if (isDemo) {
        onDemoUpdate(
          employees.map((x) =>
            x.id === toggleModalEmp.id ? { ...x, is_active: nextActive } : x
          )
        );
      } else {
        const { error } = await sb
          .from("employees")
          .update({ is_active: nextActive })
          .eq("id", toggleModalEmp.id);
        if (error) throw error;
        await onRefresh();
      }
      onToast(nextActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب");
      setToggleModalEmp(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "تعذر التحديث", true);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCreds = async () => {
    if (!credModal) return;
    try {
      await navigator.clipboard.writeText(credModal.lines.join("\n"));
      setCopiedCred(true);
      onToast("تم نسخ البيانات");
      setTimeout(() => setCopiedCred(false), 1800);
    } catch {
      onToast("تعذر النسخ التلقائي", true);
    }
  };

  const activeCount = useMemo(
    () => employees.filter((e) => e.is_active).length,
    [employees]
  );
  const selfCount = useMemo(
    () => employees.filter((e) => e.is_self_service).length,
    [employees]
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-[26px]">الموظفون</h1>
            <span className="font-mono-num rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-2)]">
              <AnimatedNumber value={employees.length} />
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--mut)]">
            إدارة دليل الفريق، الأدوار، الصلاحيات، وأيام الراحة الأسبوعية
          </p>
        </div>

        <MagneticButton
          onClick={() => openEmployeeDrawer()}
          size="md"
          className="w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة موظف</span>
        </MagneticButton>
      </div>

      {/* Unified Editorial Metrics Strip with subtle TiltCards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            label: "إجمالي الموظفين",
            value: employees.length,
            dot: "bg-[var(--accent)]",
            sub: "مسجلين في الشركة",
          },
          {
            label: "الحسابات النشطة",
            value: activeCount,
            dot: "bg-[var(--jade)]",
            sub: "حسابات فعّالة الآن",
          },
          {
            label: "الأقسام",
            value: departments.length,
            dot: "bg-[var(--ink-2)]",
            sub: "إدارات نشطة",
          },
          {
            label: "الخدمة الذاتية",
            value: selfCount,
            dot: "bg-[var(--accent)]",
            sub: "يرفعون طلباتهم بأنفسهم",
          },
        ].map((stat) => (
          <TiltCard key={stat.label} maxTilt={3.5} className="group p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--mut)]">
              <span>{stat.label}</span>
              <span className={`h-2 w-2 rounded-full ${stat.dot}`} />
            </div>
            <div className="mt-2.5 text-3xl font-bold tracking-tight text-[var(--ink)]">
              <AnimatedNumber value={stat.value} />
            </div>
            <div className="mt-1 text-[11.5px] text-[var(--mut)]">{stat.sub}</div>
          </TiltCard>
        ))}
      </div>

      {/* Search + Segmented Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--mut)]" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالاسم أو الكود الوظيفي..."
            className="w-full rounded-[11px] border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-10 pl-9 text-sm text-[var(--ink)] shadow-[var(--shadow-xs)] outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
          />
          <span className="font-mono-num pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 rounded border border-[var(--border)] bg-[var(--surface-muted)]/60 px-1.5 py-0.5 text-[10px] text-[var(--mut)]">
            /
          </span>
        </div>

        <SharedPillTabs
          layoutId="emp-filter-pill"
          value={filter}
          onChange={setFilter}
          items={[
            { key: "all", label: "الكل" },
            { key: "active", label: "نشط" },
            { key: "off", label: "موقوف" },
            { key: "mgr", label: "HR / أدمن" },
          ]}
        />
      </div>

      {/* Mobile Native Card List (md:hidden) */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center text-sm text-[var(--mut)]">
            مفيش موظفين مطابقين. اضغط «إضافة موظف» أو استورد ملف Excel.
          </div>
        ) : (
          filtered.map((emp) => {
            const [bg, fg] = getAvatarTone(emp.full_name);
            return (
              <div
                key={emp.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-xs)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{ backgroundColor: bg, color: fg }}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold"
                    >
                      {getInitials(emp.full_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--ink)]">
                        {emp.full_name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--mut)]">
                        <span dir="ltr" className="font-mono-num">
                          {emp.code}
                        </span>
                        <span>•</span>
                        <span className="truncate">
                          {deptsById[emp.department_id || ""] || "بدون قسم"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      emp.is_active
                        ? "bg-[var(--jade-soft)] text-[var(--jade)]"
                        : "bg-[var(--crimson-soft)] text-[var(--crimson)]"
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {emp.is_active ? "نشط" : "موقوف"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                  <div className="flex items-center gap-2 text-[var(--ink-2)]">
                    <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)]/50 px-2 py-0.5 font-medium">
                      {ROLE_LABELS[emp.role]}
                    </span>
                    <span className="text-[var(--mut)]">
                      المدير: {namesById[emp.manager_id || ""] || "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEmployeeDrawer(emp)}
                      className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)] cursor-pointer"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetPwVal(generatePassword(8));
                        setPwModalEmp(emp);
                      }}
                      className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)] cursor-pointer"
                    >
                      كلمة سر
                    </button>
                    {emp.id !== me.id && (
                      <button
                        type="button"
                        onClick={() => setToggleModalEmp(emp)}
                        className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-2)] cursor-pointer"
                      >
                        {emp.is_active ? "إيقاف" : "تفعيل"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Data Table (hidden md:block) */}
      <div className="hidden overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-xs)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right whitespace-nowrap">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)]/45 text-[12px] font-semibold text-[var(--mut)]">
                <th className="px-2.5 py-3.5 2xl:px-4">الكود</th>
                <th className="px-2.5 py-3.5 2xl:px-4">الاسم</th>
                <th className="px-2.5 py-3.5 2xl:px-4">القسم</th>
                <th className="px-2.5 py-3.5 2xl:px-4">المدير</th>
                <th className="px-2.5 py-3.5 2xl:px-4">الدور</th>
                <th className="px-2.5 py-3.5 2xl:px-4">الطلبات</th>
                <th className="px-2.5 py-3.5 2xl:px-4">الحالة</th>
                <th className="px-2.5 py-3.5 text-left 2xl:px-4">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center text-sm text-[var(--mut)]">
                    <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-full bg-[var(--surface-muted)] text-[var(--ink-2)]">
                      <Users className="h-[18px] w-[18px]" />
                    </div>
                    مفيش موظفين مطابقين. اضغط «إضافة موظف» أو استورد ملف Excel.
                  </td>
                </tr>
              ) : (
                filtered.map((emp, index) => {
                  const [bg, fg] = getAvatarTone(emp.full_name);
                  return (
                    <motion.tr
                      key={emp.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(index * 0.025, 0.25),
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="group transition-colors hover:bg-[var(--surface-muted)]/35"
                    >
                      <td className="px-2.5 py-3.5 2xl:px-4">
                        <span
                          dir="ltr"
                          className="font-mono-num inline-block rounded-md border border-[var(--border)] bg-[var(--surface-muted)]/50 px-2 py-0.5 text-xs font-medium text-[var(--ink-2)]"
                        >
                          {emp.code}
                        </span>
                      </td>
                      <td className="px-2.5 py-3.5 2xl:px-4">
                        <div className="flex items-center gap-2">
                          <span
                            style={{ backgroundColor: bg, color: fg }}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold xl:h-8 xl:w-8 xl:text-xs"
                          >
                            {getInitials(emp.full_name)}
                          </span>
                          <span className="font-medium text-[var(--ink)]">{emp.full_name}</span>
                        </div>
                      </td>
                      <td className="px-2.5 py-3.5 text-[var(--ink-2)] 2xl:px-4">
                        {deptsById[emp.department_id || ""] || "—"}
                      </td>
                      <td className="px-2.5 py-3.5 text-[var(--ink-2)] 2xl:px-4">
                        {namesById[emp.manager_id || ""] || "—"}
                      </td>
                      <td className="px-2.5 py-3.5 2xl:px-4">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                            emp.role === "admin"
                              ? "border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]"
                              : emp.role === "hr"
                                ? "border-[var(--amber)]/30 bg-[var(--amber-soft)] text-[var(--amber)]"
                                : "border-[var(--border)] bg-[var(--surface-muted)]/50 text-[var(--ink-2)]"
                          }`}
                        >
                          {ROLE_LABELS[emp.role]}
                        </span>
                      </td>
                      <td className="px-2.5 py-3.5 text-xs text-[var(--mut)] 2xl:px-4">
                        {emp.is_self_service ? "بنفسه" : "مديره"}
                      </td>
                      <td className="px-2.5 py-3.5 2xl:px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            emp.is_active
                              ? "bg-[var(--jade-soft)] text-[var(--jade)]"
                              : "bg-[var(--crimson-soft)] text-[var(--crimson)]"
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {emp.is_active ? "نشط" : "موقوف"}
                        </span>
                      </td>
                      <td className="px-2.5 py-3.5 2xl:px-4">
                        <div className="flex items-center justify-end gap-1 2xl:gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEmployeeDrawer(emp)}
                            data-cursor="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer 2xl:px-2.5"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetPwVal(generatePassword(8));
                              setPwModalEmp(emp);
                            }}
                            data-cursor="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer 2xl:px-2.5"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>كلمة سر</span>
                          </button>
                          {emp.id !== me.id && (
                            <button
                              type="button"
                              onClick={() => setToggleModalEmp(emp)}
                              data-cursor="button"
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors cursor-pointer 2xl:px-2.5 ${
                                emp.is_active
                                  ? "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--crimson)]/40 hover:text-[var(--crimson)]"
                                  : "border-[var(--jade)]/30 bg-[var(--jade-soft)] text-[var(--jade)]"
                              }`}
                            >
                              <Power className="h-3 w-3" />
                              <span>{emp.is_active ? "إيقاف" : "تفعيل"}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Slide-Over RTL Drawer */}
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <AnimatePresence>
          {drawerOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[4px]"
                />
              </Dialog.Overlay>
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, x: -48 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -48 }}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-y-0 left-0 z-50 flex w-full max-w-[540px] flex-col border-r border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-lg)] sm:inset-y-3 sm:left-3 sm:rounded-2xl"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
                    <div>
                      <Dialog.Title className="text-lg font-bold">
                        {editingEmp ? "تعديل بيانات الموظف" : "إضافة موظف جديد"}
                      </Dialog.Title>
                      <Dialog.Description className="text-xs text-[var(--mut)]">
                        {editingEmp
                          ? `تحديث ملف ${editingEmp.full_name}`
                          : "أدخل البيانات الأساسية وصلاحيات الدخول"}
                      </Dialog.Description>
                    </div>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="إغلاق"
                        className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] text-[var(--mut)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <form
                    onSubmit={handleSaveEmployee}
                    className="flex flex-1 flex-col justify-between overflow-y-auto px-6 py-5"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                          الكود الوظيفي (إنجليزي وأرقام)
                        </label>
                        <input
                          dir="ltr"
                          required={!editingEmp}
                          disabled={Boolean(editingEmp)}
                          pattern="[A-Za-z0-9]{1,20}"
                          value={fCode}
                          onChange={(e) => setFCode(e.target.value)}
                          placeholder="EMP01"
                          className="font-mono-num w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] disabled:opacity-60"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                          الاسم الكامل
                        </label>
                        <input
                          required
                          value={fName}
                          onChange={(e) => setFName(e.target.value)}
                          placeholder="الاسم الثلاثي"
                          className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                          القسم
                        </label>
                        <input
                          list="dept-options"
                          value={fDept}
                          onChange={(e) => setFDept(e.target.value)}
                          placeholder="اختر أو اكتب قسماً"
                          className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                        />
                        <datalist id="dept-options">
                          {departments.map((d) => (
                            <option key={d.id} value={d.name} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                          المدير المباشر
                        </label>
                        <select
                          value={fMgr}
                          onChange={(e) => setFMgr(e.target.value)}
                          className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                        >
                          <option value="">— بدون —</option>
                          {employees
                            .filter((x) => x.is_active && x.id !== editingEmp?.id)
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.code} — {x.full_name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                          الدور
                        </label>
                        <select
                          value={fRole}
                          disabled={editingEmp?.role === "admin"}
                          onChange={(e) => setFRole(e.target.value as EmployeeRole)}
                          className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] disabled:opacity-60"
                        >
                          <option value="employee">موظف</option>
                          {me.role === "admin" && <option value="hr">HR</option>}
                          {editingEmp?.role === "admin" && <option value="admin">أدمن</option>}
                        </select>
                      </div>

                      {!editingEmp && (
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                            كلمة السر الابتدائية
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              dir="ltr"
                              required
                              minLength={4}
                              value={fPw}
                              onChange={(e) => setFPw(e.target.value)}
                              className="font-mono-num w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                            />
                            <button
                              type="button"
                              onClick={() => setFPw(generatePassword(8))}
                              title="توليد عشوائي"
                              className="grid shrink-0 place-items-center rounded-[10px] border border-[var(--border)] px-2.5 text-[var(--ink-2)] hover:border-[var(--border-strong)] cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {fRole === "hr" && (
                        <div className="sm:col-span-2">
                          <label className="mb-2 block text-xs font-medium text-[var(--ink-2)]">
                            صلاحيات الـ HR
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {HR_PERMS.map(([k, label]) => {
                              const checked = Boolean(fPerms[k]);
                              return (
                                <button
                                  key={k}
                                  type="button"
                                  onClick={() =>
                                    setFPerms((prev) => ({ ...prev, [k]: !checked }))
                                  }
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                    checked
                                      ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                                      : "border-[var(--border)] bg-[var(--surface-muted)]/40 text-[var(--ink-2)]"
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/35 px-3.5 py-3 sm:col-span-2">
                        <div>
                          <div className="text-xs font-semibold text-[var(--ink)]">
                            يعمل طلباته بنفسه
                          </div>
                          <div className="text-[11px] text-[var(--mut)]">
                            عند الإيقاف، مديره المباشر هو من يرفع الطلبات نيابة عنه
                          </div>
                        </div>
                        <Switch.Root
                          checked={fSelf}
                          onCheckedChange={setFSelf}
                          className="relative h-6 w-11 shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] transition-colors data-[state=checked]:bg-[var(--accent)] cursor-pointer"
                        >
                          <Switch.Thumb className="block h-5 w-5 translate-x-[-2px] rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[-22px]" />
                        </Switch.Root>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-xs font-medium text-[var(--ink-2)]">
                          أيام الراحة الأسبوعية
                        </label>
                        <div className="mb-2.5 flex gap-2">
                          {[
                            { k: "def", label: "افتراضي الشركة" },
                            { k: "cus", label: "أيام مخصصة" },
                          ].map((opt) => (
                            <button
                              key={opt.k}
                              type="button"
                              onClick={() => setFOffMode(opt.k as "def" | "cus")}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                                fOffMode === opt.k
                                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                                  : "border-[var(--border)] text-[var(--ink-2)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEK_DAYS.map(([num, name]) => {
                            const active = fOffDays.includes(num);
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => {
                                  setFOffMode("cus");
                                  setFOffDays((prev) =>
                                    prev.includes(num)
                                      ? prev.filter((x) => x !== num)
                                      : [...prev, num]
                                  );
                                }}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                  fOffMode === "cus" && active
                                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)]"
                                }`}
                              >
                                {name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex gap-2.5 border-t border-[var(--border)] pt-4">
                      <MagneticButton type="submit" disabled={busy} className="flex-1">
                        {busy ? "جاري الحفظ..." : "حفظ البيانات"}
                      </MagneticButton>
                      <MagneticButton
                        type="button"
                        variant="secondary"
                        onClick={() => setDrawerOpen(false)}
                      >
                        إلغاء
                      </MagneticButton>
                    </div>
                  </form>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {/* Reset Password Dialog */}
      <Dialog.Root
        open={Boolean(pwModalEmp)}
        onOpenChange={(open) => !open && setPwModalEmp(null)}
      >
        <AnimatePresence>
          {pwModalEmp && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[4px]"
                />
              </Dialog.Overlay>
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 12 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-28px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]"
                >
                  <Dialog.Title className="text-lg font-bold">
                    إعادة تعيين كلمة السر
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--mut)]">
                    كلمة سر جديدة للموظف {pwModalEmp.full_name} (سيُطلب تغييرها في أول دخول)
                  </Dialog.Description>
                  <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
                    <div className="flex gap-2">
                      <input
                        dir="ltr"
                        required
                        minLength={4}
                        value={resetPwVal}
                        onChange={(e) => setResetPwVal(e.target.value)}
                        className="font-mono-num w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => setResetPwVal(generatePassword(8))}
                        className="rounded-[10px] border border-[var(--border)] px-3 text-xs font-medium text-[var(--ink-2)] hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        توليد
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <MagneticButton type="submit" disabled={busy} className="flex-1">
                        {busy ? "جاري التحديث..." : "حفظ كلمة السر"}
                      </MagneticButton>
                      <MagneticButton
                        type="button"
                        variant="secondary"
                        onClick={() => setPwModalEmp(null)}
                      >
                        إلغاء
                      </MagneticButton>
                    </div>
                  </form>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {/* Toggle Status Confirmation Dialog */}
      <Dialog.Root
        open={Boolean(toggleModalEmp)}
        onOpenChange={(open) => !open && setToggleModalEmp(null)}
      >
        <AnimatePresence>
          {toggleModalEmp && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[4px]"
                />
              </Dialog.Overlay>
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 12 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-28px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]"
                >
                  <Dialog.Title className="text-lg font-bold">
                    {toggleModalEmp.is_active ? "إيقاف حساب موظف" : "تفعيل حساب موظف"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1.5 text-sm text-[var(--ink-2)]">
                    هل تريد {toggleModalEmp.is_active ? "إيقاف" : "تفعيل"} حساب{" "}
                    <b>{toggleModalEmp.full_name}</b> ({toggleModalEmp.code})؟
                  </Dialog.Description>
                  <div className="mt-5 flex gap-2">
                    <MagneticButton
                      type="button"
                      variant={toggleModalEmp.is_active ? "danger" : "primary"}
                      disabled={busy}
                      onClick={handleConfirmToggle}
                      className="flex-1"
                    >
                      {toggleModalEmp.is_active ? "تأكيد الإيقاف" : "تأكيد التفعيل"}
                    </MagneticButton>
                    <MagneticButton
                      type="button"
                      variant="secondary"
                      onClick={() => setToggleModalEmp(null)}
                    >
                      إلغاء
                    </MagneticButton>
                  </div>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {/* Created / Reset Credentials Modal */}
      <Dialog.Root
        open={Boolean(credModal)}
        onOpenChange={(open) => !open && setCredModal(null)}
      >
        <AnimatePresence>
          {credModal && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[4px]"
                />
              </Dialog.Overlay>
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 12 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-28px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]"
                >
                  <Dialog.Title className="text-lg font-bold">{credModal.title}</Dialog.Title>
                  <Dialog.Description className="mt-1 text-xs text-[var(--mut)]">
                    {credModal.subtitle}
                  </Dialog.Description>
                  <div
                    dir="ltr"
                    className="font-mono-num my-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/55 p-4 text-left text-base leading-relaxed font-semibold text-[var(--ink)]"
                  >
                    {credModal.lines.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <MagneticButton onClick={handleCopyCreds} className="flex-1">
                      {copiedCred ? (
                        <>
                          <AnimatedCheckIcon />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ البيانات</span>
                        </>
                      )}
                    </MagneticButton>
                    <MagneticButton variant="secondary" onClick={() => setCredModal(null)}>
                      <Check className="h-3.5 w-3.5" />
                      <span>تمام</span>
                    </MagneticButton>
                  </div>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </div>
  );
}
