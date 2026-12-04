package tg.miniresto.web;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tg.miniresto.service.SauvegardeService;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Sauvegarde sur clé USB (accessible à tous : sauvegarder ne fait rien perdre). */
@RestController
@RequestMapping("/api/sauvegarde")
public class SauvegardeController {
    private final SauvegardeService sauvegardes;

    public SauvegardeController(SauvegardeService sauvegardes) { this.sauvegardes = sauvegardes; }

    @GetMapping("/lecteurs")
    public List<Map<String, Object>> lecteurs() { return sauvegardes.lecteurs(); }

    public record CleDemande(String lecteur) {}

    @PostMapping("/cle")
    public Map<String, Object> versCle(@RequestBody CleDemande q) throws IOException {
        Path f = sauvegardes.versCle(q.lecteur());
        return Map.of("fichier", f.toString());
    }

    @GetMapping("/telecharger")
    public ResponseEntity<byte[]> telecharger() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + sauvegardes.nomFichier() + "\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(sauvegardes.exporter().getBytes(StandardCharsets.UTF_8));
    }
}
