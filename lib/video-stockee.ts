// Vidéos de validation filmées sur le site : stockées dans l'espace privé
// « mentorat-videos » de Supabase. En base, la colonne video_url garde
// « storage:<chemin> » pour les distinguer des liens (YouTube, Drive…).

export const BUCKET_VIDEOS = 'mentorat-videos';
export const PREFIXE_STOCKAGE = 'storage:';
export const TAILLE_MAX_OCTETS = 50 * 1024 * 1024; // limite de l'offre gratuite
export const DUREE_MAX_ENREGISTREMENT_SEC = 120;
export const JOURS_CONSERVATION_APRES_AVIS = 30;

export function estVideoStockee(url?: string | null): url is string {
  return !!url && url.startsWith(PREFIXE_STOCKAGE);
}
export function cheminVideo(url: string): string {
  return url.slice(PREFIXE_STOCKAGE.length);
}

// Chemin du fichier : dossier de l'élève, puis exercice et horodatage.
export function cheminPourEnvoi(eleveId: string, moduleId: string, extension: string, maintenant = Date.now()): string {
  const propre = moduleId.replace(/[^a-zA-Z0-9-]+/g, '_').slice(0, 80);
  return `${eleveId}/${propre}-${maintenant}.${extension}`;
}

// Un chemin envoyé par l'élève doit être dans son propre dossier.
export function cheminAppartientA(chemin: string, eleveId: string): boolean {
  return chemin.startsWith(`${eleveId}/`) && !chemin.includes('..') && /^[\w-]+\/[\w.-]+$/.test(chemin);
}

// Format d'enregistrement accepté par le navigateur, du plus compatible
// (mp4, iPhone) au plus courant sur Android (webm).
export const FORMATS_ENREGISTREMENT = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
export function extensionDe(type: string): string {
  if (type.includes('mp4')) return 'mp4';
  if (type.includes('quicktime')) return 'mov';
  return 'webm';
}
