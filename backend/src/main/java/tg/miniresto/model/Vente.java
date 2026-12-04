package tg.miniresto.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

/** Une vente (ou le total du jour en mode simple). */
@Entity
@Table(name = "vente", indexes = {@Index(columnList = "date_encaissement"), @Index(columnList = "date")})
public class Vente {
    public static final String PAYEE = "PAYEE";
    public static final String CREDIT = "CREDIT";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public LocalDate date;
    public LocalTime heure;
    public long montant;
    @Column(name = "plat_id")
    public Long platId;
    public String note;
    public String statut = PAYEE;
    @Column(name = "client_credit_id")
    public Long clientCreditId;
    /** Jour où l'argent est réellement entré dans la caisse (null tant que le client n'a pas payé). */
    @Column(name = "date_encaissement")
    public LocalDate dateEncaissement;
    public boolean supprime = false;
    /** Vente « total de la journée » saisie le soir (une seule par jour). */
    @Column(name = "total_jour", columnDefinition = "boolean default false")
    public boolean totalJour = false;
}
