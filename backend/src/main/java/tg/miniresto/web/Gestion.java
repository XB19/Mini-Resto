package tg.miniresto.web;

import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;

import java.util.Map;

/** Renvoie toujours un message simple en français : { "message": "..." }. */
@RestControllerAdvice
public class Gestion {
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> statut(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", e.getReason() == null ? "Erreur" : e.getReason()));
    }

    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<Map<String, String>> absent() {
        return ResponseEntity.status(404).body(Map.of("message", "Page introuvable"));
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> illisible() {
        return ResponseEntity.badRequest().body(Map.of("message", "Les informations envoyées sont incorrectes."));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> autre(Exception e) {
        org.slf4j.LoggerFactory.getLogger(Gestion.class).error("Erreur", e);
        return ResponseEntity.internalServerError().body(Map.of("message", "Un problème est survenu. Réessayez."));
    }
}
