package tg.miniresto.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Sauvegarde complète de la base dans un fichier JSON (une copie par jour, on garde les 30 dernières),
 * copie sur clé USB et restauration.
 */
@Service
public class SauvegardeService {
    private static final Logger log = LoggerFactory.getLogger(SauvegardeService.class);
    /** Tables sauvegardées, dans l'ordre de restauration. */
    public static final List<String> TABLES = List.of("parametre", "plat", "categorie", "charge_fixe", "client_credit",
            "vente", "depense", "mise_de_cote", "paiement_charge", "retrait_maison", "comptage", "journal");
    private static final DateTimeFormatter NOM = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH'h'mm");

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final ParamService params;
    private final Path dossier;
    private final int garder;

    public SauvegardeService(JdbcTemplate jdbc, ObjectMapper json, ParamService params,
                             @Value("${miniresto.sauvegarde.dossier}") String dossier,
                             @Value("${miniresto.sauvegarde.garder:30}") int garder) {
        this.jdbc = jdbc;
        this.json = json;
        this.params = params;
        this.dossier = Paths.get(dossier);
        this.garder = garder;
    }

    /** Contenu complet de la base au format JSON. */
    public String exporter() {
        StringBuilder sb = new StringBuilder();
        sb.append("{\"format\":\"miniresto\",\"version\":1,\"date\":\"").append(Temps.instant()).append("\",");
        sb.append("\"resto\":").append(texteJson(params.get(ParamService.NOM_RESTO))).append(",\"tables\":{");
        for (int i = 0; i < TABLES.size(); i++) {
            String t = TABLES.get(i);
            // Le code PIN n'est jamais écrit dans une sauvegarde : le fichier peut être lu par n'importe qui.
            String filtre = t.equals("parametre") ? " where t.cle <> 'pin'" : "";
            String data = jdbc.queryForObject("select coalesce(json_agg(t), '[]'::json)::text from " + t + " t" + filtre, String.class);
            sb.append(i == 0 ? "" : ",").append('"').append(t).append("\":").append(data);
        }
        return sb.append("}}").toString();
    }

    private String texteJson(String s) {
        try { return json.writeValueAsString(s); } catch (Exception e) { return "\"\""; }
    }

    public String nomFichier() { return "miniresto-" + Temps.instant().format(NOM) + ".json"; }

    /** Écrit une sauvegarde dans un dossier et renvoie le fichier créé. */
    public Path ecrire(Path dans) throws IOException {
        Files.createDirectories(dans);
        Path f = dans.resolve(nomFichier());
        Files.writeString(f, exporter(), StandardCharsets.UTF_8);
        return f;
    }

    /** Sauvegarde automatique sur le PC (dossier local), puis nettoyage des anciennes. */
    public synchronized Path sauvegardeAuto() {
        try {
            Path f = ecrire(dossier);
            params.set(ParamService.DERNIERE_SAUVEGARDE_AUTO, Temps.instant().toString());
            nettoyer();
            log.info("Sauvegarde automatique : {}", f);
            return f;
        } catch (Exception e) {
            log.error("Sauvegarde automatique impossible", e);
            return null;
        }
    }

    private void nettoyer() throws IOException {
        try (var s = Files.list(dossier)) {
            List<Path> fichiers = s.filter(p -> p.getFileName().toString().matches("miniresto-.*\\.json"))
                    .sorted(Comparator.comparing((Path p) -> p.getFileName().toString()).reversed()).toList();
            for (int i = garder; i < fichiers.size(); i++) Files.deleteIfExists(fichiers.get(i));
        }
    }

    public List<Map<String, Object>> sauvegardesLocales() {
        List<Map<String, Object>> l = new ArrayList<>();
        if (!Files.isDirectory(dossier)) return l;
        try (var s = Files.list(dossier)) {
            s.filter(p -> p.getFileName().toString().endsWith(".json"))
                    .sorted(Comparator.comparing((Path p) -> p.getFileName().toString()).reversed())
                    .forEach(p -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("nom", p.getFileName().toString());
                        try { m.put("taille", Files.size(p)); } catch (IOException ignored) {}
                        l.add(m);
                    });
        } catch (IOException ignored) {}
        return l;
    }

    public String lireLocale(String nom) throws IOException {
        if (!nom.matches("[A-Za-z0-9_\\-.]+\\.json")) throw Erreur.invalide("Nom de fichier invalide.");
        return Files.readString(dossier.resolve(nom), StandardCharsets.UTF_8);
    }

    public String dossier() { return dossier.toAbsolutePath().toString(); }

    /** Lecteurs amovibles possibles (toutes les lettres sauf le disque du système). */
    public List<Map<String, Object>> lecteurs() {
        String systeme = Optional.ofNullable(System.getenv("SystemDrive")).orElse("C:").toUpperCase(Locale.ROOT);
        List<Map<String, Object>> l = new ArrayList<>();
        for (File racine : File.listRoots()) {
            String chemin = racine.getAbsolutePath();
            if (chemin.toUpperCase(Locale.ROOT).startsWith(systeme)) continue;
            try {
                FileStore fs = Files.getFileStore(racine.toPath());
                if (fs.isReadOnly()) continue;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("chemin", chemin);
                m.put("nom", fs.name() == null || fs.name().isBlank() ? "Clé USB" : fs.name());
                m.put("libreMo", fs.getUsableSpace() / (1024 * 1024));
                l.add(m);
            } catch (IOException ignored) { /* lecteur vide (ex. lecteur de carte) */ }
        }
        return l;
    }

    /** « Sauvegarder sur ma clé ». */
    public Path versCle(String lecteur) throws IOException {
        boolean connu = lecteurs().stream().anyMatch(m -> m.get("chemin").equals(lecteur));
        if (!connu) throw Erreur.invalide("Clé introuvable. Branchez la clé puis réessayez.");
        Path f = ecrire(Paths.get(lecteur, "MiniResto-Sauvegardes"));
        params.set(ParamService.DERNIERE_SAUVEGARDE_CLE, Temps.instant().toString());
        return f;
    }

    /** Résumé d'un fichier de sauvegarde : date et nombre de lignes. */
    public Map<String, Object> resume(String contenu) {
        JsonNode racine = lire(contenu);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("date", racine.path("date").asText());
        m.put("resto", racine.path("resto").asText());
        Map<String, Integer> lignes = new LinkedHashMap<>();
        int total = 0;
        for (String t : TABLES) {
            int n = racine.path("tables").path(t).size();
            lignes.put(t, n);
            total += n;
        }
        m.put("lignes", lignes);
        m.put("total", total);
        return m;
    }

    private JsonNode lire(String contenu) {
        try {
            JsonNode racine = json.readTree(contenu);
            if (!"miniresto".equals(racine.path("format").asText())) throw new IllegalArgumentException();
            return racine;
        } catch (Exception e) {
            throw Erreur.invalide("Ce fichier n'est pas une sauvegarde du logiciel.");
        }
    }

    /** Restauration : la base actuelle est d'abord sauvegardée, puis remplacée. */
    @Transactional
    public Map<String, Object> restaurer(String contenu) {
        JsonNode racine = lire(contenu);
        Path avant = sauvegardeAuto();
        if (avant == null) throw Erreur.invalide("Impossible de sauvegarder la base actuelle : restauration annulée.");
        String pin = params.get(ParamService.PIN); // on garde le code PIN actuel
        jdbc.execute("truncate table " + String.join(", ", TABLES) + " restart identity");
        for (String t : TABLES) {
            JsonNode lignes = racine.path("tables").path(t);
            if (!lignes.isArray() || lignes.isEmpty()) continue;
            jdbc.update("insert into " + t + " select * from json_populate_recordset(null::" + t + ", ?::json)", lignes.toString());
            if (!t.equals("parametre")) {
                jdbc.execute("select setval(pg_get_serial_sequence('" + t + "', 'id'), coalesce((select max(id) from " + t + "), 0) + 1, false)");
            }
        }
        jdbc.update("delete from parametre where cle = 'pin'");
        jdbc.update("insert into parametre (cle, valeur) values ('pin', ?)", pin);
        Map<String, Object> r = resume(contenu);
        r.put("sauvegardeAvant", avant.getFileName().toString());
        return r;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void auDemarrage() { sauvegardeAuto(); }

    /** Tous les soirs à 22 h. */
    @Scheduled(cron = "0 0 22 * * *", zone = "Africa/Lome")
    public void chaqueSoir() { sauvegardeAuto(); }

    /** À la fermeture du logiciel. */
    @PreDestroy
    public void aLaFermeture() { sauvegardeAuto(); }
}
