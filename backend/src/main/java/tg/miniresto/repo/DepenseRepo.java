package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tg.miniresto.model.Depense;
import java.time.LocalDate;
import java.util.List;

public interface DepenseRepo extends JpaRepository<Depense, Long> {
    @Query("select d from Depense d where d.supprime = false and d.date between ?1 and ?2 order by d.date desc, d.heure desc, d.id desc")
    List<Depense> entre(LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(d.montant),0) from Depense d where d.supprime = false and d.date between ?1 and ?2")
    long total(LocalDate debut, LocalDate fin);

    @Query("select d from Depense d where d.supprime = false and d.date = ?1 and d.categorieId = ?2")
    List<Depense> duJourPourCategorie(LocalDate jour, Long categorieId);

    @Query("select max(d.date) from Depense d where d.supprime = false and d.date < ?1")
    LocalDate dernierJourAvant(LocalDate jour);

    @Query("select coalesce(sum(d.montant),0) from Depense d where d.supprime = false and d.date <= ?1")
    long totalJusqua(LocalDate fin);
}
