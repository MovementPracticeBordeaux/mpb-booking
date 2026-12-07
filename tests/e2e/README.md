# Parcours élève automatisé (Mentorat)

Teste le vrai site en local, branché à une **fausse API Supabase** (aucune donnée réelle) :
nouvel élève (bilan, guide), accueil, QCM raté puis réussi, séance du jour (noter, 💪, formats,
Je bloque, mode Libre, ajout, fin de séance), arbre et fiche de niveau, vidéo de validation,
phases de l'objectif (40/90, séries, outils), branches (priorité, échauffement), admin.
Vérifie aussi les erreurs de la console et les débordements horizontaux.

```bash
node --experimental-strip-types tests/e2e/mock-supabase.mjs &      # fausse API sur :54321
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=x \
  SUPABASE_SERVICE_ROLE_KEY=x STRIPE_SECRET_KEY=sk_test_x node_modules/.bin/next dev -p 3456 &
CHROME=/usr/bin/google-chrome node tests/e2e/parcours.cjs 390      # 390 téléphone, 820 tablette, 1280 ordinateur
```

Facultatif : `tests/e2e/objectifs.json` (export de `objectifs_mentorship`, non versionné) pour les
bi-sets et régressions de la bibliothèque.
