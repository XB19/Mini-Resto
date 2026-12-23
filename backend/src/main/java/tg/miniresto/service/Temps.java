package tg.miniresto.service;

import java.time.*;

/** Heure locale de Lomé. */
public final class Temps {
    public static final ZoneId ZONE = ZoneId.of("Africa/Lome");
    /** Remplacée seulement dans les tests, pour simuler plusieurs journées. */
    static Clock horloge = Clock.system(ZONE);
    private Temps() {}
    public static LocalDate aujourdhui() { return LocalDate.now(horloge); }
    public static LocalTime maintenant() { return LocalTime.now(horloge).withNano(0); }
    public static LocalDateTime instant() { return LocalDateTime.now(horloge).withNano(0); }
}
