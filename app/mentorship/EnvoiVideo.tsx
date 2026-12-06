'use client';

// Envoi de la vidéo de validation d'un exercice, sans quitter le site :
//  1. Filmer ici : la caméra s'ouvre, l'enregistrement est compressé (720p,
//     débit modéré) pour rester sous la limite de 50 Mo de l'offre gratuite.
//  2. Ou choisir une vidéo déjà filmée, si elle fait moins de 50 Mo.
//  3. Ou, en secours, coller un lien (YouTube, Drive…).
// La vidéo part dans l'espace privé « mentorat-videos » (dossier de
// l'élève), puis la soumission est enregistrée pour Sylvain.

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Video, Upload, RotateCcw, Square, Circle, SwitchCamera, Check, Link2 } from 'lucide-react';
import { COULEURS } from '@/lib/theme';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { formaterChrono } from '@/lib/mentorship-chrono';
import {
  BUCKET_VIDEOS, TAILLE_MAX_OCTETS, DUREE_MAX_ENREGISTREMENT_SEC, FORMATS_ENREGISTREMENT, cheminPourEnvoi, extensionDe,
} from '@/lib/video-stockee';
import { soumettreVideoStockee, soumettreVideoExercice } from './actions';
import { CHARTE, Panneau, Etiquette, texteCorps, texteDiscret, BoutonPrincipal, BoutonSecondaire, LienDiscret, RangeeBoutons } from './ui';

type Etat = 'choix' | 'camera' | 'apercu' | 'envoi' | 'envoyee' | 'lien';
const DEBIT_VIDEO = 1_500_000; // ≈ 11 Mo par minute

const mo = (octets: number) => `${(octets / 1024 / 1024).toFixed(octets < 10 * 1024 * 1024 ? 1 : 0).replace('.', ',')} Mo`;

export default function EnvoiVideo({ noeudId, exerciceId, moduleId, couleur, renvoi }: {
  noeudId: string; exerciceId: string; moduleId: string; couleur: string; renvoi?: boolean;
}) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>('choix');
  const [erreur, setErreur] = useState<string | null>(null);
  const [video, setVideo] = useState<{ blob: Blob; url: string; type: string } | null>(null);
  const [face, setFace] = useState<'environment' | 'user'>('environment');
  const [enregistre, setEnregistre] = useState(false);
  const [debut, setDebut] = useState(0);
  const [maintenant, setMaintenant] = useState(Date.now());
  const [, demarrer] = useTransition();
  const fluxRef = useRef<MediaStream | null>(null);
  const enregistreurRef = useRef<MediaRecorder | null>(null);
  const morceaux = useRef<Blob[]>([]);
  const ecranRef = useRef<HTMLVideoElement>(null);
  const fichierRef = useRef<HTMLInputElement>(null);

  const couperCamera = () => { fluxRef.current?.getTracks().forEach((t) => t.stop()); fluxRef.current = null; };
  useEffect(() => () => { couperCamera(); }, []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  // Minuteur d'enregistrement, arrêt automatique à la durée maximale.
  useEffect(() => {
    if (!enregistre) return;
    const t = setInterval(() => setMaintenant(Date.now()), 250);
    return () => clearInterval(t);
  }, [enregistre]);
  const ecoule = enregistre ? Math.floor((maintenant - debut) / 1000) : 0;
  useEffect(() => { if (enregistre && ecoule >= DUREE_MAX_ENREGISTREMENT_SEC) arreter(); }, [ecoule, enregistre]); // eslint-disable-line react-hooks/exhaustive-deps

  async function ouvrirCamera(cote = face) {
    setErreur(null);
    couperCamera();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErreur("Ton navigateur ne permet pas de filmer ici. Choisis plutôt une vidéo déjà filmée.");
      return;
    }
    // 1er essai : caméra choisie en 720p ; 2e essai, si l'appareil refuse ces
    // réglages ou si la caméra est occupée : n'importe quelle caméra.
    const essais: MediaStreamConstraints[] = [
      { video: { facingMode: cote, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false },
      { video: true, audio: false },
    ];
    let derniere: unknown = null;
    for (const contraintes of essais) {
      try {
        const flux = await navigator.mediaDevices.getUserMedia(contraintes);
        fluxRef.current = flux;
        setEtat('camera');
        setTimeout(() => { if (ecranRef.current) { ecranRef.current.srcObject = flux; ecranRef.current.play().catch(() => {}); } }, 0);
        return;
      } catch (e) {
        derniere = e;
        const nom = (e as { name?: string })?.name;
        if (nom === 'NotAllowedError' || nom === 'SecurityError') break; // refus : inutile de réessayer
      }
    }
    const nom = (derniere as { name?: string })?.name ?? 'inconnue';
    setErreur(
      nom === 'NotAllowedError' || nom === 'SecurityError'
        ? "L'accès à la caméra est refusé. Sur Android : touche le cadenas à gauche de l'adresse du site, puis Autorisations, et autorise la Caméra. Vérifie aussi dans les réglages du téléphone que ton navigateur a le droit d'utiliser la caméra. Sinon, choisis une vidéo déjà filmée."
        : nom === 'NotFoundError'
          ? "Aucune caméra trouvée sur cet appareil. Choisis une vidéo déjà filmée."
          : nom === 'NotReadableError'
            ? "La caméra est déjà utilisée par une autre application. Ferme-la, puis réessaie, ou choisis une vidéo déjà filmée."
            : `La caméra n'a pas pu s'ouvrir (${nom}). Choisis une vidéo déjà filmée, et signale-le à Sylvain.`,
    );
  }

  function commencer() {
    const flux = fluxRef.current;
    if (!flux) return;
    const type = FORMATS_ENREGISTREMENT.find((f) => MediaRecorder.isTypeSupported(f)) ?? '';
    let enregistreur: MediaRecorder;
    try {
      enregistreur = new MediaRecorder(flux, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: DEBIT_VIDEO });
    } catch {
      setErreur("L'enregistrement n'a pas pu démarrer. Choisis plutôt une vidéo déjà filmée.");
      return;
    }
    morceaux.current = [];
    enregistreur.ondataavailable = (e) => { if (e.data.size > 0) morceaux.current.push(e.data); };
    enregistreur.onstop = () => {
      const typeFinal = enregistreur.mimeType || type || 'video/webm';
      const blob = new Blob(morceaux.current, { type: typeFinal.split(';')[0] });
      couperCamera();
      setVideo({ blob, url: URL.createObjectURL(blob), type: typeFinal.split(';')[0] });
      setEtat('apercu');
    };
    enregistreurRef.current = enregistreur;
    enregistreur.start(1000);
    setDebut(Date.now());
    setMaintenant(Date.now());
    setEnregistre(true);
  }

  function arreter() {
    setEnregistre(false);
    if (enregistreurRef.current?.state === 'recording') enregistreurRef.current.stop();
  }

  function choisirFichier(f: File | undefined) {
    setErreur(null);
    if (!f) return;
    if (!f.type.startsWith('video/')) { setErreur("Ce fichier n'est pas une vidéo."); return; }
    if (f.size > TAILLE_MAX_OCTETS) {
      setErreur(`Cette vidéo est trop lourde (${mo(f.size)}, 50 Mo maximum). Filme-la plutôt directement ici : elle sera allégée automatiquement.`);
      return;
    }
    setVideo({ blob: f, url: URL.createObjectURL(f), type: f.type });
    setEtat('apercu');
  }

  function recommencer() {
    setVideo(null);
    setErreur(null);
    setEtat('choix');
  }

  function envoyer() {
    if (!video) return;
    if (video.blob.size > TAILLE_MAX_OCTETS) { setErreur(`Vidéo trop lourde (${mo(video.blob.size)}). Refilme une séquence plus courte.`); return; }
    setErreur(null);
    setEtat('envoi');
    demarrer(async () => {
      const supabase = supabaseBrowser();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setErreur('Ta session a expiré : reconnecte-toi.'); setEtat('apercu'); return; }
      const chemin = cheminPourEnvoi(user.id, moduleId, extensionDe(video.type));
      const { error } = await supabase.storage.from(BUCKET_VIDEOS).upload(chemin, video.blob, { contentType: video.type, upsert: false });
      if (error) { setErreur("L'envoi n'a pas abouti (connexion ?). Réessaie : ta vidéo est toujours là."); setEtat('apercu'); return; }
      const r = await soumettreVideoStockee(noeudId, exerciceId, chemin);
      if (!r.ok) { setErreur(r.erreur ?? "L'envoi n'a pas abouti."); setEtat('apercu'); return; }
      setEtat('envoyee');
      router.refresh();
    });
  }

  const titre = renvoi ? 'Renvoyer ma vidéo' : 'Ma vidéo de validation';

  return (
    <Panneau accent={etat === 'camera' ? couleur : undefined}>
      <Etiquette icone={<Video size={14} />} couleur={couleur}>{titre}</Etiquette>

      {etat === 'choix' && (
        <>
          <p style={texteDiscret}>Filme la série demandée par l'objectif, en entier, de profil si possible. Sylvain la regarde et te répond ici.</p>
          <RangeeBoutons>
            <BoutonPrincipal onClick={() => ouvrirCamera()}><Video size={15} /> Filmer ma vidéo</BoutonPrincipal>
            <BoutonSecondaire onClick={() => fichierRef.current?.click()}><Upload size={14} /> Choisir une vidéo</BoutonSecondaire>
          </RangeeBoutons>
          <input ref={fichierRef} type="file" accept="video/*" hidden onChange={(e) => { choisirFichier(e.target.files?.[0]); e.target.value = ''; }} />
          <div style={{ marginTop: 6 }}><LienDiscret onClick={() => setEtat('lien')}>Ou coller un lien (YouTube, Drive…)</LienDiscret></div>
        </>
      )}

      {etat === 'camera' && (
        <>
          <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000', aspectRatio: '16 / 9', marginBottom: 10 }}>
            <video ref={ecranRef} muted playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'contain', transform: face === 'user' ? 'scaleX(-1)' : 'none' }} />
            {enregistre && (
              <span style={{ position: 'absolute', top: 8, left: 8, display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(0,0,0,0.6)', color: 'white', fontSize: 13, fontWeight: 700, padding: '4px 10px', borderRadius: 999 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: CHARTE.rouge }} /> {formaterChrono(ecoule)} / {formaterChrono(DUREE_MAX_ENREGISTREMENT_SEC)}
              </span>
            )}
          </div>
          <RangeeBoutons centre>
            {!enregistre ? (
              <>
                <BoutonPrincipal onClick={commencer}><Circle size={14} fill="white" /> Démarrer</BoutonPrincipal>
                <BoutonSecondaire onClick={() => { const autre = face === 'environment' ? 'user' : 'environment'; setFace(autre); ouvrirCamera(autre); }}><SwitchCamera size={14} /> Retourner</BoutonSecondaire>
                <LienDiscret onClick={() => { couperCamera(); setEtat('choix'); }}>Annuler</LienDiscret>
              </>
            ) : (
              <BoutonPrincipal onClick={arreter}><Square size={14} fill="white" /> Arrêter</BoutonPrincipal>
            )}
          </RangeeBoutons>
          <p style={{ ...texteDiscret, textAlign: 'center', margin: '8px 0 0' }}>Pose ton téléphone, cadre-toi en entier, puis démarre. 2 minutes maximum.</p>
        </>
      )}

      {(etat === 'apercu' || etat === 'envoi') && video && (
        <>
          <video src={video.url} controls playsInline style={{ width: '100%', borderRadius: 12, background: '#000', maxHeight: 360, marginBottom: 8 }} />
          <p style={{ ...texteDiscret, textAlign: 'center' }}>Revois ta vidéo avant de l'envoyer · {mo(video.blob.size)}</p>
          <RangeeBoutons centre>
            <BoutonPrincipal onClick={envoyer} disabled={etat === 'envoi'}>{etat === 'envoi' ? 'Envoi en cours…' : 'Envoyer à Sylvain'}</BoutonPrincipal>
            {etat !== 'envoi' && <BoutonSecondaire onClick={recommencer}><RotateCcw size={13} /> Recommencer</BoutonSecondaire>}
          </RangeeBoutons>
          {etat === 'envoi' && <p style={{ ...texteDiscret, textAlign: 'center', margin: '8px 0 0' }}>Ne ferme pas la page pendant l'envoi.</p>}
        </>
      )}

      {etat === 'envoyee' && (
        <p style={{ ...texteCorps, color: CHARTE.vert, margin: 0 }}><Check size={15} style={{ verticalAlign: -3 }} /> Vidéo envoyée ! Sylvain la regarde bientôt et te répond ici.</p>
      )}

      {etat === 'lien' && (
        <form action={soumettreVideoExercice} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="hidden" name="noeud_id" value={noeudId} />
          <input type="hidden" name="exercice_id" value={exerciceId} />
          <input type="url" name="video_url" required placeholder="Lien de ta vidéo"
            style={{ flex: '1 1 200px', minWidth: 0, fontSize: 14, padding: '9px 12px', borderRadius: 10, border: `1px solid ${CHARTE.bleuInterface}`, background: 'rgba(255,255,255,0.06)', color: COULEURS.texte }} />
          <BoutonPrincipal type="submit"><Link2 size={14} /> Envoyer</BoutonPrincipal>
          <LienDiscret onClick={() => setEtat('choix')}>Retour</LienDiscret>
        </form>
      )}

      {erreur && <p style={{ ...texteDiscret, color: CHARTE.rouge, margin: '10px 0 0' }}>{erreur}</p>}
    </Panneau>
  );
}
