import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "hostai_owner_session";

function isLive(): boolean {
  return (process.env.DATA_MODE || "demo").trim() === "live";
}

function hasSession(req: NextRequest): boolean {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const [payload, sig] = token.split(".");
  return Boolean(payload && sig);
}

/** Public address of this app, base path included (e.g. https://hostai.kz/analytics). */
function appRoot(req: NextRequest): string {
  const proto = (req.headers.get("x-forwarded-proto") || "https").split(",")[0].trim();
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "www.hostai.kz")
    .split(",")[0]
    .trim();
  return `${proto}://${host}${req.nextUrl.basePath}`;
}

export function middleware(req: NextRequest) {
  if (!isLive()) return NextResponse.next();

  // Path inside the app: the base path (/analytics) is already stripped.
  const path = req.nextUrl.pathname;
  const root = appRoot(req);

  // Public: login + auth endpoints
  const isLogin = path === "/login" || path.startsWith("/login/");
  const isPublicAuth =
    path === "/api/auth/login" ||
    path.startsWith("/api/auth/login/") ||
    path === "/api/auth/forgot" ||
    path.startsWith("/api/auth/forgot/") ||
    path === "/api/auth/me" ||
    path.startsWith("/api/auth/me/");

  if (isLogin || isPublicAuth) {
    if (isLogin && hasSession(req)) {
      return NextResponse.redirect(`${root}/`);
    }
    return NextResponse.next();
  }

  // Static / Next assets
  if (path.startsWith("/_next") || path.startsWith("/guests/") || path.includes(".")) {
    return NextResponse.next();
  }

  // The dashboard (app root) and its API require a session.
  const isOwnerApp = path === "/" || path === "/api" || path.startsWith("/api/");

  if (!isOwnerApp) {
    return NextResponse.next();
  }

  if (!hasSession(req)) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(`${root}/login`);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
