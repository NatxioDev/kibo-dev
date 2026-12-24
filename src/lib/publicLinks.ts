/**
 * Links que se abren sin cuenta: el del invitado (KIBO-182) y el de marcar lo
 * tuyo en un ticket (KIBO-183). Ahí no va la barra de la app ni el aviso de
 * novedades, porque quien los abre muchas veces no usa Kibo.
 */
export const PUBLIC_LINK_PREFIXES = ["/i/", "/m/"] as const;

export function isPublicLinkPath(pathname: string): boolean {
  return PUBLIC_LINK_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
