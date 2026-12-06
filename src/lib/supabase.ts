import { createClient } from "@supabase/supabase-js";

export const SB_URL = "https://qlcbvpjzywfykveuhgyi.supabase.co";
export const SB_KEY = "sb_publishable_leMo4fCh-y_i1XgfmcF4rg_txTxwOjH";

export const sb = createClient(SB_URL, SB_KEY);

export async function invokeFunction<T = Record<string, unknown>>(
  name: string,
  body: Record<string, unknown>
): Promise<T> {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    let message = error.message;
    try {
      const ctx = await error.context.json();
      message = ctx.error || message;
    } catch {
      // keep fallback message
    }
    throw new Error(
      message === "SUBSCRIPTION_EXPIRED"
        ? "الاشتراك منتهي. جدّد الاشتراك لتكملة التعديل"
        : message
    );
  }
  return data as T;
}
