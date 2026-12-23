package tg.miniresto.web;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tg.miniresto.model.Categorie;
import tg.miniresto.model.Comptage;
import tg.miniresto.model.Depense;
import tg.miniresto.model.Vente;
import tg.miniresto.repo.CategorieRepo;
import tg.miniresto.repo.DepenseRepo;
import tg.miniresto.repo.VenteRepo;
import tg.miniresto.service.*;

import java.time.LocalDate;
import java.util.*;

/**
 * Bilan du soir : le total des ventes de la journée, puis le prix de chaque achat,
 * puis l'argent compté dans la boîte, et enfin le résultat calculé automatiquement.
 */
@RestController
@RequestMapping("/api/journee")
public class JourneeController {
    private final VenteRepo ventes;
    private final DepenseRepo depenses;
    private final CategorieRepo categories;
    private final ParamService params;
    private final BilanService bilans;
    private final JournalService journal;
    private final EnveloppeService enveloppes;
    private final CaisseService caisse;

    public JourneeController(VenteRepo ventes, DepenseRepo depenses, CategorieRepo categories, ParamService params,
                             BilanService bilans, JournalService journal, EnveloppeService enveloppes, CaisseService caisse) {
        this.ventes = ventes;
        this.depenses = depenses;
        this.categories = categories;
        this.params = params;
        this.bilans = bilans;
        this.journal = journal;
        this.enveloppes = enveloppes;
        this.caisse = caisse;
    }

    private LocalDate jour(LocalDate date, String pin) {
        LocalDate auj = Temps.aujourdhui();
        LocalDate d = date == null ? auj : date;
        if (d.isAfter(auj)) throw Erreur.invalide("On ne peut pas noter une journée qui n'est pas encore arrivée.");
        if (!params.jourLibre(d)) params.exigerPin(pin);
        return d;
    }

    private String auteur(String pin) { return params.pinValide(pin) ? "superviseur" : "gérante"; }

    /** Tout ce qu'il faut pour l'écran « Ma journée ». */
    @GetMapping
    @Transactional
    public Map<String, Object> journee(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = date == null ? Temps.aujourdhui() : date;
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("date", d);
        List<Vente> total = ventes.totalDuJour(d);
        r.put("totalVentes", total.isEmpty() ? null : ventes.totalEncaisse(d, d));
        r.put("creditsRembourses", autresEncaissements(d));
        Map<Long, Map<String, Object>> parCategorie = new LinkedHashMap<>();
        for (Depense dp : depenses.entre(d, d)) {
            Map<String, Object> m = parCategorie.computeIfAbsent(dp.categorieId, k -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("categorieId", k);
                x.put("montant", 0L);
                x.put("note", null);
                return x;
            });
            m.put("montant", (long) m.get("montant") + dp.montant);
            if (dp.note != null) m.put("note", dp.note);
        }
        r.put("depenses", new ArrayList<>(parCategorie.values()));
        r.put("bilan", bilans.jour(d));
        LocalDate precedent = depenses.dernierJourAvant(d);
        r.put("dernierJourDepenses", precedent);
        r.put("habituels", habituels(d));
        return r;
    }

    /** Argent du jour déjà noté ailleurs que dans le total du soir (crédits remboursés). */
    private long autresEncaissements(LocalDate d) {
        return ventes.totalEncaisse(d, d) - ventes.totalDuJour(d).stream().mapToLong(v -> v.montant).sum();
    }

    /** Les achats les plus fréquents des 30 derniers jours, montrés en premier. */
    private List<Long> habituels(LocalDate d) {
        Map<Long, Set<LocalDate>> joursParAchat = new HashMap<>();
        for (Depense dp : depenses.entre(d.minusDays(30), d.minusDays(1))) {
            if (dp.categorieId != null) joursParAchat.computeIfAbsent(dp.categorieId, k -> new HashSet<>()).add(dp.date);
        }
        return joursParAchat.entrySet().stream()
                .sorted(Comparator.comparingInt((Map.Entry<Long, Set<LocalDate>> e) -> -e.getValue().size()).thenComparing(Map.Entry::getKey))
                .limit(8).map(Map.Entry::getKey).toList();
    }

    public record Montant(Long montant, String note) {}

    /**
     * Tout l'argent reçu dans la journée (remplace le total déjà noté ; 0 = rien vendu).
     * Les crédits remboursés ce jour-là sont déjà notés : on les retire pour ne pas les compter deux fois.
     */
    @PutMapping("/ventes")
    @Transactional
    public Map<String, Object> ventes(@RequestBody Montant q, @RequestHeader(value = "X-PIN", required = false) String pin,
                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = jour(date, pin);
        long montant = q.montant() == null ? 0 : q.montant();
        if (montant < 0) throw Erreur.invalide("Le montant ne peut pas être négatif.");
        if (montant > 0) Erreur.verifierMontant(montant);
        long credits = autresEncaissements(d);
        if (montant < credits) {
            throw Erreur.invalide("Des clients vous ont déjà remboursé " + Fcfa.f(credits) + " ce jour-là. Comptez-les aussi.");
        }
        caisse.corriger(d, () -> remplacerTotal(d, montant - credits, pin));
        enveloppes.recalculer(d);
        return journee(d);
    }

    private void remplacerTotal(LocalDate d, long montant, String pin) {
        for (Vente v : ventes.totalDuJour(d)) {
            journal.tracer("correction", "vente", v.id, Map.of("montant", v.montant, "date", v.date.toString(), "note", "Total de la journée"), auteur(pin));
            v.supprime = true;
            ventes.save(v);
        }
        Vente v = new Vente();
        v.date = d;
        v.heure = Temps.maintenant();
        v.montant = montant;
        v.note = "Total de la journée";
        v.statut = Vente.PAYEE;
        v.dateEncaissement = d;
        v.totalJour = true;
        ventes.save(v);
    }

    /** Prix d'un achat de la journée (remplace le montant déjà noté ; 0 = l'enlever). */
    @PutMapping("/depenses/{categorieId}")
    @Transactional
    public Map<String, Object> depense(@PathVariable Long categorieId, @RequestBody Montant q,
                                       @RequestHeader(value = "X-PIN", required = false) String pin,
                                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = jour(date, pin);
        Categorie c = categories.findById(categorieId).orElseThrow(Erreur::introuvable);
        long montant = q.montant() == null ? 0 : q.montant();
        if (montant < 0) throw Erreur.invalide("Le montant ne peut pas être négatif.");
        if (montant > 0) Erreur.verifierMontant(montant);
        caisse.corriger(d, () -> remplacerAchat(d, c, montant, q.note(), pin));
        enveloppes.recalculer(d);
        return journee(d);
    }

    private void remplacerAchat(LocalDate d, Categorie c, long montant, String note, String pin) {
        for (Depense dp : depenses.duJourPourCategorie(d, c.id)) {
            journal.tracer("correction", "depense", dp.id,
                    Map.of("categorie", c.nom, "montant", dp.montant, "date", dp.date.toString()), auteur(pin));
            dp.supprime = true;
            depenses.save(dp);
        }
        if (montant > 0) {
            Depense dp = new Depense();
            dp.date = d;
            dp.heure = Temps.maintenant();
            dp.montant = montant;
            dp.categorieId = c.id;
            dp.note = note == null || note.isBlank() ? null : note.trim();
            depenses.save(dp);
        }
    }

    /** Argent compté dans la boîte en fin de journée. */
    @PutMapping("/comptage")
    @Transactional
    public Map<String, Object> compter(@RequestBody Montant q, @RequestHeader(value = "X-PIN", required = false) String pin,
                                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = jour(date, pin);
        if (q.montant() == null) throw Erreur.invalide("Tapez l'argent compté dans la boîte.");
        Comptage c = caisse.compter(d, q.montant());
        journal.tracer("comptage", "comptage", c.id, Map.of("montant", c.montant, "date", d.toString()), auteur(pin));
        enveloppes.recalculer(d);
        return journee(d);
    }

    /** Reprendre les achats du dernier jour (on corrige ensuite ce qui a changé). */
    @PostMapping("/depenses/reprendre")
    @Transactional
    public Map<String, Object> reprendre(@RequestHeader(value = "X-PIN", required = false) String pin,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = jour(date, pin);
        LocalDate precedent = depenses.dernierJourAvant(d);
        if (precedent == null) throw Erreur.invalide("Aucun achat n'a encore été noté les jours précédents.");
        caisse.corriger(d, () -> copierAchats(precedent, d));
        enveloppes.recalculer(d);
        return journee(d);
    }

    private void copierAchats(LocalDate precedent, LocalDate d) {
        Set<Long> dejaNotes = new HashSet<>();
        for (Depense dp : depenses.entre(d, d)) dejaNotes.add(dp.categorieId);
        for (Depense ancien : depenses.entre(precedent, precedent)) {
            if (dejaNotes.contains(ancien.categorieId)) continue;
            Depense dp = new Depense();
            dp.date = d;
            dp.heure = Temps.maintenant();
            dp.montant = ancien.montant;
            dp.categorieId = ancien.categorieId;
            dp.note = ancien.note;
            depenses.save(dp);
            dejaNotes.add(ancien.categorieId);
        }
    }
}
