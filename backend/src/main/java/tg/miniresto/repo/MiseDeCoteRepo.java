package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tg.miniresto.model.MiseDeCote;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MiseDeCoteRepo extends JpaRepository<MiseDeCote, Long> {
    Optional<MiseDeCote> findByDateAndChargeFixeId(LocalDate date, Long chargeFixeId);
    List<MiseDeCote> findByDate(LocalDate date);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.chargeFixeId = ?1 and m.echeance = ?2")
    long totalPourEcheance(Long chargeFixeId, LocalDate echeance);

    /** Tout ce qui a été mis de côté pour une charge jusqu'à un jour (inclus). */
    @Query("select m from MiseDeCote m where m.chargeFixeId = ?1 and m.date <= ?2")
    List<MiseDeCote> jusqua(Long chargeFixeId, LocalDate fin);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.chargeFixeId = ?1")
    long totalCharge(Long chargeFixeId);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.chargeFixeId = ?1 and m.date between ?2 and ?3")
    long totalChargeEntre(Long chargeFixeId, LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.date between ?1 and ?2")
    long total(LocalDate debut, LocalDate fin);
}
