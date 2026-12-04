package tg.miniresto.service;

import java.time.*;

/** Heure locale de Lomé. */
public final class Temps {
    public static final ZoneId ZONE = ZoneId.of("Africa/Lome");
    private Temps() {}
    public static LocalDate aujourdhui() { return LocalDate.now(ZONE); }
    public static LocalTime maintenant() { return LocalTime.now(ZONE).withNano(0); }
    public static LocalDateTime instant() { return LocalDateTime.now(ZONE).withNano(0); }
}
