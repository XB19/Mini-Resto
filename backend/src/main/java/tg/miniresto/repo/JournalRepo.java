package tg.miniresto.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import tg.miniresto.model.Journal;
import java.util.List;

public interface JournalRepo extends JpaRepository<Journal, Long> {
    List<Journal> findTop200ByOrderByIdDesc();
}
