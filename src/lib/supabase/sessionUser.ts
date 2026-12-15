import type { SupabaseClient } from "@supabase/supabase-js";

export type SessionUser = {
  id: string;
  email: string | null;
};

/**
 * Usuario de la sesión leído del JWT y verificado con la clave pública del
 * proyecto (JWKS, cacheada en el proceso). A diferencia de `auth.getUser()`, no
 * hace un viaje a Supabase Auth en cada llamada: en el inicio eran 4 o 5 de
 * ~100 ms por apertura. Las consultas siguen pasando por RLS, que valida el
 * mismo JWT en la base.
 */
export async function getSessionUser(
  supabase: SupabaseClient,
): Promise<SessionUser | null> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || typeof claims.sub !== "string" || !claims.sub) {
    return null;
  }

  const email = typeof claims.email === "string" && claims.email ? claims.email : null;
  return { id: claims.sub, email };
}
