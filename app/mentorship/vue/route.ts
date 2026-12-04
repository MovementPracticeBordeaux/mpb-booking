import { NextResponse, type NextRequest } from 'next/server';

// Bascule de Sylvain entre la vue admin et le mode élève du Mentorat (pour
// tester le parcours : envoi de vidéo, QCM…). Le choix est gardé dans un
// cookie pour survivre aux redirections après un envoi. La page vérifie le
// rôle admin : ce cookie ne donne aucun droit à un élève.
export function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('mode') === 'eleve' ? 'eleve' : 'admin';
  const res = NextResponse.redirect(new URL('/mentorship', req.url));
  if (mode === 'eleve') res.cookies.set('mentorat_vue', 'eleve', { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30 });
  else res.cookies.delete('mentorat_vue');
  return res;
}
