package tg.miniresto.web;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tg.miniresto.model.*;
import tg.miniresto.repo.*;
import tg.miniresto.service.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.*;

/** Espace superviseur : tout est protégé par le code PIN (en-tête X-PIN). */
@RestController
@RequestMapping("/api/sup")
public class SuperviseurController {
    private final ParamService params;
    private final PlatRepo plats;
    private final CategorieRepo categories;
    private final ChargeFixeRepo charges;
    private final JournalRepo journal;
    private final JournalService traces;
    private final SauvegardeService sauvegardes;

    public SuperviseurController(ParamService params, PlatRepo plats, CategorieRepo categories, ChargeFixeRepo charges,
                                 JournalRepo journal, JournalService traces, SauvegardeService sauvegardes) {
        this.params = params;
        this.plats = plats;
        this.categories = categories;
        this.charges = charges;
        this.journal = journal;
        this.traces = traces;
        this.sauvegardes = sauvegardes;
    }

    public record PinDemande(String pin, String nouveau) {}

    @PostMapping("/verifier")
    public Map<String, Object> verifier(@RequestBody PinDemande q) {
        params.exigerPin(q.pin());
        return Map.of("ok", true);
    }

    @PutMapping("/pin")
    @Transactional
    public Map<String, Object> changerPin(@RequestHeader("X-PIN") String pin, @RequestBody PinDemande q) {
        params.exigerPin(pin);
        if (q.nouveau() == null || !q.nouveau().matches("\\d{4}")) throw Erreur.invalide("Le code PIN doit avoir 4 chiffres.");
        traces.tracer("changement PIN", "parametre", null, null, "superviseur");
        params.set(ParamService.PIN, q.nouveau());
        return Map.of("ok", true);
    }

    @GetMapping("/parametres")
    public Map<String, String> parametres(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        Map<String, String> m = params.publics();
        m.put("dossierSauvegarde", sauvegardes.dossier());
        return m;
    }

    @PutMapping("/parametres")
    @Transactional
    public Map<String, String> modifierParametres(@RequestHeader("X-PIN") String pin, @RequestBody Map<String, String> q) {
        params.exigerPin(pin);
        Map<String, String> avant = params.publics();
        for (String k : ParamService.MODIFIABLES) {
            if (!q.containsKey(k) || q.get(k) == null) continue;
            String v = q.get(k).trim();
            switch (k) {
                case ParamService.MODE_VENTE -> { if (!v.equals("simple") && !v.equals("detaille")) throw Erreur.invalide("Mode de vente inconnu."); }
                case ParamService.FOND_DEPART, ParamService.PLAFOND -> { if (!v.matches("\\d{1,12}")) throw Erreur.invalide("Montant invalide."); }
                case ParamService.JOURS_OUVERTURE -> { if (!v.matches("[1-7](,[1-7])*")) throw Erreur.invalide("Choisissez au moins un jour d'ouverture."); }
                case ParamService.NOM_RESTO -> { if (v.isEmpty()) throw Erreur.invalide("Le nom du resto est vide."); }
                default -> {}
            }
            params.set(k, v);
        }
        traces.tracer("correction", "parametre", null, avant, "superviseur");
        return params.publics();
    }

    // ---------- Plats ----------

    @GetMapping("/plats")
    public List<Plat> plats(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        return plats.findAllByOrderByOrdreAscIdAsc();
    }

    @PostMapping("/plats")
    @Transactional
    public Plat enregistrerPlat(@RequestHeader("X-PIN") String pin, @RequestBody Plat q) {
        params.exigerPin(pin);
        if (q.nom == null || q.nom.isBlank()) throw Erreur.invalide("Écrivez le nom du plat.");
        Erreur.verifierMontant(q.prix);
        Plat p = q.id == null ? new Plat() : plats.findById(q.id).orElseThrow(Erreur::introuvable);
        if (q.id != null) traces.tracer("correction", "plat", p.id, copiePlat(p), "superviseur");
        p.nom = q.nom.trim();
        p.prix = q.prix;
        p.icone = q.icone == null || q.icone.isBlank() ? "couverts" : q.icone;
        p.actif = q.actif;
        p.ordre = q.ordre;
        return plats.save(p);
    }

    private static Map<String, Object> copiePlat(Plat p) {
        return Map.of("nom", p.nom, "prix", p.prix, "actif", p.actif);
    }

    // ---------- Catégories ----------

    @GetMapping("/categories")
    public List<Categorie> categories(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        return categories.findAllByOrderByOrdreAscIdAsc();
    }

    @PostMapping("/categories")
    @Transactional
    public Categorie enregistrerCategorie(@RequestHeader("X-PIN") String pin, @RequestBody Categorie q) {
        params.exigerPin(pin);
        if (q.nom == null || q.nom.isBlank()) throw Erreur.invalide("Écrivez le nom de la catégorie.");
        Categorie c = q.id == null ? new Categorie() : categories.findById(q.id).orElseThrow(Erreur::introuvable);
        if (q.id != null) traces.tracer("correction", "categorie", c.id, Map.of("nom", c.nom, "actif", c.actif), "superviseur");
        c.nom = q.nom.trim();
        c.icone = q.icone == null || q.icone.isBlank() ? "carton" : q.icone;
        c.couleur = q.couleur == null ? "#475569" : q.couleur;
        c.actif = q.actif;
        c.ordre = q.ordre;
        c.groupe = "frais".equals(q.groupe) ? "frais" : "ingredient";
        return categories.save(c);
    }

    // ---------- Charges fixes ----------

    @GetMapping("/charges")
    public List<ChargeFixe> charges(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        return charges.findAllByOrderByIdAsc();
    }

    @PostMapping("/charges")
    @Transactional
    public ChargeFixe enregistrerCharge(@RequestHeader("X-PIN") String pin, @RequestBody ChargeFixe q) {
        params.exigerPin(pin);
        if (q.nom == null || q.nom.isBlank()) throw Erreur.invalide("Écrivez le nom de la charge.");
        Erreur.verifierMontant(q.montantMensuel);
        boolean parJour = "jour".equals(q.frequence);
        if (!parJour && (q.jourEcheance < 1 || q.jourEcheance > 31)) throw Erreur.invalide("Le jour d'échéance doit être entre 1 et 31.");
        ChargeFixe c = q.id == null ? new ChargeFixe() : charges.findById(q.id).orElseThrow(Erreur::introuvable);
        if (q.id != null) {
            traces.tracer("correction", "charge_fixe", c.id,
                    Map.of("nom", c.nom, "montantMensuel", c.montantMensuel, "jourEcheance", c.jourEcheance, "actif", c.actif), "superviseur");
        }
        c.nom = q.nom.trim();
        c.montantMensuel = q.montantMensuel;
        c.jourEcheance = parJour ? 31 : q.jourEcheance;
        c.frequence = parJour ? "jour" : "mois";
        c.icone = q.icone == null || q.icone.isBlank() ? "epingle" : q.icone;
        c.actif = q.actif;
        if (c.dateDebut == null) c.dateDebut = q.dateDebut == null ? Temps.aujourdhui() : q.dateDebut;
        else if (q.dateDebut != null) c.dateDebut = q.dateDebut;
        if (q.premiereEcheance != null) c.premiereEcheance = q.premiereEcheance;
        else if (c.premiereEcheance == null) c.premiereEcheance = EnveloppeService.premiereEcheanceProposee(c, c.dateDebut);
        return charges.save(c);
    }

    // ---------- Journal ----------

    @GetMapping("/journal")
    public List<Journal> journal(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        return journal.findTop200ByOrderByIdDesc();
    }

    // ---------- Restauration ----------

    @GetMapping("/sauvegardes")
    public Map<String, Object> sauvegardesLocales(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        return Map.of("dossier", sauvegardes.dossier(), "fichiers", sauvegardes.sauvegardesLocales());
    }

    @PostMapping("/sauvegarde-maintenant")
    public Map<String, Object> sauvegarderMaintenant(@RequestHeader("X-PIN") String pin) {
        params.exigerPin(pin);
        Path f = sauvegardes.sauvegardeAuto();
        if (f == null) throw Erreur.invalide("La sauvegarde n'a pas pu être faite.");
        return Map.of("fichier", f.toString());
    }

    @PostMapping(value = "/restaurer/apercu", consumes = MediaType.ALL_VALUE)
    public Map<String, Object> apercu(@RequestHeader("X-PIN") String pin, @RequestBody String contenu) {
        params.exigerPin(pin);
        return sauvegardes.resume(contenu);
    }

    @PostMapping(value = "/restaurer", consumes = MediaType.ALL_VALUE)
    public Map<String, Object> restaurer(@RequestHeader("X-PIN") String pin, @RequestBody String contenu) {
        params.exigerPin(pin);
        return sauvegardes.restaurer(contenu);
    }

    @GetMapping("/sauvegardes/{nom}/apercu")
    public Map<String, Object> apercuLocal(@RequestHeader("X-PIN") String pin, @PathVariable String nom) throws IOException {
        params.exigerPin(pin);
        return sauvegardes.resume(sauvegardes.lireLocale(nom));
    }

    @PostMapping("/sauvegardes/{nom}/restaurer")
    public Map<String, Object> restaurerLocal(@RequestHeader("X-PIN") String pin, @PathVariable String nom) throws IOException {
        params.exigerPin(pin);
        return sauvegardes.restaurer(sauvegardes.lireLocale(nom));
    }
}
