import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - manifest.webmanifest (browsers fetch it without cookies)
     * - serwist/, launch.html, offline.html, home-snapshot.js (precached by the service worker;
     *   an auth redirect here would be cached as the shell)
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|serwist/|launch.html|offline.html|home-snapshot.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
