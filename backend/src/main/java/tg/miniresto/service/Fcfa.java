package tg.miniresto.service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/** Affichage des montants et des dates en français. */
public final class Fcfa {
    private static final DateTimeFormatter JJMMAAAA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private Fcfa() {}
    public static String f(long montant) {
        String s = String.format(java.util.Locale.US, "%,d", Math.abs(montant)).replace(',', ' ');
        return (montant < 0 ? "-" : "") + s + " FCFA";
    }
    public static String date(LocalDate d) { return d.format(JJMMAAAA); }
}
