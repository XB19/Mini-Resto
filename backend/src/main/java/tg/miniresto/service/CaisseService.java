package tg.miniresto.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tg.miniresto.model.Comptage;
import tg.miniresto.repo.ComptageRepo;
import tg.miniresto.repo.DepenseRepo;
import tg.miniresto.repo.PaiementChargeRepo;
import tg.miniresto.repo.RetraitMaisonRepo;
import tg.miniresto.repo.VenteRepo;

import java.time.LocalDate;
import java.util.List;

/** R4 — Argent qui doit être dans la boîte, et comptage réel du soir. */
@Service
public class CaisseService {
    private final VenteRepo ventes;
    private final DepenseRepo depenses;
    private final PaiementChargeRepo paiements;
    private final RetraitMaisonRepo retraits;
    private final ComptageRepo comptages;
    private final ParamService params;

    public CaisseService(VenteRepo ventes, DepenseRepo depenses, PaiementChargeRepo paiements, RetraitMaisonRepo retraits,
                         ComptageRepo comptages, ParamService params) {
        this.ventes = ventes;
        this.depenses = depenses;
        this.paiements = paiements;
        this.retraits = retraits;
        this.comptages = comptages;
        this.params = params;
    }

    /** Argent attendu à la fin du jour d, d'après ce qui est noté et les écarts déjà constatés les jours d'avant. */
    public long attendue(LocalDate d) {
        return params.getLong(ParamService.FOND_DEPART) + ventes.totalEncaisseJusqua(d) - depenses.totalJusqua(d)
                - paiements.totalJusqua(d) - retraits.totalJusqua(d) + comptages.totalEcartsAvant(d);
    }

    /** Argent réellement disponible à la fin du jour d (l'écart du soir compris). */
    public long reelle(LocalDate d) {
        return attendue(d) + comptages.findByDate(d).map(c -> c.ecart).orElse(0L);
    }

    /** Enregistre l'argent compté dans la boîte : l'écart est gardé, et la suite repart de l'argent réel. */
    @Transactional
    public Comptage compter(LocalDate d, long montant) {
        if (montant < 0) throw Erreur.invalide("Le montant ne peut pas être négatif.");
        if (montant > 0) Erreur.verifierMontant(montant);
        long ecart = montant - attendue(d);
        Comptage c = comptages.findByDate(d).orElseGet(Comptage::new);
        c.date = d;
        c.heure = Temps.maintenant();
        c.montant = montant;
        c.ecart = ecart;
        return comptages.save(c);
    }

    /**
     * Correction de ce qui est noté au jour d (l'argent de la boîte, lui, n'a pas bougé) :
     * l'écart du premier comptage fait à partir de ce jour absorbe la différence.
     */
    @Transactional
    public void corriger(LocalDate d, Runnable correction) {
        LocalDate jour = d == null ? Temps.aujourdhui() : d;
        List<Comptage> suivants = comptages.depuis(jour);
        if (suivants.isEmpty()) { correction.run(); return; }
        Comptage c = suivants.get(0);
        long avant = attendue(c.date);
        correction.run();
        c.ecart -= attendue(c.date) - avant;
        comptages.save(c);
    }
}
