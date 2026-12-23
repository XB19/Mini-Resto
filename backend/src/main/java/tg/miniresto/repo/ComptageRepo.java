package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tg.miniresto.model.Comptage;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ComptageRepo extends JpaRepository<Comptage, Long> {
    Optional<Comptage> findByDate(LocalDate date);

    /** Écarts constatés avant un jour : la caisse attendue repart de l'argent réellement compté. */
    @Query("select coalesce(sum(c.ecart),0) from Comptage c where c.date < ?1")
    long totalEcartsAvant(LocalDate jour);

    @Query("select c from Comptage c where c.date >= ?1 order by c.date asc")
    List<Comptage> depuis(LocalDate jour);
}
