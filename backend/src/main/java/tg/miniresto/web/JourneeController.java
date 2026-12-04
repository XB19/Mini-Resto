package tg.miniresto.web;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tg.miniresto.model.Categorie;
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
 * puis le résultat calculé automatiquement.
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

    public JourneeController(VenteRepo ventes, DepenseRepo depenses, CategorieRepo categories, ParamService params,
                             BilanService bilans, JournalService journal) {
        this.ventes = ventes;
        this.depenses = depenses;
        this.categories = categories;
        this.params = params;
        this.bilans = bilans;
        this.journal = journal;
    }

    private LocalDate jour(LocalDate date, String pin) {
        LocalDate auj = Temps.aujourdhui();
        LocalDate d = date == null ? auj : date;
        if (d.isAfter(auj)) throw Erreur.invalide("On ne peut pas noter une journée qui n'est pas encore arrivée.");
        if (!d.equals(auj)) params.exigerPin(pin);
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
        r.put("totalVentes", total.isEmpty() ? null : total.stream().mapToLong(v -> v.montant).sum());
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
        return r;
    }

    public record Montant(Long montant, String note) {}

    /** Total des ventes de la journée (remplace le total déjà noté). */
    @PutMapping("/ventes")
    @Transactional
    public Map<String, Object> ventes(@RequestBody Montant q, @RequestHeader(value = "X-PIN", required = false) String pin,
                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = jour(date, pin);
        long montant = q.montant() == null ? 0 : q.montant();
        if (montant < 0) throw Erreur.invalide("Le montant ne peut pas être négatif.");
        for (Vente v : ventes.totalDuJour(d)) {
            journal.tracer("correction", "vente", v.id, Map.of("montant", v.montant, "date", v.date.toString(), "note", "Total de la journée"), auteur(pin));
            v.supprime = true;
            ventes.save(v);
        }
        if (montant > 0) {
            Erreur.verifierMontant(montant);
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
        return journee(d);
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
        for (Depense dp : depenses.duJourPourCategorie(d, c.id)) {
            journal.tracer("correction", "depense", dp.id,
                    Map.of("categorie", c.nom, "montant", dp.montant, "date", dp.date.toString()), auteur(pin));
            dp.supprime = true;
            depenses.save(dp);
        }
        if (montant > 0) {
            Erreur.verifierMontant(montant);
            Depense dp = new Depense();
            dp.date = d;
            dp.heure = Temps.maintenant();
            dp.montant = montant;
            dp.categorieId = c.id;
            dp.note = q.note() == null || q.note().isBlank() ? null : q.note().trim();
            depenses.save(dp);
        }
        return journee(d);
    }

    /** Reprendre les achats du dernier jour (on corrige ensuite ce qui a changé). */
    @PostMapping("/depenses/reprendre")
    @Transactional
    public Map<String, Object> reprendre(@RequestHeader(value = "X-PIN", required = false) String pin) {
        LocalDate d = jour(null, pin);
        LocalDate precedent = depenses.dernierJourAvant(d);
        if (precedent == null) throw Erreur.invalide("Aucun achat n'a encore été noté les jours précédents.");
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
        return journee(d);
    }
}
