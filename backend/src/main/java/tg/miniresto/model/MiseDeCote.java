package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;

/** Part mise de côté un jour donné pour une charge fixe. */
@Entity
@Table(name = "mise_de_cote", uniqueConstraints = @UniqueConstraint(columnNames = {"date", "charge_fixe_id"}))
public class MiseDeCote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDate date;
    @Column(name = "charge_fixe_id")
    public Long chargeFixeId;
    public long montant;
    /** Échéance visée par cette mise de côté. */
    @Column(name = "echeance")
    public LocalDate echeance;
}
