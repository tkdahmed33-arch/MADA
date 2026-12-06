export type EmployeeRole = "admin" | "hr" | "employee";

export interface Employee {
  id: string;
  company_id: string;
  department_id: string | null;
  code: string;
  full_name: string;
  role: EmployeeRole;
  manager_id: string | null;
  is_self_service: boolean;
  is_active: boolean;
  permissions: Record<string, boolean> | null;
  weekly_off_days: number[] | null;
  must_change_password?: boolean;
}

export interface Department {
  id: string;
  name: string;
}

export interface CompanyInfo {
  name?: string;
  company_code?: string;
}

export interface SubscriptionInfo {
  is_active: boolean;
  days_left: number;
}

export interface ImportRow {
  code: string;
  full_name: string;
  department: string;
  manager_code: string;
  self_service: string;
  role: string;
  password: string;
  email: string;
  annual_balance: string;
}

export interface ImportCredential {
  code: string;
  name: string;
  password: string;
}

export interface ImportErrorItem {
  line?: number;
  field?: string;
  code?: string;
  message: string;
}

export const EMPLOYEE_COLS =
  "id,company_id,department_id,code,full_name,role,manager_id,is_self_service,is_active,permissions,weekly_off_days,must_change_password";

export const WEEK_DAYS: [number, string][] = [
  [6, "السبت"],
  [0, "الأحد"],
  [1, "الاثنين"],
  [2, "الثلاثاء"],
  [3, "الأربعاء"],
  [4, "الخميس"],
  [5, "الجمعة"],
];

export const HR_PERMS: [string, string][] = [
  ["manage_employees", "إدارة الموظفين"],
  ["manage_approval_flows", "إعداد الموافقات"],
  ["view_reports", "التقارير"],
  ["export_data", "تصدير البيانات"],
  ["edit_data", "تعديل البيانات"],
];

export const ROLE_LABELS: Record<EmployeeRole, string> = {
  admin: "أدمن",
  hr: "HR",
  employee: "موظف",
};
