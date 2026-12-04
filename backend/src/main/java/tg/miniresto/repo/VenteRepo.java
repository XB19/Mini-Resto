package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tg.miniresto.model.Vente;
import java.time.LocalDate;
import java.util.List;

public interface VenteRepo extends JpaRepository<Vente, Long> {
    @Query("select v from Vente v where v.supprime = false and (v.date = ?1 or v.dateEncaissement = ?1) order by v.heure desc, v.id desc")
    List<Vente> duJour(LocalDate jour);

    @Query("select v from Vente v where v.supprime = false and v.dateEncaissement between ?1 and ?2")
    List<Vente> encaisseesEntre(LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(v.montant),0) from Vente v where v.supprime = false and v.dateEncaissement between ?1 and ?2")
    long totalEncaisse(LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(v.montant),0) from Vente v where v.supprime = false and v.dateEncaissement is not null and v.dateEncaissement <= ?1")
    long totalEncaisseJusqua(LocalDate fin);

    @Query("select v from Vente v where v.supprime = false and v.statut = 'CREDIT' order by v.date asc, v.id asc")
    List<Vente> creditsEnCours();

    @Query("select v from Vente v where v.supprime = false and v.statut = 'CREDIT' and v.date <= ?1")
    List<Vente> creditsEnCoursAu(LocalDate jour);

    @Query("select coalesce(sum(v.montant),0) from Vente v where v.supprime = false and v.statut = 'CREDIT'")
    long totalCredits();

    @Query("select v from Vente v where v.supprime = false and v.totalJour = true and v.date = ?1")
    List<Vente> totalDuJour(LocalDate jour);

    @Query("select min(v.date) from Vente v where v.supprime = false")
    LocalDate premiereDate();
}
