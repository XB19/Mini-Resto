package tg.miniresto.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tg.miniresto.model.Parametre;
import tg.miniresto.repo.ParametreRepo;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.*;

/** Lecture et écriture des réglages. */
@Service
public class ParamService {
    public static final String NOM_RESTO = "nom_resto";
    public static final String PIN = "pin";
    public static final String MODE_VENTE = "mode_vente";          // simple | detaille
    public static final String JOURS_OUVERTURE = "jours_ouverture"; // ex. 1,2,3,4,5,6 (1 = lundi)
    public static final String FOND_DEPART = "fond_depart";
    public static final String PLAFOND = "plafond";
    public static final String DERNIERE_SAUVEGARDE_CLE = "derniere_sauvegarde_cle";
    public static final String DERNIERE_SAUVEGARDE_AUTO = "derniere_sauvegarde_auto";

    /** Réglages modifiables depuis l'espace superviseur (le PIN a son propre écran). */
    public static final List<String> MODIFIABLES = List.of(NOM_RESTO, MODE_VENTE, JOURS_OUVERTURE, FOND_DEPART, PLAFOND);

    private static final Map<String, String> DEFAUTS = Map.of(
            NOM_RESTO, "Mon mini resto",
            PIN, "1234",
            MODE_VENTE, "simple",
            JOURS_OUVERTURE, "1,2,3,4,5,6",
            FOND_DEPART, "0",
            PLAFOND, "500000");

    private final ParametreRepo repo;

    public ParamService(ParametreRepo repo) { this.repo = repo; }

    public String get(String cle) {
        return repo.findById(cle).map(p -> p.valeur).orElse(DEFAUTS.get(cle));
    }

    public long getLong(String cle) {
        try { return Long.parseLong(get(cle).trim()); } catch (Exception e) { return 0; }
    }

    @Transactional
    public void set(String cle, String valeur) { repo.save(new Parametre(cle, valeur)); }

    @Transactional
    public void initialiser() {
        DEFAUTS.forEach((k, v) -> { if (!repo.existsById(k)) repo.save(new Parametre(k, v)); });
    }

    public boolean pinValide(String pin) { return pin != null && pin.equals(get(PIN)); }

    public void exigerPin(String pin) {
        if (!pinValide(pin)) throw Erreur.interdit("Code PIN incorrect. Cette action est réservée au superviseur.");
    }

    public Set<DayOfWeek> joursOuverture() {
        Set<DayOfWeek> jours = EnumSet.noneOf(DayOfWeek.class);
        for (String s : get(JOURS_OUVERTURE).split(",")) {
            try { jours.add(DayOfWeek.of(Integer.parseInt(s.trim()))); } catch (Exception ignored) {}
        }
        if (jours.isEmpty()) jours.addAll(EnumSet.range(DayOfWeek.MONDAY, DayOfWeek.SATURDAY));
        return jours;
    }

    public boolean estOuvert(LocalDate d) { return joursOuverture().contains(d.getDayOfWeek()); }

    /** Nombre de jours d'ouverture entre deux dates incluses. */
    public int joursOuvertsEntre(LocalDate debut, LocalDate fin) {
        Set<DayOfWeek> jours = joursOuverture();
        int n = 0;
        for (LocalDate d = debut; !d.isAfter(fin); d = d.plusDays(1)) if (jours.contains(d.getDayOfWeek())) n++;
        return n;
    }

    public Map<String, String> publics() {
        Map<String, String> m = new LinkedHashMap<>();
        for (String k : MODIFIABLES) m.put(k, get(k));
        m.put(DERNIERE_SAUVEGARDE_CLE, get(DERNIERE_SAUVEGARDE_CLE));
        m.put(DERNIERE_SAUVEGARDE_AUTO, get(DERNIERE_SAUVEGARDE_AUTO));
        return m;
    }
}
