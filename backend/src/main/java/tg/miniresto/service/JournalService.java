package tg.miniresto.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import tg.miniresto.model.Journal;
import tg.miniresto.repo.JournalRepo;

/** Trace toutes les corrections et suppressions. */
@Service
public class JournalService {
    private final JournalRepo repo;
    private final ObjectMapper json;

    public JournalService(JournalRepo repo, ObjectMapper json) { this.repo = repo; this.json = json; }

    public void tracer(String action, String table, Long ligneId, Object ancienneValeur, String auteur) {
        Journal j = new Journal();
        j.dateHeure = Temps.instant();
        j.action = action;
        j.table = table;
        j.ligneId = ligneId;
        try { j.ancienneValeur = ancienneValeur == null ? null : json.writeValueAsString(ancienneValeur); }
        catch (Exception e) { j.ancienneValeur = String.valueOf(ancienneValeur); }
        j.auteur = auteur;
        repo.save(j);
    }
}
