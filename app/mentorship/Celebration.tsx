'use client';

// Célébration d'un niveau validé (Sylvain, 11/12/2026) : des paillettes qui
// éclatent sur tout l'écran, et un message de félicitations. Se ferme seule
// après quelques secondes, ou d'un toucher.
import { useEffect, useRef } from 'react';
import { COULEURS, POLICE_DISPLAY } from '@/lib/theme';

const COULEURS_PAILLETTES = ['#FF00BE', '#FF2D78', '#8B5CF6', '#B9A8FF', '#FFC24B', '#FFFFFF', '#029FD6'];

// petite : badge obtenu — une carte en haut de l'écran et une salve plus
// légère, sans voile sur la page (Sylvain, 11/12/2026).
export default function Celebration({ titre, detail, onFin, petite = false, surtitre }: { titre: string; detail: string; onFin: () => void; petite?: boolean; surtitre?: string }) {
  const toile = useRef<HTMLCanvasElement | null>(null);
  const finRef = useRef(onFin);
  finRef.current = onFin;
  useEffect(() => {
    const fin = window.setTimeout(() => finRef.current(), petite ? 3600 : 5200);
    const c = toile.current;
    const calme = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!c || calme) return () => window.clearTimeout(fin);
    const ctx = c.getContext('2d');
    if (!ctx) return () => window.clearTimeout(fin);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
    type P = { x: number; y: number; vx: number; vy: number; t: number; r: number; rot: number; vr: number; couleur: string; forme: 0 | 1 | 2; vie: number };
    const ps: P[] = [];
    const salve = (x: number, y: number, n: number, force: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = force * (0.35 + Math.random() * 0.65);
        ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.35, t: 0, r: 2 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
          couleur: COULEURS_PAILLETTES[(Math.random() * COULEURS_PAILLETTES.length) | 0], forme: ((Math.random() * 3) | 0) as 0 | 1 | 2, vie: 2.6 + Math.random() * 1.6 });
      }
    };
    // Trois éclats successifs : centre, puis gauche et droite.
    let t1 = 0, t2 = 0;
    if (petite) salve(W / 2, 120, 70, 8);
    else {
      salve(W / 2, H * 0.45, 160, 13);
      t1 = window.setTimeout(() => salve(W * 0.18, H * 0.35, 110, 11), 350);
      t2 = window.setTimeout(() => salve(W * 0.82, H * 0.35, 110, 11), 650);
    }
    let dernier = performance.now(), anim = 0;
    const image = (maintenant: number) => {
      const dt = Math.min(0.05, (maintenant - dernier) / 1000); dernier = maintenant;
      ctx.clearRect(0, 0, W, H);
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.t += dt; if (p.t > p.vie) { ps.splice(i, 1); continue; }
        p.vy += 18 * dt; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.rot += p.vr;
        const alpha = Math.min(1, (p.vie - p.t) / 0.8);
        const scintille = 0.6 + 0.4 * Math.sin(p.t * 18 + p.r);
        ctx.globalAlpha = alpha * scintille;
        ctx.fillStyle = p.couleur;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.forme === 0) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        else if (p.forme === 1) { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.7, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.beginPath(); for (let k = 0; k < 4; k++) { const ang = (k * Math.PI) / 2; ctx.lineTo(Math.cos(ang) * p.r * 1.4, Math.sin(ang) * p.r * 1.4); ctx.lineTo(Math.cos(ang + Math.PI / 4) * p.r * 0.4, Math.sin(ang + Math.PI / 4) * p.r * 0.4); } ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (ps.length > 0) anim = requestAnimationFrame(image);
    };
    anim = requestAnimationFrame(image);
    return () => { window.clearTimeout(fin); window.clearTimeout(t1); window.clearTimeout(t2); cancelAnimationFrame(anim); };
  }, []);

  if (petite) return (
    <div role="status" aria-label={`${titre} : ${detail}`} onClick={onFin} style={{ position: 'fixed', inset: 0, zIndex: 85, pointerEvents: 'none' }}>
      <canvas ref={toile} aria-hidden style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none' }} />
      <div onClick={onFin} style={{ position: 'fixed', top: 84, left: '50%', transform: 'translateX(-50%)', width: 'min(340px, calc(100vw - 32px))', pointerEvents: 'auto', cursor: 'pointer',
        padding: '14px 16px', borderRadius: 16, textAlign: 'center', background: 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0) 40%), #15161f', border: '1px solid rgba(220,215,255,0.28)',
        boxShadow: '0 12px 34px rgba(0,0,0,0.55), 0 0 18px rgba(139,92,246,0.35)', animation: 'mpbBadge 0.5s cubic-bezier(.2,1.4,.4,1) both' }}>
        <style dangerouslySetInnerHTML={{ __html: '@keyframes mpbBadge { from { opacity: 0; transform: translate(-50%, -16px) scale(0.85); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }' }} />
        {surtitre && <p style={{ margin: '0 0 2px', fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#B9A8FF' }}>{surtitre}</p>}
        <p style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 22, textTransform: 'uppercase', color: COULEURS.texte }}>{titre}</p>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: COULEURS.texte, lineHeight: 1.45 }}>{detail}</p>
      </div>
    </div>
  );

  return (
    <div role="dialog" aria-label={titre} onClick={onFin}
      style={{ position: 'fixed', inset: 0, zIndex: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'rgba(7,8,14,0.82)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', cursor: 'pointer' }}>
      <canvas ref={toile} aria-hidden style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none' }} />
      <div style={{ position: 'relative', textAlign: 'center', maxWidth: 360, animation: 'mpbCelebre 0.6s cubic-bezier(.2,1.4,.4,1) both' }}>
        <style dangerouslySetInnerHTML={{ __html: '@keyframes mpbCelebre { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: scale(1); } }' }} />
        <p style={{ margin: 0, fontFamily: POLICE_DISPLAY, fontSize: 'clamp(30px, 9vw, 44px)', lineHeight: 1.05, textTransform: 'uppercase', color: COULEURS.texte, textShadow: '0 0 18px rgba(255,0,190,0.55)' }}>{titre}</p>
        <p style={{ margin: '10px 0 0', fontSize: 16, color: COULEURS.texte, lineHeight: 1.5 }}>{detail}</p>
      </div>
    </div>
  );
}
