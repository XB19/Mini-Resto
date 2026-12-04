package tg.miniresto.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Erreurs avec un message simple, en français, affiché tel quel à l'écran. */
public final class Erreur {
    private Erreur() {}
    public static ResponseStatusException invalide(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
    public static ResponseStatusException interdit(String message) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, message);
    }
    public static ResponseStatusException introuvable() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Cette ligne n'existe pas.");
    }
    public static void verifierMontant(long montant) {
        if (montant <= 0) throw invalide("Le montant doit être plus grand que zéro.");
        if (montant > 100_000_000L) throw invalide("Ce montant est trop grand.");
    }
}
