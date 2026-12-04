package tg.miniresto.model;

import jakarta.persistence.*;

/** Un plat vendu (bouton du mode détaillé). */
@Entity
@Table(name = "plat")
public class Plat {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String nom;
    public long prix;
    public String icone;
    public boolean actif = true;
    public int ordre;
}
