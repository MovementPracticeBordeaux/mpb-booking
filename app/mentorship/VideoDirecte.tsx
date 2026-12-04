'use client';

// Lecture d'une vidéo qui n'est pas sur YouTube : vidéo filmée sur le site
// (espace privé, lien temporaire signé) ou autre lien (Drive…), ouvert à part.

import { useEffect, useState } from 'react';
import { COULEURS } from '@/lib/theme';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { BUCKET_VIDEOS, estVideoStockee, cheminVideo } from '@/lib/video-stockee';

export function VideoDirecte({ url }: { url: string }) {
  const stockee = estVideoStockee(url);
  const [source, setSource] = useState<string | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  useEffect(() => {
    if (!stockee) return;
    let annule = false;
    supabaseBrowser().storage.from(BUCKET_VIDEOS).createSignedUrl(cheminVideo(url), 3600).then(({ data, error }) => {
      if (annule) return;
      if (error || !data?.signedUrl) setIntrouvable(true); else setSource(data.signedUrl);
    });
    return () => { annule = true; };
  }, [url, stockee]);

  const message = (t: React.ReactNode) => (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, textAlign: 'center', color: COULEURS.texteAtt, fontSize: 13 }}>{t}</div>
  );
  if (!stockee) {
    return message(/^https?:\/\//.test(url)
      ? <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: '#FF00BE', fontWeight: 600 }}>Ouvrir la vidéo dans un nouvel onglet</a>
      : 'Vidéo indisponible.');
  }
  if (introuvable) return message('Cette vidéo a été supprimée : les vidéos sont gardées 30 jours après le retour de Sylvain.');
  if (!source) return message('Chargement…');
  return <video src={source} controls playsInline autoPlay style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: '#000' }} />;
}
