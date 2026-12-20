'use client';

// « Je bloque » : sous chaque exercice, l'élève signale ce qui coince. Le
// signalement part chez Sylvain (push + email) et le site affiche aussitôt
// des pistes tirées du contenu existant. La réponse de Sylvain s'affiche ici.

import { createContext, useContext, useState, useTransition, type ReactNode } from 'react';
import { LifeBuoy, ChevronDown } from 'lucide-react';
import { COULEURS } from '@/lib/theme';
import type { ExerciceMentorship } from '@/lib/mentorship-modules';
import {
  CAUSES_BLOCAGE, LIBELLES_CAUSE, MOMENTS_DOULEUR, INTENSITES_DOULEUR, LIEN_BLESSURE, POINTS_FLOUS,
  TEXTE_DOULEUR, TEXTE_DOULEUR_VIVE, TEXTE_ANCIENNE_BLESSURE, TEXTE_FORCE, TEXTE_COMPREHENSION, TEXTE_MOBILITE, TEXTE_APPREHENSION, TEXTE_SANS_REGRESSION,
  regressionDepuisConsigne, nettoyerSignalement, type Blocage, type CauseBlocage,
} from '@/lib/mentorship-blocage';
import { signalerBlocage } from './actions';
import { useFormats } from './Formats';
import { CHARTE, BoutonPrincipal, LienDiscret } from './ui';

type Outil = { nom: string; videoUrl: string };
type Ctx = { blocages: Blocage[]; ajouter: (b: Blocage) => void; outilsRecup: Outil[]; regressions: Record<string, Outil[]>; plusFaciles: Record<string, Outil[]>; blessures: string | null; actif: boolean };
const BlocagesContext = createContext<Ctx>({ blocages: [], ajouter: () => {}, outilsRecup: [], regressions: {}, plusFaciles: {}, blessures: null, actif: false });

// regressions : par exercice (module_id), l'étape précédente de sa chaîne de
// progression (outil Progression), calculée côté serveur.
export function BlocagesProvider({ initiaux, outilsRecup, regressions, plusFaciles = {}, blessures, children }: { initiaux: Blocage[]; outilsRecup: Outil[]; regressions: Record<string, Outil[]>; plusFaciles?: Record<string, Outil[]>; blessures: string | null; children: ReactNode }) {
  const [blocages, setBlocages] = useState(initiaux);
  return (
    <BlocagesContext.Provider value={{ blocages, ajouter: (b) => setBlocages((l) => [b, ...l]), outilsRecup, regressions, plusFaciles, blessures, actif: true }}>
      {children}
    </BlocagesContext.Provider>
  );
}

export function useBlocages() {
  return useContext(BlocagesContext);
}

const puce = (actif: boolean, couleur: string): React.CSSProperties => ({
  fontSize: 13, padding: '7px 13px', minHeight: 34, borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
  border: `1px solid ${actif ? couleur : COULEURS.bordure}`, background: actif ? `${couleur}26` : 'transparent', color: actif ? COULEURS.texte : COULEURS.texteAtt,
});
const etiquette: React.CSSProperties = { fontSize: 12, color: COULEURS.texteAtt, fontWeight: 600, margin: '12px 0 6px' };
const texte: React.CSSProperties = { fontSize: 13, color: COULEURS.texteAtt, lineHeight: 1.55, margin: '0 0 8px' };

function dateCourte(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
}

export function BoutonBlocage({ moduleId, exercice, couleur, onOuvrirVideo, onTheorie }: {
  moduleId: string;
  exercice: ExerciceMentorship;
  couleur: string;
  onOuvrirVideo: (url: string, titre: string) => void;
  onTheorie?: () => void;
}) {
  const { blocages, actif } = useBlocages();
  const [ouvert, setOuvert] = useState(false);
  const [nouveau, setNouveau] = useState(false);
  if (!actif) return null;
  const miens = blocages.filter((b) => b.module_id === moduleId);
  const dernier = miens[0];
  const aReponse = !!dernier?.reponse;

  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: aReponse ? '#029FD6' : COULEURS.texteFaible, background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer', fontFamily: 'inherit' }}>
        <LifeBuoy size={14} />
        {aReponse ? 'Sylvain a répondu à ton signalement' : dernier && !dernier.traite ? 'Blocage signalé · en attente de Sylvain' : 'Je bloque sur cet exercice'}
        {aReponse && <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#029FD6' }} />}
        <ChevronDown size={13} style={{ transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>
      {ouvert && (
        <div style={{ marginTop: 6, border: `1px solid ${CHARTE.bleuInterface}`, borderRadius: 12, padding: '12px 14px', background: CHARTE.bleuNuit }}>
          {dernier && !nouveau ? (
            <>
              <p style={{ fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700, margin: '0 0 6px' }}>
                Signalé le {dateCourte(dernier.cree_le)} · {LIBELLES_CAUSE[dernier.cause]}
              </p>
              {dernier.reponse ? (
                <div style={{ borderLeft: '3px solid #029FD6', paddingLeft: 10, margin: '4px 0 12px' }}>
                  <p style={{ fontSize: 12, color: '#029FD6', fontWeight: 700, margin: '0 0 4px' }}>Réponse de Sylvain</p>
                  <p style={{ ...texte, color: COULEURS.texte, whiteSpace: 'pre-line', margin: 0 }}>{dernier.reponse}</p>
                </div>
              ) : !dernier.traite && (
                <p style={texte}>Sylvain a bien reçu ton signalement. En attendant sa réponse :</p>
              )}
              <Pistes moduleId={moduleId} blocage={dernier} exercice={exercice} couleur={couleur} onOuvrirVideo={onOuvrirVideo} onTheorie={onTheorie} />
              <div style={{ marginTop: 8 }}><LienDiscret onClick={() => setNouveau(true)}>Signaler un autre blocage</LienDiscret></div>
            </>
          ) : (
            <Formulaire moduleId={moduleId} couleur={couleur} onEnvoye={() => setNouveau(false)} onAnnuler={dernier ? () => setNouveau(false) : () => setOuvert(false)} />
          )}
        </div>
      )}
    </div>
  );
}

function Formulaire({ moduleId, couleur, onEnvoye, onAnnuler }: { moduleId: string; couleur: string; onEnvoye: () => void; onAnnuler: () => void }) {
  const { ajouter, blessures } = useBlocages();
  const [cause, setCause] = useState<CauseBlocage | null>(null);
  const [rep, setRep] = useState<Record<string, string>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, demarrer] = useTransition();
  const fixer = (cle: string, v: string) => setRep((r) => ({ ...r, [cle]: v }));
  const complet = !!cause && nettoyerSignalement(cause, rep) !== null;

  function choix(cle: string, table: Record<string, string>) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {Object.entries(table).map(([k, label]) => (
          <button key={k} type="button" onClick={() => fixer(cle, k)} aria-pressed={rep[cle] === k} style={puce(rep[cle] === k, couleur)}>{label}</button>
        ))}
      </div>
    );
  }

  function envoyer() {
    if (!cause) return;
    setErreur(null);
    demarrer(async () => {
      const r = await signalerBlocage(moduleId, cause, rep);
      if (!r.ok) { setErreur(r.erreur); return; }
      ajouter(r.blocage);
      onEnvoye();
    });
  }

  return (
    <>
      <p style={{ ...etiquette, marginTop: 0 }}>Qu'est-ce qui coince ?</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {CAUSES_BLOCAGE.map((c) => (
          <button key={c.cle} type="button" onClick={() => { setCause(c.cle); setRep((r) => ({ message: r.message ?? '' })); }} aria-pressed={cause === c.cle}
            style={{ ...puce(cause === c.cle, couleur), borderRadius: 10, padding: '9px 12px' }}>
            <span style={{ display: 'block', fontWeight: 600, color: COULEURS.texte }}>{c.label}</span>
            <span style={{ display: 'block', fontSize: 12, color: COULEURS.texteFaible, marginTop: 2 }}>{c.detail}</span>
          </button>
        ))}
      </div>

      {cause === 'douleur' && (
        <>
          <p style={etiquette}>Où as-tu mal ?</p>
          <input type="text" value={rep.zone ?? ''} onChange={(e) => fixer('zone', e.target.value)} maxLength={120} placeholder="Ex. : épaule gauche, bas du dos, poignet…"
            style={{ width: '100%', boxSizing: 'border-box', fontSize: 14, padding: '9px 12px', borderRadius: 8, border: `1px solid ${CHARTE.bleuInterface}`, background: 'rgba(255,255,255,0.06)', color: COULEURS.texte }} />
          <p style={etiquette}>Quand ?</p>
          {choix('moment', MOMENTS_DOULEUR)}
          <p style={etiquette}>Comment la décrirais-tu ?</p>
          {choix('intensite', INTENSITES_DOULEUR)}
          <p style={etiquette}>Est-ce lié à une ancienne blessure ?</p>
          {blessures && <p style={{ fontSize: 12, color: COULEURS.texteFaible, margin: '0 0 6px' }}>Dans ton bilan, tu as noté : « {blessures} »</p>}
          {choix('ancienne_blessure', LIEN_BLESSURE)}
        </>
      )}
      {cause === 'comprehension' && (
        <>
          <p style={etiquette}>Qu'est-ce qui n'est pas clair ?</p>
          {choix('point', POINTS_FLOUS)}
        </>
      )}

      {cause && (
        <>
          <p style={etiquette}>Un mot pour Sylvain ? (facultatif)</p>
          <textarea value={rep.message ?? ''} onChange={(e) => fixer('message', e.target.value)} rows={3} maxLength={1000}
            placeholder="Où tu en es, ce que tu as essayé, ce que tu ressens…"
            style={{ width: '100%', boxSizing: 'border-box', fontSize: 14, padding: '9px 12px', borderRadius: 8, border: `1px solid ${CHARTE.bleuInterface}`, background: 'rgba(255,255,255,0.06)', color: COULEURS.texte, resize: 'vertical', fontFamily: 'inherit' }} />
        </>
      )}

      {erreur && <p style={{ fontSize: 13, color: CHARTE.rouge, margin: '10px 0 0' }}>{erreur}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <BoutonPrincipal onClick={envoyer} disabled={!complet || envoi}>{envoi ? 'Envoi…' : 'Envoyer à Sylvain et voir les pistes'}</BoutonPrincipal>
        <LienDiscret onClick={onAnnuler}>Annuler</LienDiscret>
      </div>
    </>
  );
}

function Pistes({ moduleId, blocage, exercice, couleur, onOuvrirVideo, onTheorie }: {
  moduleId: string; blocage: Blocage; exercice: ExerciceMentorship; couleur: string;
  onOuvrirVideo: (url: string, titre: string) => void; onTheorie?: () => void;
}) {
  const { outilsRecup, blessures, regressions } = useBlocages();
  const { etats, renseignes, changerEtat } = useFormats();
  const deCote = renseignes.has(moduleId) && etats.get(moduleId) === 'pas_encore';
  const regression = regressionDepuisConsigne(exercice.consigne);
  const etapesAvant = regressions[moduleId] ?? [];
  const outils = (exercice.outils ?? []).filter((o) => o.videoUrl);
  const d = blocage.details ?? {};

  const boutonsVideo = (liste: Outil[]) => liste.length > 0 && (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
      {liste.map((o) => (
        <button key={o.nom} type="button" onClick={() => onOuvrirVideo(o.videoUrl, o.nom)} style={{ ...puce(false, couleur), fontSize: 12 }}>▶ {o.nom}</button>
      ))}
    </div>
  );
  const aRegression = etapesAvant.length > 0 || !!regression;
  const blocRegression = aRegression ? (
    <div style={{ borderLeft: `3px solid ${couleur}`, paddingLeft: 10, margin: '0 0 10px' }}>
      <p style={{ fontSize: 12, color: couleur, fontWeight: 700, margin: '0 0 6px' }}>Version plus facile : l'étape d'avant</p>
      {boutonsVideo(etapesAvant)}
      {regression && <p style={{ ...texte, margin: 0 }}>{regression}</p>}
    </div>
  ) : (
    <p style={{ ...texte, fontStyle: 'italic' }}>{TEXTE_SANS_REGRESSION}</p>
  );
  const titreOutils = (t: string) => <p style={{ fontSize: 11, color: COULEURS.texteFaible, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700, margin: '4px 0 6px' }}>{t}</p>;

  switch (blocage.cause) {
    case 'douleur':
      return (
        <>
          {d.intensite === 'vive' && <p style={{ ...texte, color: '#ff9f43', fontWeight: 600 }}>{TEXTE_DOULEUR_VIVE}</p>}
          <p style={texte}>{TEXTE_DOULEUR}</p>
          {d.ancienne_blessure === 'oui' && <p style={texte}>{TEXTE_ANCIENNE_BLESSURE}{blessures ? ` Dans ton bilan : « ${blessures} ».` : ''}</p>}
          {/* Deux actions concrètes (Sylvain, 20/12/2026) : la version plus facile, ou mettre l'exercice de côté. */}
          {aRegression && blocRegression}
          <div style={{ margin: '0 0 10px' }}>
            {deCote
              ? <p style={{ ...texte, margin: 0 }}>✓ Mis de côté : il sort de ta séance aménagée. Touche un voyant de l'exercice pour le remettre.</p>
              : <button type="button" onClick={() => changerEtat(moduleId, 'pas_encore')} style={{ ...puce(false, couleur), fontSize: 12.5 }}>Mettre cet exercice de côté</button>}
          </div>
          {outilsRecup.length > 0 && <>{titreOutils('Outils de récupération')}{boutonsVideo(outilsRecup)}</>}
        </>
      );
    case 'comprehension':
      return (
        <>
          <p style={texte}>{TEXTE_COMPREHENSION}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {exercice.videoUrl && <button type="button" onClick={() => onOuvrirVideo(exercice.videoUrl, exercice.nom)} style={{ ...puce(false, couleur), fontSize: 12 }}>▶ Revoir la référence</button>}
            {onTheorie && <button type="button" onClick={onTheorie} style={{ ...puce(false, couleur), fontSize: 12 }}>Relire la théorie du niveau</button>}
          </div>
          {exercice.consigne && <p style={{ ...texte, marginTop: 10, fontSize: 12.5 }}><strong style={{ color: COULEURS.texte }}>Consigne :</strong> {exercice.consigne}</p>}
        </>
      );
    default: {
      const intro = blocage.cause === 'force' ? TEXTE_FORCE : blocage.cause === 'mobilite' ? TEXTE_MOBILITE : TEXTE_APPREHENSION;
      return (
        <>
          <p style={texte}>{intro}</p>
          {blocRegression}
          {outils.length > 0 && <>{titreOutils('Outils pour progresser')}{boutonsVideo(outils)}</>}
        </>
      );
    }
  }
}
