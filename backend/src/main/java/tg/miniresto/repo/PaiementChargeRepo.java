package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import tg.miniresto.model.PaiementCharge;
import java.time.LocalDate;
import java.util.List;

public interface PaiementChargeRepo extends JpaRepository<PaiementCharge, Long> {
    @Query("select p from PaiementCharge p where p.supprime = false and p.chargeFixeId = ?1 and p.echeance = ?2")
    List<PaiementCharge> pourEcheance(Long chargeFixeId, LocalDate echeance);

    @Query("select p from PaiementCharge p where p.supprime = false and p.chargeFixeId = ?1 and p.mois = ?2")
    List<PaiementCharge> pourMois(Long chargeFixeId, String mois);

    @Query("select p from PaiementCharge p where p.supprime = false and p.date between ?1 and ?2 order by p.date desc, p.id desc")
    List<PaiementCharge> entre(LocalDate debut, LocalDate fin);

    @Query("select coalesce(sum(p.montantPaye),0) from PaiementCharge p where p.supprime = false and p.chargeFixeId = ?1")
    long totalCharge(Long chargeFixeId);

    @Query("select p from PaiementCharge p where p.supprime = false and p.chargeFixeId = ?1 and p.date <= ?2")
    List<PaiementCharge> jusqua(Long chargeFixeId, LocalDate fin);

    @Query("select coalesce(sum(p.montantPaye),0) from PaiementCharge p where p.supprime = false and p.date <= ?1")
    long totalJusqua(LocalDate fin);
}
