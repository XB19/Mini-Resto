package tg.miniresto.model;

import jakarta.persistence.*;

/** Réglage clé / valeur. */
@Entity
@Table(name = "parametre")
public class Parametre {
    @Id
    public String cle;
    @Column(length = 2000)
    public String valeur;

    public Parametre() {}
    public Parametre(String cle, String valeur) { this.cle = cle; this.valeur = valeur; }
}
