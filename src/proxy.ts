import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

/**
 * Optimistic gate for /admin/*: bounces visitors without a valid signed session cookie to the
 * login page. This is only a convenience - every admin page, server action and route re-checks
 * the session itself (lib/auth.ts -> requireAdmin()).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/admin/login";

  let valid = false;
  try {
    valid = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value) !== null;
  } catch {
    valid = false; // APP_SECRET missing in production -> nobody gets in
  }

  if (!valid && !isLogin) return NextResponse.redirect(new URL("/admin/login", request.url));
  if (valid && isLogin) return NextResponse.redirect(new URL("/admin", request.url));

  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  matcher: ["/admin/:path*"],
};
