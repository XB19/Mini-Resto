package tg.miniresto.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tg.miniresto.model.*;
import tg.miniresto.repo.*;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

/** Règles de calcul R2 à R5. */
@Service
public class BilanService {
    private final VenteRepo ventes;
    private final DepenseRepo depenses;
    private final MiseDeCoteRepo mises;
    private final PaiementChargeRepo paiements;
    private final RetraitMaisonRepo retraits;
    private final ChargeFixeRepo charges;
    private final CategorieRepo categories;
    private final PlatRepo plats;
    private final ParamService params;
    private final EnveloppeService enveloppes;
    private final CaisseService caisses;
    private final ComptageRepo comptages;

    public BilanService(VenteRepo ventes, DepenseRepo depenses, MiseDeCoteRepo mises, PaiementChargeRepo paiements,
                        RetraitMaisonRepo retraits, ChargeFixeRepo charges, CategorieRepo categories, PlatRepo plats,
                        ParamService params, EnveloppeService enveloppes, CaisseService caisses, ComptageRepo comptages) {
        this.ventes = ventes;
        this.depenses = depenses;
        this.mises = mises;
        this.paiements = paiements;
        this.retraits = retraits;
        this.charges = charges;
        this.categories = categories;
        this.plats = plats;
        this.params = params;
        this.enveloppes = enveloppes;
        this.caisses = caisses;
        this.comptages = comptages;
    }

    /** R4 — Caisse attendue à la fin du jour d. */
    public Map<String, Object> caisse(LocalDate d) {
        long reelle = caisses.reelle(d);
        long env = enveloppes.totalDansEnveloppes(d);
        Comptage c = comptages.findByDate(d).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("attendue", caisses.attendue(d));
        m.put("reelle", reelle);
        m.put("dansEnveloppes", env);
        m.put("utilisable", reelle - env);
        m.put("compte", c == null ? null : c.montant);
        m.put("ecart", c == null ? null : c.ecart);
        return m;
    }

    /** R2 — Bilan du jour. */
    @Transactional
    public Map<String, Object> jour(LocalDate d) {
        if (d.equals(Temps.aujourdhui())) enveloppes.recalculer(d);
        long v = ventes.totalEncaisse(d, d);
        long dep = depenses.total(d, d);
        long mis = mises.total(d, d);
        long complement = enveloppes.complements(d, d);
        Map<Long, String> nomsCharges = charges.findAll().stream().collect(Collectors.toMap(c -> c.id, c -> c.nom));
        List<Map<String, Object>> detailMises = new ArrayList<>();
        for (MiseDeCote m : mises.findByDate(d)) {
            detailMises.add(Map.of("charge", nomsCharges.getOrDefault(m.chargeFixeId, "?"), "montant", m.montant));
        }
        // Aujourd'hui, l'objectif reste la part entière, même si les ventes n'ont pas suffi à la mettre de côté.
        List<Map<String, Object>> detailPrevu = new ArrayList<>(detailMises);
        long partPrevue = mis;
        if (d.equals(Temps.aujourdhui())) {
            Map<ChargeFixe, Long> parts = enveloppes.partsPrevues(d);
            partPrevue = parts.values().stream().mapToLong(Long::longValue).sum();
            detailPrevu.clear();
            parts.forEach((c, part) -> detailPrevu.add(Map.of("charge", c.nom, "montant", part)));
        }
        long creditsDuJour = ventes.duJour(d).stream()
                .filter(x -> Vente.CREDIT.equals(x.statut) && d.equals(x.date)).mapToLong(x -> x.montant).sum();
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("date", d);
        r.put("ouvert", params.estOuvert(d));
        r.put("ventes", v);
        r.put("depenses", dep);
        r.put("misDeCote", mis);
        r.put("complement", complement);
        r.put("partPrevue", partPrevue);
        r.put("detailPrevu", detailPrevu);
        r.put("manqueCharges", Math.max(0, partPrevue - mis));
        r.put("gagne", v - dep - mis - complement);
        // Minimum à vendre pour couvrir les achats du jour et la part des charges fixes.
        r.put("seuil", dep + partPrevue);
        r.put("detailMises", detailMises);
        r.put("ventesACredit", creditsDuJour);
        r.put("retraits", retraits.total(d, d));
        r.put("chargesPayees", paiements.entre(d, d).stream().mapToLong(p -> p.montantPaye).sum());
        r.put("depensesParCategorie", parCategorie(d, d));
        r.put("caisse", caisse(d));
        return r;
    }

    private List<Map<String, Object>> parCategorie(LocalDate debut, LocalDate fin) {
        Map<Long, Categorie> cats = categories.findAll().stream().collect(Collectors.toMap(c -> c.id, c -> c));
        Map<Long, Long> totaux = new LinkedHashMap<>();
        for (Depense dp : depenses.entre(debut, fin)) totaux.merge(dp.categorieId, dp.montant, Long::sum);
        List<Map<String, Object>> l = new ArrayList<>();
        totaux.entrySet().stream().sorted((a, b) -> Long.compare(b.getValue(), a.getValue())).forEach(e -> {
            Categorie c = cats.get(e.getKey());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("categorie", c == null ? "Autre" : c.nom);
            m.put("icone", c == null ? "carton" : c.icone);
            m.put("montant", e.getValue());
            l.add(m);
        });
        return l;
    }

    /** R5 — Évolution en % arrondie à l'unité (null si la période précédente est vide). */
    static Integer evolution(long actuel, long precedent) {
        if (precedent == 0) return null;
        return (int) Math.round((actuel - precedent) * 100.0 / Math.abs(precedent));
    }

    /** Bornes d'une période : type = jour | semaine | mois. */
    public static LocalDate[] bornes(String type, LocalDate ref) {
        return switch (type) {
            case "semaine" -> {
                LocalDate lundi = ref.with(DayOfWeek.MONDAY);
                yield new LocalDate[]{lundi, lundi.plusDays(6)};
            }
            case "mois" -> {
                YearMonth ym = YearMonth.from(ref);
                yield new LocalDate[]{ym.atDay(1), ym.atEndOfMonth()};
            }
            default -> new LocalDate[]{ref, ref};
        };
    }

    public static LocalDate precedente(String type, LocalDate ref) {
        return switch (type) {
            case "semaine" -> ref.minusWeeks(1);
            case "mois" -> ref.minusMonths(1);
            default -> ref.minusDays(1);
        };
    }

    /** R3 — Détail des charges à payer dans le mois, avec manques et écarts de facture. */
    private Map<String, Object> chargesDuMois(YearMonth ym) {
        LocalDate auj = Temps.aujourdhui();
        List<Map<String, Object>> lignes = new ArrayList<>();
        List<String> messages = new ArrayList<>();
        for (ChargeFixe c : charges.findAllByOrderByIdAsc()) {
            if (c.parJour()) {
                // Épargne forcée : on compte ce qui a vraiment été mis de côté pendant le mois.
                long mis = mises.totalChargeEntre(c.id, ym.atDay(1), ym.atEndOfMonth());
                if (!c.actif && mis == 0) continue;
                long prevu = c.montantMensuel * params.joursOuvertsEntre(ym.atDay(1), ym.atEndOfMonth());
                Map<String, Object> l = new LinkedHashMap<>();
                l.put("charge", c.nom);
                l.put("icone", c.icone);
                l.put("echeance", ym.atEndOfMonth());
                l.put("prevu", prevu);
                l.put("paye", null);
                l.put("reuni", mis);
                l.put("frequence", "jour");
                lignes.add(l);
                continue;
            }
            LocalDate e = EnveloppeService.echeanceDuMois(c, ym);
            if (e.isBefore(EnveloppeService.premiereEcheance(c))) continue;
            List<PaiementCharge> ps = paiements.pourEcheance(c.id, e);
            if (!c.actif && ps.isEmpty()) continue;
            long paye = ps.stream().mapToLong(p -> p.montantPaye).sum();
            long reuni = mises.totalPourEcheance(c.id, e);
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("charge", c.nom);
            l.put("icone", c.icone);
            l.put("echeance", e);
            l.put("prevu", c.montantMensuel);
            l.put("paye", ps.isEmpty() ? null : paye);
            l.put("reuni", reuni);
            lignes.add(l);
            if (!ps.isEmpty() && paye != c.montantMensuel) {
                long diff = paye - c.montantMensuel;
                messages.add(c.nom + " : facture de " + Fcfa.f(paye) + " au lieu de " + Fcfa.f(c.montantMensuel)
                        + (diff > 0 ? " (" + Fcfa.f(diff) + " de plus)" : " (" + Fcfa.f(-diff) + " de moins)"));
            }
            if (ps.isEmpty() && !e.isAfter(auj) && reuni < c.montantMensuel) {
                messages.add("Il manque " + Fcfa.f(c.montantMensuel - reuni) + " pour " + c.nom.toLowerCase(Locale.FRENCH)
                        + " (à payer le " + Fcfa.date(e) + ")");
            }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("lignes", lignes);
        m.put("messages", messages);
        return m;
    }

    /**
     * Résultat seul d'une période (pour les comparaisons).
     * Même calcul pour un jour, une semaine ou un mois : le mois est donc toujours la somme de ses jours.
     */
    private long[] totaux(LocalDate debut, LocalDate fin) {
        long v = ventes.totalEncaisse(debut, fin);
        long dep = depenses.total(debut, fin);
        long ch = mises.total(debut, fin) + enveloppes.complements(debut, fin);
        return new long[]{v, dep, ch, v - dep - ch};
    }

    /** F5 — Bilan d'une semaine ou d'un mois (ou d'un jour). */
    @Transactional
    public Map<String, Object> periode(String type, LocalDate ref) {
        enveloppes.recalculer(Temps.aujourdhui());
        LocalDate[] b = bornes(type, ref);
        LocalDate debut = b[0], fin = b[1];
        long v = ventes.totalEncaisse(debut, fin);
        long dep = depenses.total(debut, fin);
        long mis = mises.total(debut, fin);
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("type", type);
        r.put("debut", debut);
        r.put("fin", fin);
        r.put("ventes", v);
        r.put("depenses", dep);
        r.put("misDeCote", mis);
        r.put("depensesParCategorie", parCategorie(debut, fin));
        r.put("retraits", retraits.total(debut, fin));

        if ("mois".equals(type)) r.put("charges", chargesDuMois(YearMonth.from(debut)));
        long complement = enveloppes.complements(debut, fin);
        long chargesFixes = mis + complement;
        r.put("complement", complement);
        r.put("chargesFixes", chargesFixes);
        long benefice = v - dep - chargesFixes;
        r.put("benefice", benefice);

        // Comparaison avec la période précédente
        LocalDate[] bp = bornes(type, precedente(type, ref));
        long[] prec = totaux(bp[0], bp[1]);
        Map<String, Object> comp = new LinkedHashMap<>();
        comp.put("ventesPrecedentes", prec[0]);
        comp.put("beneficePrecedent", prec[3]);
        comp.put("evolutionVentes", evolution(v, prec[0]));
        comp.put("evolutionBenefice", evolution(benefice, prec[3]));
        r.put("comparaison", comp);

        // Série jour par jour (graphique)
        Map<LocalDate, long[]> parJour = new TreeMap<>();
        for (LocalDate d = debut; !d.isAfter(fin); d = d.plusDays(1)) parJour.put(d, new long[2]);
        List<Vente> lv = ventes.encaisseesEntre(debut, fin);
        for (Vente x : lv) parJour.get(x.dateEncaissement)[0] += x.montant;
        for (Depense x : depenses.entre(debut, fin)) parJour.get(x.date)[1] += x.montant;
        List<Map<String, Object>> serie = new ArrayList<>();
        parJour.forEach((d, t) -> {
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("date", d);
            p.put("ventes", t[0]);
            p.put("depenses", t[1]);
            serie.add(p);
        });
        r.put("serie", serie);

        // Meilleur jour, jour le plus faible, moyenne (R5)
        List<Map.Entry<LocalDate, long[]>> avecVentes = parJour.entrySet().stream().filter(e -> e.getValue()[0] > 0).toList();
        avecVentes.stream().max(Comparator.comparingLong(e -> e.getValue()[0]))
                .ifPresent(e -> r.put("meilleurJour", Map.of("date", e.getKey(), "ventes", e.getValue()[0])));
        avecVentes.stream().min(Comparator.comparingLong(e -> e.getValue()[0]))
                .ifPresent(e -> r.put("jourFaible", Map.of("date", e.getKey(), "ventes", e.getValue()[0])));
        r.put("joursAvecVentes", avecVentes.size());
        r.put("moyenneParJour", avecVentes.isEmpty() ? 0 : Math.round((double) v / avecVentes.size()));

        // Plats les plus vendus (mode détaillé)
        Map<Long, Plat> mp = plats.findAll().stream().collect(Collectors.toMap(p -> p.id, p -> p));
        Map<Long, long[]> parPlat = new HashMap<>();
        for (Vente x : lv) if (x.platId != null) {
            long[] t = parPlat.computeIfAbsent(x.platId, k -> new long[2]);
            t[0]++;
            t[1] += x.montant;
        }
        List<Map<String, Object>> top = new ArrayList<>();
        parPlat.entrySet().stream().sorted((a, bb) -> Long.compare(bb.getValue()[0], a.getValue()[0])).forEach(e -> {
            Plat p = mp.get(e.getKey());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("plat", p == null ? "?" : p.nom);
            m.put("icone", p == null ? "couverts" : p.icone);
            m.put("nombre", e.getValue()[0]);
            m.put("montant", e.getValue()[1]);
            top.add(m);
        });
        r.put("platsLesPlusVendus", top);

        r.put("creditsEnCours", ventes.totalCredits());
        r.put("enveloppes", enveloppes.etat(fin.isAfter(Temps.aujourdhui()) ? Temps.aujourdhui() : fin));
        r.put("caisse", caisse(fin.isAfter(Temps.aujourdhui()) ? Temps.aujourdhui() : fin));
        return r;
    }
}
