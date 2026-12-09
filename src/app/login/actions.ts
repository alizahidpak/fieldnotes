"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  DEMO_PASSWORD,
  getDemoAccount,
  type DemoRole,
} from "@/lib/auth/demo";

export interface AuthActionState {
  error: string | null;
  message?: string | null;
}

const emailPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password is too long."),
  next: z.string().optional(),
});

const demoRoleSchema = z.enum(["basic", "gold", "premium", "admin"]);

function sanitizeNextPath(raw: string | undefined, fallback: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallback;
  }
  return raw;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = emailPasswordSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid login details.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect(sanitizeNextPath(parsed.data.next, "/library"));
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = emailPasswordSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid signup details.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect(sanitizeNextPath(parsed.data.next, "/library"));
  }

  return {
    error: null,
    message:
      "Account created. Check your inbox to confirm your email address, then sign in.",
  };
}

export async function signInAsDemoAction(
  roleInput: DemoRole,
  nextPath?: string
): Promise<{ error?: string }> {
  const parsed = demoRoleSchema.safeParse(roleInput);
  if (!parsed.success) {
    return { error: "Invalid demo role." };
  }

  const account = getDemoAccount(parsed.data);
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: account.email,
    password: DEMO_PASSWORD,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  const defaultTarget = account.role === "admin" ? "/admin/content" : "/library";
  redirect(sanitizeNextPath(nextPath, defaultTarget));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
