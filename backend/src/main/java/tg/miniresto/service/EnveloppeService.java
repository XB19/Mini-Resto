package tg.miniresto.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tg.miniresto.model.ChargeFixe;
import tg.miniresto.model.MiseDeCote;
import tg.miniresto.model.PaiementCharge;
import tg.miniresto.repo.ChargeFixeRepo;
import tg.miniresto.repo.MiseDeCoteRepo;
import tg.miniresto.repo.PaiementChargeRepo;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Enveloppes des charges fixes (règle R1).
 * Part du jour = (montant mensuel - déjà mis de côté) / jours d'ouverture restants avant l'échéance,
 * arrondie à la centaine supérieure.
 */
@Service
public class EnveloppeService {
    private final ChargeFixeRepo charges;
    private final MiseDeCoteRepo mises;
    private final PaiementChargeRepo paiements;
    private final ParamService params;

    public EnveloppeService(ChargeFixeRepo charges, MiseDeCoteRepo mises, PaiementChargeRepo paiements, ParamService params) {
        this.charges = charges;
        this.mises = mises;
        this.paiements = paiements;
        this.params = params;
    }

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

    public boolean estPayee(ChargeFixe c, LocalDate echeance) {
        return !paiements.pourEcheance(c.id, echeance).isEmpty();
    }

    /**
     * Échéance que l'enveloppe prépare au jour d : la dernière échéance passée si elle n'est pas payée
     * (enveloppe en retard), sinon la prochaine échéance non payée.
     */
    public LocalDate echeanceCible(ChargeFixe c, LocalDate d) {
        if (c.parJour()) return YearMonth.from(d).atEndOfMonth();
        LocalDate premiere = premiereEcheance(c);
        YearMonth m = YearMonth.from(d);
        LocalDate ceMois = echeanceDuMois(c, m);
        LocalDate precedente = ceMois.isBefore(d) ? ceMois : echeanceDuMois(c, m.minusMonths(1));
        if (!precedente.isBefore(premiere) && !estPayee(c, precedente)) return precedente;
        LocalDate prochaine = ceMois.isBefore(d) ? echeanceDuMois(c, m.plusMonths(1)) : ceMois;
        if (prochaine.isBefore(premiere)) prochaine = premiere;
        for (int i = 0; i < 24 && estPayee(c, prochaine); i++) {
            prochaine = echeanceDuMois(c, YearMonth.from(prochaine).plusMonths(1));
        }
        return prochaine;
    }

    /**
     * Première échéance proposée pour une nouvelle charge : la prochaine, sauf si elle tombe dans moins
     * de 10 jours (on ne pourrait pas la réunir) ; dans ce cas, celle du mois suivant.
     */
    public static LocalDate premiereEcheanceProposee(ChargeFixe c, LocalDate debut) {
        YearMonth m = YearMonth.from(debut);
        LocalDate e = echeanceDuMois(c, m);
        if (e.isBefore(debut)) e = echeanceDuMois(c, m.plusMonths(1));
        if (java.time.temporal.ChronoUnit.DAYS.between(debut, e) < 10) e = echeanceDuMois(c, YearMonth.from(e).plusMonths(1));
        return e;
    }

    public static long arrondiCentaineSup(long v) { return ((v + 99) / 100) * 100; }

    /** Calcule (sans enregistrer) la part à mettre de côté le jour d pour une charge. */
    public long calculerPart(ChargeFixe c, LocalDate d, LocalDate echeance) {
        if (c.parJour()) return params.estOuvert(d) ? c.montantMensuel : 0;
        if (echeance.isBefore(d) || !params.estOuvert(d)) return 0;
        long deja = mises.totalPourEcheanceAvant(c.id, echeance, d);
        long reste = c.montantMensuel - deja;
        if (reste <= 0) return 0;
        int jours = Math.max(1, params.joursOuvertsEntre(d, echeance));
        long part = arrondiCentaineSup((reste + jours - 1) / jours);
        return Math.min(part, reste);
    }

    /** Enregistre la part du jour pour chaque charge (uniquement pour aujourd'hui, jamais dans le passé). */
    @Transactional
    public void assurerMisesDuJour(LocalDate d) {
        if (!d.equals(Temps.aujourdhui())) return;
        for (ChargeFixe c : charges.findByActifTrueOrderByIdAsc()) {
            if (c.dateDebut != null && c.dateDebut.isAfter(d)) continue;
            if (mises.findByDateAndChargeFixeId(d, c.id).isPresent()) continue;
            LocalDate e = echeanceCible(c, d);
            long part = calculerPart(c, d, e);
            if (part <= 0) continue;
            MiseDeCote m = new MiseDeCote();
            m.date = d;
            m.chargeFixeId = c.id;
            m.montant = part;
            m.echeance = e;
            mises.save(m);
        }
    }

    /** État de toutes les enveloppes au jour d (écran « Mes enveloppes »). */
    public List<Map<String, Object>> etat(LocalDate d) {
        List<Map<String, Object>> liste = new ArrayList<>();
        for (ChargeFixe c : charges.findByActifTrueOrderByIdAsc()) liste.add(etatCharge(c, d));
        return liste;
    }

    public Map<String, Object> etatCharge(ChargeFixe c, LocalDate d) {
        if (c.parJour()) return etatEpargne(c, d);
        LocalDate e = echeanceCible(c, d);
        long reuni = mises.totalPourEcheance(c.id, e);
        long partJour = mises.findByDateAndChargeFixeId(d, c.id).map(m -> m.montant).orElse(0L);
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
        m.put("partAujourdhui", partJour);
        m.put("enRetard", enRetard);
        m.put("plein", plein);
        m.put("alerte", enRetard || (!plein && joursAvant <= 5));
        m.put("frequence", "mois");
        m.put("montant", c.montantMensuel);
        m.put("solde", reuni);
        return m;
    }

    /** Argent d'une charge par jour (épargne) pas encore déposé : tout ce qui a été mis de côté moins les dépôts. */
    public long soldeEpargne(ChargeFixe c) {
        return mises.totalCharge(c.id) - paiements.totalCharge(c.id);
    }

    /** Épargne forcée : un montant fixe chaque jour d'ouverture, qui s'accumule jusqu'au dépôt. */
    private Map<String, Object> etatEpargne(ChargeFixe c, LocalDate d) {
        YearMonth ym = YearMonth.from(d);
        long objectifMois = c.montantMensuel * params.joursOuvertsEntre(ym.atDay(1), ym.atEndOfMonth());
        long ceMois = mises.totalChargeEntre(c.id, ym.atDay(1), ym.atEndOfMonth());
        long partJour = mises.findByDateAndChargeFixeId(d, c.id).map(x -> x.montant).orElse(0L);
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
        m.put("partAujourdhui", partJour);
        m.put("enRetard", false);
        m.put("plein", ceMois >= objectifMois);
        m.put("alerte", false);
        m.put("frequence", "jour");
        m.put("montant", c.montantMensuel);
        m.put("solde", soldeEpargne(c));
        return m;
    }

    /** Argent des enveloppes non encore payées (à ne pas utiliser dans la caisse). */
    public long totalDansEnveloppes(LocalDate d) {
        long total = 0;
        for (ChargeFixe c : charges.findByActifTrueOrderByIdAsc()) {
            total += c.parJour() ? soldeEpargne(c) : mises.totalPourEcheance(c.id, echeanceCible(c, d));
        }
        return total;
    }

    /** « J'ai payé » : enregistre le paiement et remet l'enveloppe à zéro pour le mois suivant. */
    @Transactional
    public PaiementCharge payer(Long chargeId, Long montant) {
        ChargeFixe c = charges.findById(chargeId).orElseThrow(Erreur::introuvable);
        LocalDate d = Temps.aujourdhui();
        long m = montant != null ? montant : c.parJour() ? soldeEpargne(c) : c.montantMensuel;
        Erreur.verifierMontant(m);
        LocalDate e = c.parJour() ? d : echeanceCible(c, d);
        PaiementCharge p = new PaiementCharge();
        p.date = d;
        p.chargeFixeId = c.id;
        p.echeance = e;
        p.mois = YearMonth.from(e).toString();
        p.montantPaye = m;
        return paiements.save(p);
    }
}
