package tg.miniresto.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tg.miniresto.model.ChargeFixe;
import tg.miniresto.model.MiseDeCote;
import tg.miniresto.model.PaiementCharge;
import tg.miniresto.repo.ChargeFixeRepo;
import tg.miniresto.repo.MiseDeCoteRepo;
import tg.miniresto.repo.PaiementChargeRepo;
import tg.miniresto.repo.VenteRepo;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Enveloppes des charges fixes (règle R1).
 * Part du jour = (montant mensuel - déjà mis de côté) / jours d'ouverture restants avant la date à payer,
 * arrondie à la centaine supérieure. Elle n'est enregistrée que si des ventes sont notées,
 * et jamais au-delà de l'argent qui est vraiment dans la boîte.
 */
@Service
public class EnveloppeService {
    private static final LocalDate TOUJOURS = LocalDate.of(9999, 12, 31);

    private final ChargeFixeRepo charges;
    private final MiseDeCoteRepo mises;
    private final PaiementChargeRepo paiements;
    private final VenteRepo ventes;
    private final ParamService params;
    private final CaisseService caisse;

    public EnveloppeService(ChargeFixeRepo charges, MiseDeCoteRepo mises, PaiementChargeRepo paiements, VenteRepo ventes,
                            ParamService params, CaisseService caisse) {
        this.charges = charges;
        this.mises = mises;
        this.paiements = paiements;
        this.ventes = ventes;
        this.params = params;
        this.caisse = caisse;
    }

    // ---------- Dates à payer ----------

    /** Date d'échéance d'une charge pour un mois donné (le 31 devient le dernier jour du mois). */
    public static LocalDate echeanceDuMois(ChargeFixe c, YearMonth mois) {
        return mois.atDay(Math.min(Math.max(c.jourEcheance, 1), mois.lengthOfMonth()));
    }

    /** Première échéance à préparer : la première qui tombe à partir de la date de début. */
    public static LocalDate premiereEcheance(ChargeFixe c) {
        if (c.premiereEcheance != null) return c.premiereEcheance;
        LocalDate debut = c.dateDebut == null ? LocalDate.of(2000, 1, 1) : c.dateDebut;
        LocalDate e = echeanceDuMois(c, YearMonth.from(debut));
        return e.isBefore(debut) ? echeanceDuMois(c, YearMonth.from(debut).plusMonths(1)) : e;
    }

    /** L'échéance est-elle payée, d'après les paiements faits jusqu'au jour « au » ? */
    private boolean estPayee(ChargeFixe c, LocalDate echeance, LocalDate au) {
        return paiements.pourEcheance(c.id, echeance).stream().anyMatch(p -> !p.date.isAfter(au));
    }

    /** Prochaine échéance pas encore payée, à partir du jour d : c'est elle que l'enveloppe prépare. */
    private LocalDate prochaineEcheance(ChargeFixe c, LocalDate d, LocalDate au) {
        YearMonth m = YearMonth.from(d);
        if (c.parJour()) return m.atEndOfMonth();
        LocalDate e = echeanceDuMois(c, m);
        if (e.isBefore(d)) e = echeanceDuMois(c, m.plusMonths(1));
        LocalDate premiere = premiereEcheance(c);
        if (e.isBefore(premiere)) e = premiere;
        for (int i = 0; i < 24 && estPayee(c, e, au); i++) e = echeanceDuMois(c, YearMonth.from(e).plusMonths(1));
        return e;
    }

    /**
     * Échéances passées et pas encore payées au jour d, de la plus ancienne à la plus récente (12 mois au plus).
     * Elles restent affichées jusqu'au paiement, sans empêcher de préparer le mois suivant.
     */
    private List<LocalDate> echeancesEnRetard(ChargeFixe c, LocalDate d) {
        List<LocalDate> l = new ArrayList<>();
        if (c.parJour()) return l;
        LocalDate premiere = premiereEcheance(c);
        for (int i = 12; i >= 0; i--) {
            LocalDate e = echeanceDuMois(c, YearMonth.from(d).minusMonths(i));
            if (e.isBefore(d) && !e.isBefore(premiere) && !estPayee(c, e, d)) l.add(e);
        }
        return l;
    }

    /**
     * Première échéance proposée pour une nouvelle charge : la prochaine, sauf si elle tombe dans moins
     * de 10 jours (on ne pourrait pas la réunir) ; dans ce cas, celle du mois suivant.
     */
    public static LocalDate premiereEcheanceProposee(ChargeFixe c, LocalDate debut) {
        YearMonth m = YearMonth.from(debut);
        LocalDate e = echeanceDuMois(c, m);
        if (e.isBefore(debut)) e = echeanceDuMois(c, m.plusMonths(1));
        if (ChronoUnit.DAYS.between(debut, e) < 10) e = echeanceDuMois(c, YearMonth.from(e).plusMonths(1));
        return e;
    }

    // ---------- Part du jour (R1) ----------

    public static long arrondiCentaineSup(long v) { return ((v + 99) / 100) * 100; }

    /** Part à mettre de côté le jour d pour une charge, sans compter ce qui est déjà noté ce jour-là. */
    private long calculerPart(ChargeFixe c, LocalDate d, LocalDate echeance) {
        if (!params.estOuvert(d) || (c.dateDebut != null && c.dateDebut.isAfter(d))) return 0;
        if (c.parJour()) return c.montantMensuel;
        long duJour = mises.findByDateAndChargeFixeId(d, c.id)
                .filter(m -> echeance.equals(m.echeance)).map(m -> m.montant).orElse(0L);
        long reste = c.montantMensuel - (mises.totalPourEcheance(c.id, echeance) - duJour);
        if (reste <= 0) return 0;
        int jours = Math.max(1, params.joursOuvertsEntre(d, echeance));
        return Math.min(arrondiCentaineSup((reste + jours - 1) / jours), reste);
    }

    /** Part prévue aujourd'hui pour chaque charge (l'objectif, même si les ventes ne suffisent pas). */
    public Map<ChargeFixe, Long> partsPrevues(LocalDate d) {
        Map<ChargeFixe, Long> parts = new LinkedHashMap<>();
        for (ChargeFixe c : charges.findByActifTrueOrderByIdAsc()) {
            MiseDeCote m = mises.findByDateAndChargeFixeId(d, c.id).orElse(null);
            long part = figee(c, m) ? m.montant : calculerPart(c, d, prochaineEcheance(c, d, TOUJOURS));
            if (part > 0) parts.put(c, part);
        }
        return parts;
    }

    /** L'argent de cette mise de côté a déjà servi à payer la charge : on n'y touche plus. */
    private boolean figee(ChargeFixe c, MiseDeCote m) {
        return m != null && !c.parJour() && estPayee(c, m.echeance, TOUJOURS);
    }

    /**
     * Met à jour l'argent mis de côté au jour d d'après ce qui est noté.
     * Pour un jour passé, une part déjà mise de côté n'est jamais réduite tant que l'argent est là.
     */
    @Transactional
    public void recalculer(LocalDate d) {
        LocalDate auj = Temps.aujourdhui();
        if (d.isAfter(auj)) return;
        boolean ventesNotees = ventes.totalEncaisse(d, d) > 0;

        List<ChargeFixe> actives = charges.findByActifTrueOrderByIdAsc();
        List<ChargeFixe> aFaire = new ArrayList<>();
        long dejaCompte = 0; // ce que les enveloppes contiennent ce jour-là à cause des lignes qu'on va refaire
        for (ChargeFixe c : actives) {
            MiseDeCote m = mises.findByDateAndChargeFixeId(d, c.id).orElse(null);
            if (figee(c, m)) continue;
            aFaire.add(c);
            if (m != null) dejaCompte += m.montant;
        }
        long libre = caisse.reelle(d) - totalDansEnveloppes(d) + dejaCompte;
        if (!d.equals(auj)) libre = Math.min(libre, caisse.reelle(auj) - totalDansEnveloppes(auj) + dejaCompte);

        for (ChargeFixe c : aFaire) {
            LocalDate e = prochaineEcheance(c, d, TOUJOURS);
            MiseDeCote m = mises.findByDateAndChargeFixeId(d, c.id).orElse(null);
            long voulu = calculerPart(c, d, e);
            if (!d.equals(auj) && m != null) {
                voulu = Math.max(voulu, m.montant);
                e = m.echeance;
            }
            long part = ventesNotees ? Math.max(0, Math.min(voulu, libre)) : 0;
            libre -= part;
            if (part == 0) {
                if (m != null) mises.delete(m);
                continue;
            }
            if (m == null) m = new MiseDeCote();
            m.date = d;
            m.chargeFixeId = c.id;
            m.montant = part;
            m.echeance = e;
            mises.save(m);
        }
    }

    // ---------- État des enveloppes ----------

    /** Une carte par paiement en retard, puis une carte pour ce que l'enveloppe prépare. */
    public List<Map<String, Object>> etat(LocalDate d) {
        List<Map<String, Object>> liste = new ArrayList<>();
        for (ChargeFixe c : charges.findAllByOrderByIdAsc()) {
            if (c.parJour()) {
                if (c.actif || soldeEpargne(c, d) != 0) liste.add(etatEpargne(c, d));
                continue;
            }
            for (LocalDate e : echeancesEnRetard(c, d)) {
                if (c.actif || reuni(c, e, d) > 0) liste.add(etatCharge(c, e, d));
            }
            LocalDate e = prochaineEcheance(c, d, d);
            if (c.actif || reuni(c, e, d) > 0) liste.add(etatCharge(c, e, d));
        }
        return liste;
    }

    private long reuni(ChargeFixe c, LocalDate echeance, LocalDate d) {
        return mises.jusqua(c.id, d).stream().filter(m -> echeance.equals(m.echeance)).mapToLong(m -> m.montant).sum();
    }

    private long partDuJour(ChargeFixe c, LocalDate echeance, LocalDate d) {
        return mises.findByDateAndChargeFixeId(d, c.id)
                .filter(m -> c.parJour() || echeance.equals(m.echeance)).map(m -> m.montant).orElse(0L);
    }

    private Map<String, Object> etatCharge(ChargeFixe c, LocalDate e, LocalDate d) {
        long reuni = reuni(c, e, d);
        long joursAvant = ChronoUnit.DAYS.between(d, e);
        boolean enRetard = e.isBefore(d);
        boolean plein = reuni >= c.montantMensuel;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("chargeId", c.id);
        m.put("nom", c.nom);
        m.put("icone", c.icone);
        m.put("objectif", c.montantMensuel);
        m.put("reuni", reuni);
        m.put("manque", Math.max(0, c.montantMensuel - reuni));
        m.put("echeance", e);
        m.put("joursAvantEcheance", joursAvant);
        m.put("joursOuvertsRestants", enRetard ? 0 : params.joursOuvertsEntre(d, e));
        m.put("partAujourdhui", partDuJour(c, e, d));
        m.put("enRetard", enRetard);
        m.put("plein", plein);
        m.put("alerte", enRetard || (!plein && joursAvant <= 5));
        m.put("frequence", "mois");
        m.put("montant", c.montantMensuel);
        m.put("solde", reuni);
        return m;
    }

    /** Épargne pas encore déposée au jour d : tout ce qui a été mis de côté moins les dépôts. */
    public long soldeEpargne(ChargeFixe c, LocalDate d) {
        return mises.jusqua(c.id, d).stream().mapToLong(m -> m.montant).sum()
                - paiements.jusqua(c.id, d).stream().mapToLong(p -> p.montantPaye).sum();
    }

    /** Épargne : un montant fixe chaque jour d'ouverture, qui s'accumule jusqu'au dépôt. */
    private Map<String, Object> etatEpargne(ChargeFixe c, LocalDate d) {
        YearMonth ym = YearMonth.from(d);
        long objectifMois = c.montantMensuel * params.joursOuvertsEntre(ym.atDay(1), ym.atEndOfMonth());
        long ceMois = mises.totalChargeEntre(c.id, ym.atDay(1), d);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("chargeId", c.id);
        m.put("nom", c.nom);
        m.put("icone", c.icone);
        m.put("objectif", objectifMois);
        m.put("reuni", ceMois);
        m.put("manque", Math.max(0, objectifMois - ceMois));
        m.put("echeance", ym.atEndOfMonth());
        m.put("joursAvantEcheance", ChronoUnit.DAYS.between(d, ym.atEndOfMonth()));
        m.put("joursOuvertsRestants", params.joursOuvertsEntre(d, ym.atEndOfMonth()));
        m.put("partAujourdhui", partDuJour(c, ym.atEndOfMonth(), d));
        m.put("enRetard", false);
        m.put("plein", ceMois >= objectifMois);
        m.put("alerte", false);
        m.put("frequence", "jour");
        m.put("montant", c.montantMensuel);
        m.put("solde", soldeEpargne(c, d));
        return m;
    }

    /** Argent des enveloppes au jour d : mis de côté et pas encore utilisé pour payer. */
    public long totalDansEnveloppes(LocalDate d) {
        long total = 0;
        for (ChargeFixe c : charges.findAllByOrderByIdAsc()) {
            if (c.parJour()) { total += soldeEpargne(c, d); continue; }
            Map<LocalDate, Boolean> payees = new HashMap<>();
            for (MiseDeCote m : mises.jusqua(c.id, d)) {
                if (!payees.computeIfAbsent(m.echeance, e -> estPayee(c, e, d))) total += m.montant;
            }
        }
        return total;
    }

    // ---------- Paiements ----------

    /** « J'ai payé » : enregistre le paiement de cette échéance (la plus ancienne si elle n'est pas précisée). */
    @Transactional
    public PaiementCharge payer(Long chargeId, Long montant, LocalDate echeance) {
        ChargeFixe c = charges.findById(chargeId).orElseThrow(Erreur::introuvable);
        LocalDate d = Temps.aujourdhui();
        LocalDate e = d;
        long m;
        if (c.parJour()) {
            long solde = soldeEpargne(c, d);
            m = montant != null ? montant : solde;
            if (m > solde) throw Erreur.invalide("Il n'y a que " + Fcfa.f(Math.max(0, solde)) + " d'épargne à déposer.");
        } else {
            List<LocalDate> retards = echeancesEnRetard(c, d);
            e = echeance != null ? echeance : retards.isEmpty() ? prochaineEcheance(c, d, d) : retards.get(0);
            if (estPayee(c, e, TOUJOURS)) throw Erreur.invalide("C'est déjà payé pour cette date.");
            m = montant != null ? montant : c.montantMensuel;
        }
        Erreur.verifierMontant(m);
        PaiementCharge p = new PaiementCharge();
        p.date = d;
        p.chargeFixeId = c.id;
        p.echeance = e;
        p.mois = YearMonth.from(e).toString();
        p.montantPaye = m;
        return paiements.save(p);
    }

    /**
     * Argent ajouté (ou économisé, si négatif) pour payer les charges d'une période :
     * montant payé moins ce qui était dans l'enveloppe. Sans lui, les bilans oublieraient cette différence.
     */
    public long complements(LocalDate debut, LocalDate fin) {
        Map<Long, ChargeFixe> parId = new HashMap<>();
        for (ChargeFixe c : charges.findAllByOrderByIdAsc()) parId.put(c.id, c);
        long total = 0;
        for (PaiementCharge p : paiements.entre(debut, fin)) {
            ChargeFixe c = parId.get(p.chargeFixeId);
            if (c != null && c.parJour()) continue; // un dépôt d'épargne déplace l'argent, il ne coûte rien
            total += p.montantPaye - mises.totalPourEcheance(p.chargeFixeId, p.echeance);
        }
        return total;
    }
}
