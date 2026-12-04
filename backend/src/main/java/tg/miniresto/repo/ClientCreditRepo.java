package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import tg.miniresto.model.ClientCredit;
import java.util.Optional;

public interface ClientCreditRepo extends JpaRepository<ClientCredit, Long> {
    Optional<ClientCredit> findFirstByNomIgnoreCase(String nom);
}
