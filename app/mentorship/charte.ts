// Charte du Mentorat (Sylvain, 10/12/2026, d'après son ébauche) : fond nuit
// sobre avec un léger halo violet, cadres façon verre au trait métallique.
// Les symboles et les titres gardent leur couleur.
import type { CSSProperties } from 'react';

export const CLASSE_VERRE = 'mpb-cadre-flux';

export const FOND_MENTORAT =
  'radial-gradient(ellipse 90% 45% at 50% 0%, rgba(124,92,246,0.16), transparent 70%), radial-gradient(ellipse 80% 40% at 80% 100%, rgba(59,91,219,0.10), transparent 70%), #07080e';

// Surface du cadre (le trait métallique vient de CLASSE_VERRE::before).
export const CADRE_VERRE: CSSProperties = {
  border: '1px solid rgba(255,255,255,0.03)',
  background: 'linear-gradient(135deg, rgba(255,255,255,0.07), rgba(255,255,255,0) 38%), linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.015))',
  boxShadow: '0 10px 28px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.06)',
};

// Même cadre sur un fond opaque (fenêtres posées par-dessus la page).
export const CADRE_VERRE_OPAQUE: CSSProperties = {
  ...CADRE_VERRE,
  background: 'linear-gradient(135deg, rgba(255,255,255,0.07), rgba(255,255,255,0) 38%), linear-gradient(180deg, #15161f, #0e0f17)',
  boxShadow: '0 16px 44px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)',
};

export const STYLE_CHARTE = `
  .mpb-cadre-flux { position: relative; }
  .mpb-cadre-flux::before { content: ''; position: absolute; inset: -1px; border-radius: inherit; padding: 1px; pointer-events: none;
    background: linear-gradient(135deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.10) 18%, rgba(196,186,255,0.30) 42%, rgba(255,255,255,0.06) 62%, rgba(255,255,255,0.08) 80%, rgba(220,215,255,0.38) 100%);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; }
  @keyframes mpbEspaceClignote { 0%, 100% { filter: brightness(1); } 50% { filter: brightness(1.35) drop-shadow(0 0 10px var(--neon)); } }
  .mpb-espace-a-voir { animation: mpbEspaceClignote 1.8s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) { .mpb-espace-a-voir { animation: none; } }
`;
