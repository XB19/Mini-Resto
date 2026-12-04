package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import tg.miniresto.model.Categorie;
import java.util.List;

public interface CategorieRepo extends JpaRepository<Categorie, Long> {
    List<Categorie> findAllByOrderByOrdreAscIdAsc();
}
