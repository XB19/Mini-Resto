package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import tg.miniresto.model.Plat;
import java.util.List;

public interface PlatRepo extends JpaRepository<Plat, Long> {
    List<Plat> findAllByOrderByOrdreAscIdAsc();
}
