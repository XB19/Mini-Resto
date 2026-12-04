package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import tg.miniresto.model.ChargeFixe;
import java.util.List;

public interface ChargeFixeRepo extends JpaRepository<ChargeFixe, Long> {
    List<ChargeFixe> findByActifTrueOrderByIdAsc();
    List<ChargeFixe> findAllByOrderByIdAsc();
}
