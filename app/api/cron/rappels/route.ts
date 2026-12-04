import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-server';
import { envoyerEmail } from '@/lib/resend';
import { envoyerPushAEleve } from '@/lib/push';
import { degelerAbonnement } from '@/lib/degel';
import { alerterAdmin } from '@/lib/alerte-admin';
import { envoyerRecapsHebdo, estDimancheAParis } from '@/lib/mentorship-recap';
import { aujourdhuiParis, ajouterJoursISO } from '@/lib/dates-paris';
import { BUCKET_VIDEOS, PREFIXE_STOCKAGE, JOURS_CONSERVATION_APRES_AVIS, estVideoStockee, cheminVideo } from '@/lib/video-stockee';

// Appelée automatiquement une fois par jour par Vercel Cron (voir vercel.json).
// Envoie un email de rappel à chaque élève ayant un cours réservé le lendemain.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  // Sans secret configuré, l'en-tête attendu serait 'Bearer undefined' :
  // n'importe qui pourrait déclencher la tâche en l'envoyant.
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  try {
    const admin = supabaseAdmin();

    // Mentorat : suppression des vidéos filmées sur le site 30 jours après le
    // retour de Sylvain (validée ou à retravailler), pour rester sous 1 Go de
    // stockage. Le résultat et le commentaire restent ; seul le fichier part.
    let videosSupprimees = 0;
    try {
      const limite = new Date(Date.now() - JOURS_CONSERVATION_APRES_AVIS * 86400000).toISOString();
      const { data: aNettoyer } = await admin.from('mentorship_progression')
        .select('eleve_id, module_id, video_url, premiere_video_url')
        .is('video_supprimee_le', null)
        .in('statut', ['acquis', 'refuse'])
        .lt('reviewed_at', limite)
        .or(`video_url.like.${PREFIXE_STOCKAGE}%,premiere_video_url.like.${PREFIXE_STOCKAGE}%`)
        .limit(200);
      for (const l of aNettoyer ?? []) {
        const chemins = [...new Set([l.video_url, l.premiere_video_url].filter(estVideoStockee).map(cheminVideo))];
        if (chemins.length > 0) await admin.storage.from(BUCKET_VIDEOS).remove(chemins);
        await admin.from('mentorship_progression').update({ video_supprimee_le: new Date().toISOString() }).eq('eleve_id', l.eleve_id).eq('module_id', l.module_id);
        videosSupprimees += chemins.length;
      }
    } catch {
      // non bloquant : on réessaiera demain
    }

    // Dégel automatique des abonnements dont la date de reprise prévue est
    // atteinte (planifiée depuis l'admin lors du gel). Fait en premier,
    // avant les rappels, pour rester indépendant en cas d'échec des
    // rappels eux-mêmes. Un élève peut avoir plusieurs abonnements gelés
    // en parallèle (ex. planning ET coaching) — chacun est dégelé
    // indépendamment.
    const aujourdhui = aujourdhuiParis();
    const { data: aDegeler } = await admin
      .from('abonnements')
      .select('id')
      .eq('gele', true)
      .not('date_fin_gel_prevue', 'is', null)
      .lte('date_fin_gel_prevue', aujourdhui);

    let degeles = 0;
    for (const abo of aDegeler ?? []) {
      const resultat = await degelerAbonnement(abo.id);
      if (resultat.ok) degeles++;
    }

    // Formules rachetées en attente : bascule quand l'actuelle est terminée.
    const { data: enAttente } = await admin.from('abonnements').select('eleve_id, categorie').eq('en_attente', true);
    for (const f of enAttente ?? []) {
      try { await admin.rpc('activer_formule_suivante', { p_eleve_id: f.eleve_id, p_categorie: f.categorie }); } catch {}
    }

    // Suppression automatique des comptes créés il y a plus de 7 jours et
    // n'ayant JAMAIS eu ni abonnement ni paiement (spam, curieux jamais
    // revenus...) — sans ça, la liste des élèves devient interminable avec
    // le temps. Un compte ayant déjà eu un abonnement ou un paiement, même
    // expiré/inactif aujourd'hui, n'est JAMAIS supprimé automatiquement
    // (garde l'historique commercial/comptable, archivable/filtrable
    // depuis /admin/eleves plutôt que supprimé).
    const NB_JOURS_AVANT_SUPPRESSION = 7;
    let comptesSupprimes = 0;
    try {
      const seuil = new Date();
      seuil.setDate(seuil.getDate() - NB_JOURS_AVANT_SUPPRESSION);

      const { data: profilsAnciens } = await admin
        .from('profiles')
        .select('id, created_at')
        .lt('created_at', seuil.toISOString())
        // Comptes "invités" : conservés volontairement par l'admin.
        .eq('invite', false);

      if (profilsAnciens && profilsAnciens.length > 0) {
        const ids = profilsAnciens.map((p) => p.id);
        const { data: abosExistants } = await admin.from('abonnements').select('eleve_id').in('eleve_id', ids);
        const { data: paiementsExistants } = await admin.from('paiements').select('eleve_id').in('eleve_id', ids);
        // Un contact qui a reçu une facture manuelle (intervention à
        // l'extérieur, prestation ponctuelle...) doit être épargné même
        // s'il n'a jamais pris de formule classique — découvert le
        // 30/08/2026 : Anne Laudoyer (Le Bivouac) supprimée par erreur
        // lors d'un nettoyage manuel avant ce correctif, sans impact réel
        // car sa facture ne dépend pas de son compte (page publique par
        // id), mais son compte de connexion avait bien été perdu.
        const { data: emailsAncienProfils } = await admin.from('profiles').select('id, email').in('id', ids);
        const { data: emailsFactures } = await admin.from('factures_manuelles').select('email_client');
        const emailsFacturesSet = new Set((emailsFactures ?? []).map((f) => f.email_client?.toLowerCase()).filter(Boolean));
        const idsAvecFacture = new Set(
          (emailsAncienProfils ?? []).filter((p) => p.email && emailsFacturesSet.has(p.email.toLowerCase())).map((p) => p.id)
        );
        const idsAvecHistorique = new Set([
          ...(abosExistants ?? []).map((a) => a.eleve_id),
          ...(paiementsExistants ?? []).map((p) => p.eleve_id),
          ...idsAvecFacture,
        ]);

        for (const profil of profilsAnciens) {
          if (idsAvecHistorique.has(profil.id)) continue;
          // Supprime le compte auth (cascade automatiquement vers profiles
          // et toute donnée liée par clé étrangère) plutôt qu'un simple
          // delete sur profiles, pour ne laisser aucun compte orphelin.
          const { error: erreurSuppression } = await admin.auth.admin.deleteUser(profil.id);
          if (!erreurSuppression) comptesSupprimes++;
        }
      }
    } catch (e: any) {
      await alerterAdmin(
        'Le nettoyage des comptes fantômes a échoué',
        `Erreur : ${e?.message ?? 'inconnue'}. Aucun compte n'a été supprimé cette fois, à vérifier.`
      );
    }

    // "Demain" à Paris (le serveur est en UTC).
    const demainStr = ajouterJoursISO(aujourdhuiParis(), 1);

    const { data: reservations, error } = await admin
      .from('reservations')
      .select('*, cours(discipline, heure_debut, heure_fin, lieu), profiles(email, notif_email_rappel)')
      .eq('date_seance', demainStr)
      .eq('statut', 'confirmee');

    if (error) {
      await alerterAdmin(
        'Les rappels de cours n\'ont pas pu être envoyés',
        `Impossible de récupérer les réservations de demain : ${error.message}`
      );
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Regroupe par élève : s'il a plusieurs cours demain, un seul email et
    // une seule notification push, listant tous les créneaux — plutôt
    // qu'un rappel séparé par cours, redondant et un peu spammy.
    type CoursDuLendemain = { discipline: string; heureDebut: string; heureFin: string; lieu: string | null };
    const parEleve = new Map<string, { email: string | null; notifEmailActive: boolean; cours: CoursDuLendemain[] }>();

    for (const r of reservations ?? []) {
      const eleveId = (r as any).eleve_id as string;
      const cours = (r as any).cours;
      if (!cours) continue;
      const entree = parEleve.get(eleveId) ?? {
        email: (r as any).profiles?.email ?? null,
        notifEmailActive: (r as any).profiles?.notif_email_rappel !== false,
        cours: [] as CoursDuLendemain[],
      };
      entree.cours.push({
        discipline: cours.discipline,
        heureDebut: cours.heure_debut.slice(0, 5),
        heureFin: cours.heure_fin.slice(0, 5),
        lieu: cours.lieu ?? null,
      });
      parEleve.set(eleveId, entree);
    }

    let envoyes = 0;
    let echecs = 0;

    for (const [eleveId, { email, notifEmailActive, cours }] of parEleve) {
      // Ordre chronologique, au cas où la requête ne les aurait pas rendus
      // triés (aucune garantie sans ORDER BY explicite sur la jointure).
      cours.sort((a, b) => a.heureDebut.localeCompare(b.heureDebut));

      const listeHtml = cours
        .map((c) => `<li><strong>${c.discipline}</strong>, ${c.heureDebut} à ${c.heureFin}${c.lieu ? ` (${c.lieu})` : ''}</li>`)
        .join('');
      const sujet = cours.length > 1
        ? `Rappel : tes ${cours.length} cours demain`
        : `Rappel : ton cours de ${cours[0].discipline} demain`;

      if (email && notifEmailActive) {
        try {
          await envoyerEmail(
            email,
            sujet,
            `<p>Bonjour,</p>
             <p>Petit rappel, tu es inscrit·e ${cours.length > 1 ? 'aux cours suivants' : 'au cours suivant'} demain :</p>
             <ul>${listeHtml}</ul>
             <p>À demain !</p>`
          );
          envoyes++;
        } catch {
          echecs++;
        }
      }
      // La notification push est un bonus best-effort : un échec ici (élève
      // non abonné, endpoint expiré...) ne doit jamais faire échouer le
      // rappel email, qui reste le canal principal.
      try {
        const corps = cours.length > 1
          ? cours.map((c) => `${c.discipline} ${c.heureDebut}-${c.heureFin}`).join(' · ')
          : `${cours[0].heureDebut} - ${cours[0].heureFin}${cours[0].lieu ? ` · ${cours[0].lieu}` : ''}`;
        await envoyerPushAEleve(
          eleveId,
          cours.length > 1 ? `${cours.length} cours demain` : `Cours de ${cours[0].discipline} demain`,
          corps,
          '/planning',
          'rappel'
        );
      } catch {}
    }

    if (echecs > 0) {
      await alerterAdmin(
        `${echecs} email(s) de rappel non envoyé(s)`,
        `Sur ${parEleve.size} élève(s) à prévenir aujourd'hui, ${echecs} envoi(s) ont échoué et ${envoyes} sont bien partis. Vérifie la configuration Resend si ça se reproduit.`
      );
    }

    // Récap hebdomadaire du Mentorat, le dimanche soir. Indépendant du reste :
    // un échec ici ne doit pas faire échouer les rappels de cours.
    let recapsMentorat = 0;
    try {
      if (estDimancheAParis(new Date())) {
        const r = await envoyerRecapsHebdo(new Date());
        recapsMentorat = r.envoyes;
        if (r.echecs > 0) await alerterAdmin(`${r.echecs} récap(s) Mentorat non envoyé(s)`, `${r.envoyes} récap(s) hebdomadaire(s) sont bien partis, ${r.echecs} ont échoué.`);
      }
    } catch {
      // non bloquant
    }

    return NextResponse.json({ envoyes, echecs, eleves: parEleve.size, reservations: (reservations ?? []).length, degeles, comptesSupprimes, recapsMentorat, videosSupprimees });
  } catch (e: any) {
    await alerterAdmin(
      'Le cron des rappels a planté',
      `Erreur inattendue : ${e?.message ?? 'inconnue'}. Vérifie les logs Vercel pour ce cron.`
    );
    return NextResponse.json({ error: e?.message ?? 'Erreur inconnue' }, { status: 500 });
  }
}
