package tg.miniresto.model;

import jakarta.persistence.*;

/** Client qui paie plus tard. */
@Entity
@Table(name = "client_credit")
public class ClientCredit {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String nom;
    public String telephone;
}
