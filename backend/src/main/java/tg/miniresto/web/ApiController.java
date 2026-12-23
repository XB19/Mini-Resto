package tg.miniresto.web;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tg.miniresto.model.*;
import tg.miniresto.repo.*;
import tg.miniresto.service.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/** Écrans du quotidien (gérante) : pas de mot de passe, sauf pour toucher aux jours passés. */
@RestController
@RequestMapping("/api")
public class ApiController {
    private final VenteRepo ventes;
    private final DepenseRepo depenses;
    private final RetraitMaisonRepo retraits;
    private final PaiementChargeRepo paiements;
    private final ClientCreditRepo clients;
    private final PlatRepo plats;
    private final CategorieRepo categories;
    private final ChargeFixeRepo charges;
    private final ParamService params;
    private final EnveloppeService enveloppes;
    private final BilanService bilans;
    private final JournalService journal;
    private final CaisseService caisse;

    public ApiController(VenteRepo ventes, DepenseRepo depenses, RetraitMaisonRepo retraits, PaiementChargeRepo paiements,
                         ClientCreditRepo clients, PlatRepo plats, CategorieRepo categories, ChargeFixeRepo charges,
                         ParamService params, EnveloppeService enveloppes, BilanService bilans, JournalService journal,
                         CaisseService caisse) {
        this.ventes = ventes;
        this.depenses = depenses;
        this.retraits = retraits;
        this.paiements = paiements;
        this.clients = clients;
        this.plats = plats;
        this.categories = categories;
        this.charges = charges;
        this.params = params;
        this.enveloppes = enveloppes;
        this.bilans = bilans;
        this.journal = journal;
        this.caisse = caisse;
    }

    // ---------- Général ----------

    @GetMapping("/etat")
    public Map<String, Object> etat() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("nomResto", params.get(ParamService.NOM_RESTO));
        m.put("plafond", params.getLong(ParamService.PLAFOND));
        m.put("aujourdhui", Temps.aujourdhui());
        String cle = params.get(ParamService.DERNIERE_SAUVEGARDE_CLE);
        Long jours = null;
        if (cle != null && !cle.isBlank()) {
            try { jours = ChronoUnit.DAYS.between(LocalDateTime.parse(cle).toLocalDate(), Temps.aujourdhui()); }
            catch (Exception ignored) {}
        }
        m.put("joursDepuisSauvegardeCle", jours);
        m.put("rappelSauvegarde", jours == null || jours >= 7);
        m.put("joursLibres", ParamService.JOURS_LIBRES);
        m.put("joursOublies", joursOublies());
        return m;
    }

    /** Jours d'ouverture récents sans total des ventes, que la gérante peut encore noter elle-même. */
    private List<LocalDate> joursOublies() {
        List<LocalDate> l = new ArrayList<>();
        LocalDate premiere = ventes.premiereDate();
        if (premiere == null) return l;
        LocalDate auj = Temps.aujourdhui();
        for (int i = ParamService.JOURS_LIBRES; i >= 1; i--) {
            LocalDate d = auj.minusDays(i);
            if (d.isAfter(premiere) && params.estOuvert(d) && ventes.totalDuJour(d).isEmpty()) l.add(d);
        }
        return l;
    }

    @GetMapping("/categories")
    public List<Categorie> categories() { return categories.findAllByOrderByOrdreAscIdAsc().stream().filter(c -> c.actif).toList(); }

    @GetMapping("/charges")
    public List<ChargeFixe> charges() { return charges.findByActifTrueOrderByIdAsc(); }

    /** Aujourd'hui et les 2 jours d'avant : la gérante. Plus ancien : le superviseur. */
    private String verifierDroit(LocalDate date, LocalDate autreDate, String pin) {
        if (params.jourLibre(date) || params.jourLibre(autreDate)) return params.pinValide(pin) ? "superviseur" : "gérante";
        params.exigerPin(pin);
        return "superviseur";
    }

    /** Corrige une ligne, puis remet d'accord la boîte comptée et les enveloppes de ce jour. */
    private void noter(LocalDate jour, Runnable correction) {
        if (jour == null) { correction.run(); return; } // crédit pas encore payé : la boîte n'a pas bougé
        caisse.corriger(jour, correction);
        enveloppes.recalculer(jour);
    }

    // ---------- Écran du jour ----------

    @GetMapping("/jour")
    @Transactional
    public Map<String, Object> jour(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = date == null ? Temps.aujourdhui() : date;
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("bilan", bilans.jour(d));
        r.put("ventes", ventes.duJour(d).stream().map(this::vue).toList());
        r.put("depenses", depenses.entre(d, d).stream().map(this::vue).toList());
        r.put("retraits", retraits.entre(d, d));
        r.put("paiements", paiements.entre(d, d).stream().map(this::vue).toList());
        return r;
    }

    private Map<String, Object> vue(Vente v) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", v.id);
        m.put("date", v.date);
        m.put("heure", v.heure);
        m.put("montant", v.montant);
        m.put("platId", v.platId);
        m.put("plat", v.platId == null ? null : plats.findById(v.platId).map(p -> p.nom).orElse(null));
        m.put("icone", v.platId == null ? null : plats.findById(v.platId).map(p -> p.icone).orElse(null));
        m.put("note", v.note);
        m.put("statut", v.statut);
        m.put("dateEncaissement", v.dateEncaissement);
        m.put("clientId", v.clientCreditId);
        m.put("client", v.clientCreditId == null ? null : clients.findById(v.clientCreditId).map(c -> c.nom).orElse(null));
        m.put("totalJour", v.totalJour);
        return m;
    }

    private Map<String, Object> vue(Depense dp) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", dp.id);
        m.put("date", dp.date);
        m.put("heure", dp.heure);
        m.put("montant", dp.montant);
        m.put("categorieId", dp.categorieId);
        Optional<Categorie> c = dp.categorieId == null ? Optional.empty() : categories.findById(dp.categorieId);
        m.put("categorie", c.map(x -> x.nom).orElse("Autre"));
        m.put("icone", c.map(x -> x.icone).orElse("carton"));
        m.put("note", dp.note);
        return m;
    }

    private Map<String, Object> vue(PaiementCharge p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.id);
        m.put("date", p.date);
        m.put("montant", p.montantPaye);
        m.put("mois", p.mois);
        m.put("echeance", p.echeance);
        Optional<ChargeFixe> c = charges.findById(p.chargeFixeId);
        m.put("charge", c.map(x -> x.nom).orElse("?"));
        m.put("icone", c.map(x -> x.icone).orElse("epingle"));
        return m;
    }

    // ---------- Ventes (F1) ----------

    public record VenteDemande(Long montant, Long platId, String note, Boolean credit, Long clientId, String clientNom,
                               String telephone, Integer quantite) {}

    @PostMapping("/ventes")
    @Transactional
    public List<Map<String, Object>> vendre(@RequestBody VenteDemande q) {
        int n = q.quantite() == null ? 1 : Math.max(1, Math.min(50, q.quantite()));
        long montant;
        if (q.platId() != null) {
            Plat p = plats.findById(q.platId()).orElseThrow(Erreur::introuvable);
            montant = q.montant() != null ? q.montant() : p.prix;
        } else {
            montant = q.montant() == null ? 0 : q.montant();
        }
        Erreur.verifierMontant(montant);
        Long clientId = null;
        boolean credit = Boolean.TRUE.equals(q.credit());
        if (credit) clientId = client(q.clientId(), q.clientNom(), q.telephone()).id;
        List<Map<String, Object>> crees = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            Vente v = new Vente();
            v.date = Temps.aujourdhui();
            v.heure = Temps.maintenant();
            v.montant = montant;
            v.platId = q.platId();
            v.note = vide(q.note());
            v.statut = credit ? Vente.CREDIT : Vente.PAYEE;
            v.clientCreditId = clientId;
            v.dateEncaissement = credit ? null : v.date;
            crees.add(vue(ventes.save(v)));
        }
        return crees;
    }

    private ClientCredit client(Long id, String nom, String tel) {
        if (id != null) return clients.findById(id).orElseThrow(Erreur::introuvable);
        if (nom == null || nom.isBlank()) throw Erreur.invalide("Écrivez le nom du client.");
        return clients.findFirstByNomIgnoreCase(nom.trim()).orElseGet(() -> {
            ClientCredit c = new ClientCredit();
            c.nom = nom.trim();
            c.telephone = vide(tel);
            return clients.save(c);
        });
    }

    public record Correction(Long montant, String note, Long categorieId) {}

    @PutMapping("/ventes/{id}")
    @Transactional
    public Map<String, Object> corrigerVente(@PathVariable Long id, @RequestBody Correction q, @RequestHeader(value = "X-PIN", required = false) String pin) {
        Vente v = ventes.findById(id).filter(x -> !x.supprime).orElseThrow(Erreur::introuvable);
        String auteur = verifierDroit(v.date, v.dateEncaissement, pin);
        journal.tracer("correction", "vente", v.id, vue(v), auteur);
        if (q.montant() != null) Erreur.verifierMontant(q.montant());
        noter(v.dateEncaissement, () -> {
            if (q.montant() != null) v.montant = q.montant();
            if (q.note() != null) v.note = vide(q.note());
            ventes.save(v);
        });
        return vue(v);
    }

    @DeleteMapping("/ventes/{id}")
    @Transactional
    public void supprimerVente(@PathVariable Long id, @RequestHeader(value = "X-PIN", required = false) String pin) {
        Vente v = ventes.findById(id).filter(x -> !x.supprime).orElseThrow(Erreur::introuvable);
        String auteur = verifierDroit(v.date, v.dateEncaissement, pin);
        journal.tracer("suppression", "vente", v.id, vue(v), auteur);
        noter(v.dateEncaissement, () -> { v.supprime = true; ventes.save(v); });
    }

    // ---------- Dépenses (F2) ----------

    public record DepenseDemande(Long montant, Long categorieId, String note) {}

    @PostMapping("/depenses")
    @Transactional
    public Map<String, Object> depenser(@RequestBody DepenseDemande q) {
        long montant = q.montant() == null ? 0 : q.montant();
        Erreur.verifierMontant(montant);
        Depense dp = new Depense();
        dp.date = Temps.aujourdhui();
        dp.heure = Temps.maintenant();
        dp.montant = montant;
        dp.categorieId = q.categorieId();
        dp.note = vide(q.note());
        return vue(depenses.save(dp));
    }

    @PutMapping("/depenses/{id}")
    @Transactional
    public Map<String, Object> corrigerDepense(@PathVariable Long id, @RequestBody Correction q, @RequestHeader(value = "X-PIN", required = false) String pin) {
        Depense dp = depenses.findById(id).filter(x -> !x.supprime).orElseThrow(Erreur::introuvable);
        String auteur = verifierDroit(dp.date, null, pin);
        journal.tracer("correction", "depense", dp.id, vue(dp), auteur);
        if (q.montant() != null) Erreur.verifierMontant(q.montant());
        noter(dp.date, () -> {
            if (q.montant() != null) dp.montant = q.montant();
            if (q.note() != null) dp.note = vide(q.note());
            if (q.categorieId() != null) dp.categorieId = q.categorieId();
            depenses.save(dp);
        });
        return vue(dp);
    }

    @DeleteMapping("/depenses/{id}")
    @Transactional
    public void supprimerDepense(@PathVariable Long id, @RequestHeader(value = "X-PIN", required = false) String pin) {
        Depense dp = depenses.findById(id).filter(x -> !x.supprime).orElseThrow(Erreur::introuvable);
        String auteur = verifierDroit(dp.date, null, pin);
        journal.tracer("suppression", "depense", dp.id, vue(dp), auteur);
        noter(dp.date, () -> { dp.supprime = true; depenses.save(dp); });
    }

    // ---------- Retraits pour la maison (R4) ----------

    public record RetraitDemande(Long montant, String note) {}

    @PostMapping("/retraits")
    @Transactional
    public RetraitMaison retirer(@RequestBody RetraitDemande q) {
        long montant = q.montant() == null ? 0 : q.montant();
        Erreur.verifierMontant(montant);
        RetraitMaison r = new RetraitMaison();
        r.date = Temps.aujourdhui();
        r.heure = Temps.maintenant();
        r.montant = montant;
        r.note = vide(q.note());
        return retraits.save(r);
    }

    @DeleteMapping("/retraits/{id}")
    @Transactional
    public void supprimerRetrait(@PathVariable Long id, @RequestHeader(value = "X-PIN", required = false) String pin) {
        RetraitMaison r = retraits.findById(id).filter(x -> !x.supprime).orElseThrow(Erreur::introuvable);
        String auteur = verifierDroit(r.date, null, pin);
        journal.tracer("suppression", "retrait_maison", r.id, r, auteur);
        noter(r.date, () -> { r.supprime = true; retraits.save(r); });
    }

    // ---------- Enveloppes (F3) ----------

    @GetMapping("/enveloppes")
    @Transactional
    public List<Map<String, Object>> enveloppes() {
        LocalDate d = Temps.aujourdhui();
        enveloppes.recalculer(d);
        return enveloppes.etat(d);
    }

    public record PaiementDemande(Long montant, LocalDate echeance) {}

    @PostMapping("/enveloppes/{chargeId}/payer")
    @Transactional
    public Map<String, Object> payer(@PathVariable Long chargeId, @RequestBody(required = false) PaiementDemande q) {
        return vue(enveloppes.payer(chargeId, q == null ? null : q.montant(), q == null ? null : q.echeance()));
    }

    @DeleteMapping("/paiements/{id}")
    @Transactional
    public void supprimerPaiement(@PathVariable Long id, @RequestHeader(value = "X-PIN", required = false) String pin) {
        PaiementCharge p = paiements.findById(id).filter(x -> !x.supprime).orElseThrow(Erreur::introuvable);
        String auteur = verifierDroit(p.date, null, pin);
        journal.tracer("suppression", "paiement_charge", p.id, vue(p), auteur);
        noter(p.date, () -> { p.supprime = true; paiements.save(p); });
    }

    // ---------- Crédits clients (F7) ----------

    @GetMapping("/credits")
    public Map<String, Object> credits() {
        List<Map<String, Object>> l = ventes.creditsEnCours().stream().map(this::vue).toList();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("credits", l);
        m.put("total", l.stream().mapToLong(x -> (long) x.get("montant")).sum());
        return m;
    }

    @GetMapping("/clients")
    public List<ClientCredit> clients() {
        return clients.findAll().stream().sorted(Comparator.comparing(c -> c.nom.toLowerCase(Locale.FRENCH))).toList();
    }

    /** « Il a payé » : la somme passe en vente encaissée aujourd'hui. */
    @PostMapping("/credits/{venteId}/paye")
    @Transactional
    public Map<String, Object> creditPaye(@PathVariable Long venteId) {
        Vente v = ventes.findById(venteId).filter(x -> !x.supprime && Vente.CREDIT.equals(x.statut)).orElseThrow(Erreur::introuvable);
        v.statut = Vente.PAYEE;
        v.dateEncaissement = Temps.aujourdhui();
        return vue(ventes.save(v));
    }

    // ---------- Bilans (F4, F5) ----------

    @GetMapping("/bilan/jour")
    public Map<String, Object> bilanJour(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return bilans.jour(date == null ? Temps.aujourdhui() : date);
    }

    @GetMapping("/bilan/periode")
    public Map<String, Object> bilanPeriode(@RequestParam(defaultValue = "mois") String type,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        if (!List.of("jour", "semaine", "mois").contains(type)) throw Erreur.invalide("Période inconnue.");
        return bilans.periode(type, date == null ? Temps.aujourdhui() : date);
    }

    /** Toutes les lignes d'une période (export Excel). */
    @GetMapping("/lignes")
    public Map<String, Object> lignes(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate debut,
                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fin) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ventes", ventes.encaisseesEntre(debut, fin).stream()
                .sorted(Comparator.comparing((Vente v) -> v.dateEncaissement).thenComparing(v -> v.id)).map(this::vue).toList());
        m.put("credits", ventes.creditsEnCours().stream().map(this::vue).toList());
        m.put("depenses", depenses.entre(debut, fin).stream().sorted(Comparator.comparing((Depense x) -> x.date).thenComparing(x -> x.id)).map(this::vue).toList());
        m.put("paiements", paiements.entre(debut, fin).stream().map(this::vue).toList());
        m.put("retraits", retraits.entre(debut, fin));
        return m;
    }

    private static String vide(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
