'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import { COULEURS } from '@/lib/theme';
import { LIEUX_COURS, REPERES_CARTE, TEXTE_EXTERIEUR, TEXTE_BIENFAITS_EXTERIEUR } from '@/lib/lieux-cours';

// Carte des 4 spots de cours (OpenStreetMap, sans clé), puis la liste des
// lieux avec un lien d'itinéraire Google Maps pour chacun.
export default function CarteLieux() {
  const conteneur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let carte: import('leaflet').Map | null = null;
    let annule = false;
    import('leaflet').then((L) => {
      if (annule || !conteneur.current) return;
      carte = L.map(conteneur.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(carte);
      const points: [number, number][] = [];
      LIEUX_COURS.forEach((lieu, i) => {
        const icone = L.divIcon({
          className: '',
          html: `<div style="width:28px;height:28px;border-radius:50%;background:${lieu.couvert ? '#7C3AED' : '#FF2D78'};color:white;font:700 14px/28px sans-serif;text-align:center;border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.5)">${i + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([lieu.lat, lieu.lng], { icon: icone, title: lieu.nom })
          .addTo(carte!)
          .bindPopup(`<strong>${lieu.nom}</strong><br>${lieu.detail}<br><a href="${lieu.lienMaps}" target="_blank" rel="noopener noreferrer">Itinéraire</a>`);
        points.push([lieu.lat, lieu.lng]);
      });
      // Lieux sans numéro : abri (parapluie) et repères (petit point gris).
      REPERES_CARTE.forEach((r) => {
        const icone = r.type === 'abri'
          ? L.divIcon({ className: '', html: '<div style="width:26px;height:26px;border-radius:50%;background:#2563EB;color:white;font:15px/26px sans-serif;text-align:center;border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.5)">☂</div>', iconSize: [26, 26], iconAnchor: [13, 13] })
          : L.divIcon({ className: '', html: '<div style="width:12px;height:12px;border-radius:50%;background:#9ca3af;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,.5)"></div>', iconSize: [12, 12], iconAnchor: [6, 6] });
        L.marker([r.lat, r.lng], { icon: icone, title: r.nom })
          .addTo(carte!)
          .bindPopup(`<strong>${r.nom}</strong><br>${r.detail}<br><a href="${r.lienMaps}" target="_blank" rel="noopener noreferrer">Itinéraire</a>`);
        points.push([r.lat, r.lng]);
      });
      carte.fitBounds(points, { padding: [30, 30] });
    });
    return () => { annule = true; carte?.remove(); };
  }, []);

  return (
    <div>
      <p style={{ color: COULEURS.texteAtt, fontSize: 15, lineHeight: 1.6, margin: '0 0 16px' }}>
        🌳 {TEXTE_EXTERIEUR}
      </p>
      <p style={{ color: COULEURS.texteFaible, fontSize: 14, lineHeight: 1.6, margin: '0 0 16px' }}>
        {TEXTE_BIENFAITS_EXTERIEUR}
      </p>
      <div
        ref={conteneur}
        role="region"
        aria-label="Carte des lieux de cours"
        style={{ height: 320, borderRadius: 12, overflow: 'hidden', border: `1px solid ${COULEURS.bordure}`, background: '#1a1a1e', zIndex: 0, position: 'relative' }}
      />
      <ol style={{ listStyle: 'none', padding: 0, margin: '16px 0 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {LIEUX_COURS.map((lieu, i) => (
          <li key={lieu.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <span style={{
              width: 24, height: 24, borderRadius: '50%', flexShrink: 0, background: lieu.couvert ? '#7C3AED' : '#FF2D78',
              color: 'white', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>{i + 1}</span>
            <span style={{ fontSize: 14, lineHeight: 1.45 }}>
              <strong style={{ color: COULEURS.texte }}>{lieu.nom}</strong>
              <span style={{ color: COULEURS.texteAtt }}> — {lieu.detail} · </span>
              <a href={lieu.lienMaps} target="_blank" rel="noopener noreferrer" style={{ color: '#FF2D78' }}>Itinéraire</a>
            </span>
          </li>
        ))}
        {REPERES_CARTE.filter((r) => r.type === 'abri').map((r) => (
          <li key={r.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <span style={{
              width: 24, height: 24, borderRadius: '50%', flexShrink: 0, background: '#2563EB',
              color: 'white', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>☂</span>
            <span style={{ fontSize: 14, lineHeight: 1.45 }}>
              <strong style={{ color: COULEURS.texte }}>{r.nom}</strong>
              <span style={{ color: COULEURS.texteAtt }}> — {r.detail} · </span>
              <a href={r.lienMaps} target="_blank" rel="noopener noreferrer" style={{ color: '#FF2D78' }}>Itinéraire</a>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
