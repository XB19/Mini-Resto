package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

/** Une dépense du quotidien. */
@Entity
@Table(name = "depense", indexes = @Index(columnList = "date"))
public class Depense {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDate date;
    public LocalTime heure;
    public long montant;
    @Column(name = "categorie_id")
    public Long categorieId;
    public String note;
    @Column(name = "enveloppe_id")
    public Long enveloppeId;
    public boolean supprime = false;
}
