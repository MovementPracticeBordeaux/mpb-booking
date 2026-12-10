import type { ReactNode } from 'react';
import { FOND_MENTORAT, STYLE_CHARTE } from './charte';

// Toutes les pages du Mentorat : même fond et même style de cadres.
export default function LayoutMentorat({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', background: FOND_MENTORAT }} />
      <style dangerouslySetInnerHTML={{ __html: STYLE_CHARTE }} />
      {children}
    </>
  );
}
