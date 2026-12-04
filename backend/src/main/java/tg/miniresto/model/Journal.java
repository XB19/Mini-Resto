package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Historique des corrections et suppressions. */
@Entity
@Table(name = "journal")
public class Journal {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "date_heure")
    public LocalDateTime dateHeure;
    public String action;
    @Column(name = "nom_table")
    public String table;
    @Column(name = "ligne_id")
    public Long ligneId;
    @Column(name = "ancienne_valeur", length = 4000)
    public String ancienneValeur;
    public String auteur;
}
