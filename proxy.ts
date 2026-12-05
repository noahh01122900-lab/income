import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_OPTIONS, SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

/**
 * Runs before each page request: refreshes the Supabase session cookie so the
 * user stays logged in, and sends logged-out visitors to /login.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = SUPABASE_URL;
  const key = SUPABASE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  let loggedIn = false;
  try {
    const { data } = await supabase.auth.getClaims();
    loggedIn = !!data?.claims?.sub;
  } catch {
    // Supabase unreachable: let the page load; the app checks again in the browser.
    return response;
  }

  const path = request.nextUrl.pathname;
  if (!loggedIn && path === "/") {
    return redirectWithCookies(request, response, "/login");
  }
  if (loggedIn && path === "/login") {
    return redirectWithCookies(request, response, "/");
  }
  return response;
}

function redirectWithCookies(request: NextRequest, from: NextResponse, to: string) {
  const res = NextResponse.redirect(new URL(to, request.url));
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}

export const config = {
  matcher: ["/", "/login"],
};
