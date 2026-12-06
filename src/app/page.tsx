"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle } from "lucide-react";
import { sb } from "@/lib/supabase";
import {
  CompanyInfo,
  Department,
  EMPLOYEE_COLS,
  Employee,
  SubscriptionInfo,
} from "@/lib/types";
import {
  DEMO_COMPANY,
  DEMO_DEPARTMENTS,
  DEMO_EMPLOYEES,
  DEMO_SUBSCRIPTION,
} from "@/lib/demo-data";
import { WebGLSilkCanvas } from "@/components/motion/WebGLSilkCanvas";
import { CustomCursor } from "@/components/motion/CustomCursor";
import { LenisProvider } from "@/components/motion/LenisProvider";
import { AuthGateway } from "@/components/hr/AuthGateway";
import { DashboardShell } from "@/components/hr/DashboardShell";
import {
  MessageCard,
  PasswordChangeCard,
  RegisterCompanyCard,
} from "@/components/hr/OnboardingViews";
import { AnimatedCheckIcon } from "@/components/hr/BrandMark";

type ScreenState =
  | { kind: "loading" }
  | { kind: "auth" }
  | { kind: "msg"; text: string }
  | { kind: "pw"; mode: "owner" | "emp" }
  | { kind: "reg" }
  | { kind: "app"; isDemo: boolean };

export default function HomePage() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [screen, setScreen] = useState<ScreenState>({ kind: "loading" });

  const [me, setMe] = useState<Employee | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [company, setCompany] = useState<CompanyInfo>({});
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);

  const [toastState, setToastState] = useState<{
    msg: string;
    bad: boolean;
    id: number;
  } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const cur = document.documentElement.getAttribute("data-theme");
    if (cur === "dark" || cur === "light") setTheme(cur);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("hr_atelier_theme", next);
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string, bad = false) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastState({ msg, bad, id: Date.now() });
    toastTimer.current = setTimeout(() => setToastState(null), 3600);
  }, []);

  const loadData = useCallback(async () => {
    const [e, d, c, co, sub] = await Promise.all([
      sb.from("employees").select(EMPLOYEE_COLS).order("code"),
      sb.from("departments").select("id,name").order("name"),
      sb.rpc("employee_contacts"),
      sb.from("companies").select("name,company_code").single(),
      sb.rpc("my_subscription"),
    ]);
    void c;
    setEmployees((e.data as Employee[]) || []);
    setDepartments((d.data as Department[]) || []);
    setCompany((co.data as CompanyInfo) || {});
    setSubscription(((sub.data as SubscriptionInfo[]) || [])[0] || null);
  }, []);

  const loadMe = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await sb.auth.getUser();
      if (!user) {
        setScreen({ kind: "auth" });
        return;
      }
      const { data: profile } = await sb
        .from("employees")
        .select(EMPLOYEE_COLS)
        .eq("id", user.id)
        .maybeSingle();

      if (!profile) {
        setScreen({ kind: "reg" });
        return;
      }
      const emp = profile as Employee;
      setMe(emp);
      if (emp.must_change_password) {
        setScreen({ kind: "pw", mode: "emp" });
        return;
      }
      if (!(emp.role === "admin" || emp.permissions?.manage_employees)) {
        setScreen({
          kind: "msg",
          text: "اللوحة دي لمسؤولي الموارد البشرية. استخدم تطبيق الموبايل.",
        });
        return;
      }
      await loadData();
      setScreen({ kind: "app", isDemo: false });
    } catch {
      setScreen({ kind: "auth" });
    }
  }, [loadData]);

  useEffect(() => {
    const {
      data: { subscription: authSub },
    } = sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setScreen({ kind: "pw", mode: "owner" });
      }
    });

    (async () => {
      const {
        data: { session },
      } = await sb.auth.getSession();
      if (!session) {
        setScreen({ kind: "auth" });
        return;
      }
      if (location.hash.includes("type=recovery")) return;
      await loadMe();
    })();

    return () => {
      authSub.unsubscribe();
    };
  }, [loadMe]);

  const enterDemo = useCallback(() => {
    setMe(DEMO_EMPLOYEES[0]);
    setEmployees(DEMO_EMPLOYEES);
    setDepartments(DEMO_DEPARTMENTS);
    setCompany(DEMO_COMPANY);
    setSubscription(DEMO_SUBSCRIPTION);
    setScreen({ kind: "app", isDemo: true });
    showToast("تم فتح وضع المعاينة التفاعلية");
  }, [showToast]);

  const handleLogout = useCallback(async () => {
    if (screen.kind === "app" && screen.isDemo) {
      setScreen({ kind: "auth" });
      return;
    }
    await sb.auth.signOut();
    setScreen({ kind: "auth" });
  }, [screen]);

  const handleDemoUpdate = useCallback(
    (nextEmps: Employee[], nextDeps?: Department[]) => {
      setEmployees(nextEmps);
      if (nextDeps) setDepartments(nextDeps);
    },
    []
  );

  return (
    <LenisProvider>
      <CustomCursor />
      {screen.kind !== "app" && <WebGLSilkCanvas theme={theme} />}

      {screen.kind === "loading" && (
        <div className="relative z-10 grid min-h-screen place-items-center">
          <div className="flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--ink-2)] backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" />
            <span>جاري التحميل...</span>
          </div>
        </div>
      )}

      {screen.kind === "auth" && (
        <AuthGateway
          theme={theme}
          onToggleTheme={toggleTheme}
          onAuthenticated={loadMe}
          onEnterDemo={enterDemo}
          onToast={showToast}
        />
      )}

      {screen.kind === "msg" && (
        <MessageCard message={screen.text} onLogout={handleLogout} />
      )}

      {screen.kind === "pw" && (
        <PasswordChangeCard
          mode={screen.mode}
          onSuccess={() => setScreen({ kind: "auth" })}
          onToast={showToast}
        />
      )}

      {screen.kind === "reg" && (
        <RegisterCompanyCard
          onEnterDashboard={loadMe}
          onLogout={handleLogout}
          onToast={showToast}
        />
      )}

      {screen.kind === "app" && me && (
        <DashboardShell
          me={me}
          company={company}
          subscription={subscription}
          employees={employees}
          departments={departments}
          isDemo={screen.isDemo}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          onRefresh={loadData}
          onDemoUpdate={handleDemoUpdate}
          onToast={showToast}
        />
      )}

      {/* Floating Toast */}
      <AnimatePresence>
        {toastState && (
          <motion.div
            key={toastState.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            className={`fixed bottom-6 left-1/2 z-[120] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium shadow-[var(--shadow-md)] ${
              toastState.bad
                ? "bg-[var(--crimson)] text-white"
                : "border border-[var(--border)] bg-[var(--ink)] text-[var(--surface)]"
            }`}
          >
            {toastState.bad ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <AnimatedCheckIcon className="h-4 w-4 shrink-0 text-[var(--jade)]" />
            )}
            <span>{toastState.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </LenisProvider>
  );
}
