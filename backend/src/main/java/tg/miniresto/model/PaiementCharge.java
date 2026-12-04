package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;

/** Paiement réel d'une charge fixe (vide l'enveloppe). */
@Entity
@Table(name = "paiement_charge")
public class PaiementCharge {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDate date;
    @Column(name = "charge_fixe_id")
    public Long chargeFixeId;
    /** Échéance payée. */
    public LocalDate echeance;
    /** Mois de l'échéance, format AAAA-MM. */
    public String mois;
    @Column(name = "montant_paye")
    public long montantPaye;
    public boolean supprime = false;
}
