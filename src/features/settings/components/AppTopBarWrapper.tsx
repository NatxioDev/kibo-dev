import { createServerDependencies } from "@/core/infrastructure/factories/createServerDependencies";
import type { CurrentProfile } from "@/features/profile/domain/models/Profile";
import { GetCurrentProfile } from "@/features/profile/application/GetCurrentProfile.application";
import { AppTopBar } from "@/features/settings/components/AppTopBar";

async function loadProfile(): Promise<CurrentProfile | null> {
  try {
    const { profileRepository } = await createServerDependencies();
    const result = await new GetCurrentProfile(profileRepository).execute();
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * Pasa el perfil como promesa: la barra se pinta enseguida y solo el avatar
 * espera. Si se esperara acá, todo el layout (y el skeleton de cada página)
 * quedaría frenado hasta que llegue el perfil.
 */
export function AppTopBarWrapper() {
  return <AppTopBar profile={loadProfile()} />;
}
