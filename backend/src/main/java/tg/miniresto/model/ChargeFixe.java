package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;

/** Charge fixe mensuelle (loyer, électricité...). */
@Entity
@Table(name = "charge_fixe")
public class ChargeFixe {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String nom;
    @Column(name = "montant_mensuel")
    public long montantMensuel;
    @Column(name = "jour_echeance")
    public int jourEcheance;
    public String icone;
    public boolean actif = true;
    /** Date à partir de laquelle on commence à mettre de côté. */
    @Column(name = "date_debut")
    public LocalDate dateDebut;
    /** Première échéance que l'enveloppe prépare. */
    @Column(name = "premiere_echeance")
    public LocalDate premiereEcheance;
    /** mois : montant par mois avec une échéance (loyer, salaire…) ; jour : montant fixe chaque jour d'ouverture (épargne). */
    @Column(columnDefinition = "varchar(10) default 'mois'")
    public String frequence = "mois";

    public boolean parJour() { return "jour".equals(frequence); }
}
