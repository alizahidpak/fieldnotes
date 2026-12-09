"use client";

import { useActionState, useTransition } from "react";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEMO_ACCOUNTS, type DemoRole } from "@/lib/auth/demo";
import {
  signInAction,
  signInAsDemoAction,
  signUpAction,
  type AuthActionState,
} from "@/app/login/actions";

const INITIAL_STATE: AuthActionState = { error: null, message: null };

interface LoginFormsProps {
  nextPath?: string;
  defaultTab?: "signin" | "signup";
}

export function LoginForms({
  nextPath,
  defaultTab = "signin",
}: LoginFormsProps) {
  const [signInState, signInFormAction, signInPending] = useActionState(
    signInAction,
    INITIAL_STATE
  );
  const [signUpState, signUpFormAction, signUpPending] = useActionState(
    signUpAction,
    INITIAL_STATE
  );
  const [demoPending, startDemoTransition] = useTransition();

  function handleDemoLogin(role: DemoRole) {
    startDemoTransition(async () => {
      const result = await signInAsDemoAction(role, nextPath);
      if (result?.error) {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="flex flex-col gap-6 lg:col-span-7">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium text-foreground">
            One-click demo sessions
          </h2>
          <p className="text-sm text-muted-foreground">
            Every demo button authenticates a real Supabase Auth user so Row
            Level Security and storage policies run identically to production.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => (
            <Card key={account.key} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>{account.label}</span>
                  {account.role === "admin" ? (
                    <ShieldCheck className="size-4 text-primary" />
                  ) : (
                    <LockKeyhole className="size-4 text-muted-foreground" />
                  )}
                </CardTitle>
                <CardDescription>{account.email}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm text-muted-foreground">
                  {account.summary}
                </p>
                <Button
                  type="button"
                  variant={account.key === "premium" ? "default" : "outline"}
                  size="sm"
                  disabled={demoPending}
                  onClick={() => handleDemoLogin(account.key)}
                  className="w-full justify-between"
                >
                  <span>Sign in as {account.key}</span>
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Member credentials</CardTitle>
            <CardDescription>
              Sign in with an existing account or create a free reader account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={defaultTab} className="flex flex-col gap-5">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Create account</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <form action={signInFormAction} className="flex flex-col gap-4">
                  <input type="hidden" name="next" value={nextPath ?? ""} />
                  {signInState.error ? (
                    <Alert variant="destructive">
                      <AlertTitle>Sign in failed</AlertTitle>
                      <AlertDescription>{signInState.error}</AlertDescription>
                    </Alert>
                  ) : null}
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="signin-email">Email</FieldLabel>
                      <Input
                        id="signin-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="signin-password">
                        Password
                      </FieldLabel>
                      <Input
                        id="signin-password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                      />
                    </Field>
                  </FieldGroup>
                  <Button
                    type="submit"
                    disabled={signInPending}
                    className="w-full"
                  >
                    {signInPending ? "Signing in..." : "Sign in"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form action={signUpFormAction} className="flex flex-col gap-4">
                  <input type="hidden" name="next" value={nextPath ?? ""} />
                  {signUpState.error ? (
                    <Alert variant="destructive">
                      <AlertTitle>Could not create account</AlertTitle>
                      <AlertDescription>{signUpState.error}</AlertDescription>
                    </Alert>
                  ) : null}
                  {signUpState.message ? (
                    <Alert>
                      <AlertTitle>Check your email</AlertTitle>
                      <AlertDescription>{signUpState.message}</AlertDescription>
                    </Alert>
                  ) : null}
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="signup-email">Email</FieldLabel>
                      <Input
                        id="signup-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="signup-password">
                        Password
                      </FieldLabel>
                      <Input
                        id="signup-password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </Field>
                  </FieldGroup>
                  <Button
                    type="submit"
                    disabled={signUpPending}
                    className="w-full"
                  >
                    {signUpPending ? "Creating account..." : "Create account"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
