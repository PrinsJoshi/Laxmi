"use client";

import { useActionState } from "react";
import { AlertCircleIcon, Loader2Icon, LogInIcon } from "lucide-react";
import { loginAction, type LoginState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="card-surface space-y-5 p-6 sm:p-8">
      <div>
        <Label htmlFor="username" className="mb-2">
          Username
        </Label>
        <Input id="username" name="username" autoComplete="username" required maxLength={80} autoFocus defaultValue={state.username ?? ""} key={state.username ?? "initial"} />
      </div>
      <div>
        <Label htmlFor="password" className="mb-2">
          Password
        </Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} aria-describedby={state.error ? "login-error" : undefined} />
      </div>
      {state.error && (
        <div id="login-error" role="alert" className="border-destructive/30 bg-destructive/10 flex items-start gap-3 rounded-xl border p-3.5 text-sm">
          <AlertCircleIcon className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />
          <p>{state.error}</p>
        </div>
      )}
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending} aria-busy={pending}>
        {pending ? (
          <>
            <Loader2Icon className="animate-spin" aria-hidden /> Signing in...
          </>
        ) : (
          <>
            <LogInIcon aria-hidden /> Sign in
          </>
        )}
      </Button>
    </form>
  );
}
