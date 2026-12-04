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

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.chargeFixeId = ?1 and m.echeance = ?2 and m.date < ?3")
    long totalPourEcheanceAvant(Long chargeFixeId, LocalDate echeance, LocalDate avant);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.chargeFixeId = ?1")
    long totalCharge(Long chargeFixeId);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.chargeFixeId = ?1 and m.date between ?2 and ?3")
    long totalChargeEntre(Long chargeFixeId, LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(m.montant),0) from MiseDeCote m where m.date between ?1 and ?2")
    long total(LocalDate debut, LocalDate fin);
}
