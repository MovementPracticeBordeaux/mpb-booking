import { supabaseServer, supabaseAdmin } from '@/lib/supabase-server';
import { aAccesProgression } from '@/lib/progression';
import { aujourdhuiParis } from '@/lib/dates-paris';

// Qui peut utiliser « Ma progression » : élève connecté avec une formule
// Illimité de cours collectifs active (ou l'admin, pour tester).
export async function lireAccesProgression(): Promise<{ userId: string | null; acces: boolean; estAdmin: boolean }> {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { userId: null, acces: false, estAdmin: false };
  const admin = supabaseAdmin();
  const { data: profil } = await admin.from('profiles').select('role').eq('id', user.id).single();
  const estAdmin = profil?.role === 'admin';
  const { data: abos } = await admin.from('abonnements')
    .select('categorie, formule_nom, abonnement_actif, en_attente, date_expiration')
    .eq('eleve_id', user.id).eq('categorie', 'planning');
  const acces = estAdmin || aAccesProgression(abos ?? [], aujourdhuiParis());
  return { userId: user.id, acces, estAdmin };
}
