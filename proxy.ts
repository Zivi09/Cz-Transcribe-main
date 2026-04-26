import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const PROTECTED_PATHS = ["/dashboard"];
const AUTH_PATHS = ["/"];

export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  const isProtected = PROTECTED_PATHS.some((path) => pathname.startsWith(path));
  const isAuth = pathname === "/";

  // Legacy login redirect
  if (pathname === "/login") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (!isProtected && !isAuth) return NextResponse.next();

  // Use Better Auth to check session from request cookies
  let session = null;
  try {
    session = await auth.api.getSession({
      headers: req.headers,
    });
  } catch (e) {
    console.error("Auth session check failed (likely DB timeout):", e);
  }

  // Not logged in → trying to access protected → redirect to root (login)
  if (isProtected && !session) {
    const loginUrl = new URL("/", req.url);
    return NextResponse.redirect(loginUrl);
  }

  // Already logged in → trying to access root (login) → redirect to dashboard
  if (isAuth && session) {
    const dashboardUrl = new URL("/dashboard", req.url);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/", "/login"],
};
