package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

/** Argent réellement compté dans la boîte à la fin d'une journée (un seul comptage par jour). */
@Entity
@Table(name = "comptage", uniqueConstraints = @UniqueConstraint(columnNames = {"date"}))
public class Comptage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDate date;
    public LocalTime heure;
    public long montant;
    /** Argent compté moins argent attendu (négatif = il manque de l'argent). */
    public long ecart;
}
