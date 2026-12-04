package tg.miniresto.model;

import jakarta.persistence.*;

/** Catégorie de dépense du quotidien. */
@Entity
@Table(name = "categorie")
public class Categorie {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String nom;
    public String icone;
    public String couleur;
    public boolean actif = true;
    public int ordre;
    /** ingredient (ce qu'on cuisine) ou frais (gaz, eau, charbon…). */
    @Column(columnDefinition = "varchar(20) default 'ingredient'")
    public String groupe = "ingredient";
}
