package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

/** Argent pris dans la caisse pour la maison. */
@Entity
@Table(name = "retrait_maison")
public class RetraitMaison {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDate date;
    public LocalTime heure;
    public long montant;
    public String note;
    public boolean supprime = false;
}
