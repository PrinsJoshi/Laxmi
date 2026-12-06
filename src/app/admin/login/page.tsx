import type { Metadata } from "next";
import { LogoMark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/theme";
import { SALON } from "@/config/salon";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <main className="relative flex min-h-svh items-center justify-center px-4 py-12">
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <LogoMark size={64} className="mx-auto" />
          <h1 className="display mt-4 text-3xl">Salon admin</h1>
          <p className="text-muted-foreground mt-1 text-sm">{SALON.name}</p>
        </div>
        <LoginForm />
        <p className="text-muted-foreground mt-6 text-center text-xs">Authorised staff only.</p>
      </div>
    </main>
  );
}
