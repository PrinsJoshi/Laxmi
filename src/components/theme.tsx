"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Light / dark theme without a provider or dependency.
 *  - the preference lives in localStorage ("light" | "dark"); no preference = follow the OS
 *  - an inline script (see themeInitScript) applies it BEFORE first paint, so there is no flash
 *  - the toggle icons are switched with CSS only, so server and client markup always match
 */

export type ThemePreference = "light" | "dark" | "system";

const KEY = "theme";
const listeners = new Set<() => void>();

export const themeInitScript = `(function(){try{var t=localStorage.getItem("${KEY}");var d=t==="dark"||((t!=="light")&&window.matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.setAttribute("data-theme",d?"dark":"light");e.style.colorScheme=d?"dark":"light"}catch(e){}})()`;

function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function resolve(pref: ThemePreference): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply(resolved: "light" | "dark") {
  const el = document.documentElement;
  el.classList.toggle("dark", resolved === "dark");
  el.setAttribute("data-theme", resolved);
  el.style.colorScheme = resolved;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (readPreference() === "system") apply(resolve("system"));
    cb();
  };
  mq.addEventListener("change", onSystem);
  window.addEventListener("storage", onSystem);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onSystem);
  };
}

export function useTheme() {
  const resolvedTheme = useSyncExternalStore<"light" | "dark">(
    subscribe,
    () => resolve(readPreference()),
    () => "light"
  );
  const setTheme = (pref: ThemePreference) => {
    try {
      if (pref === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, pref);
    } catch {
      /* private mode: still switch for this session */
    }
    apply(resolve(pref));
    listeners.forEach((l) => l());
  };
  return { resolvedTheme, setTheme };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Switch between day and night theme"
      title="Day / Night"
    >
      {/* CSS decides which icon shows, so there is never a hydration mismatch */}
      <MoonIcon className="size-5 dark:hidden" aria-hidden />
      <SunIcon className="hidden size-5 dark:block" aria-hidden />
    </Button>
  );
}
