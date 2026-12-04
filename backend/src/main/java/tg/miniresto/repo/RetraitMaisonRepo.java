package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tg.miniresto.model.RetraitMaison;
import java.time.LocalDate;
import java.util.List;

public interface RetraitMaisonRepo extends JpaRepository<RetraitMaison, Long> {
    @Query("select r from RetraitMaison r where r.supprime = false and r.date between ?1 and ?2 order by r.date desc, r.id desc")
    List<RetraitMaison> entre(LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(r.montant),0) from RetraitMaison r where r.supprime = false and r.date between ?1 and ?2")
    long total(LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(r.montant),0) from RetraitMaison r where r.supprime = false and r.date <= ?1")
    long totalJusqua(LocalDate fin);
}
