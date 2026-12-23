package tg.miniresto.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tg.miniresto.model.*;
import tg.miniresto.repo.*;
import tg.miniresto.web.ApiController;
import tg.miniresto.web.JourneeController;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Règles d'argent du resto, vérifiées sans base PostgreSQL. */
class ReglesTest {
    private static final LocalDate LUNDI = LocalDate.of(2027, 1, 4);
    private static final long RIZ = 1;

    private final VenteRepo ventes = BaseEnMemoire.de(VenteRepo.class);
    private final DepenseRepo depenses = BaseEnMemoire.de(DepenseRepo.class);
    private final MiseDeCoteRepo mises = BaseEnMemoire.de(MiseDeCoteRepo.class);
    private final PaiementChargeRepo paiements = BaseEnMemoire.de(PaiementChargeRepo.class);
    private final RetraitMaisonRepo retraits = BaseEnMemoire.de(RetraitMaisonRepo.class);
    private final ChargeFixeRepo charges = BaseEnMemoire.de(ChargeFixeRepo.class);
    private final CategorieRepo categories = BaseEnMemoire.de(CategorieRepo.class);
    private final ComptageRepo comptages = BaseEnMemoire.de(ComptageRepo.class);
    private final PlatRepo plats = BaseEnMemoire.de(PlatRepo.class);
    private final ClientCreditRepo clients = BaseEnMemoire.de(ClientCreditRepo.class);

    private final ParamService params = new ParamService(BaseEnMemoire.de(ParametreRepo.class));
    private final CaisseService caisse = new CaisseService(ventes, depenses, paiements, retraits, comptages, params);
    private final EnveloppeService enveloppes = new EnveloppeService(charges, mises, paiements, ventes, params, caisse);
    private final BilanService bilans = new BilanService(ventes, depenses, mises, paiements, retraits, charges, categories, plats,
            params, enveloppes, caisse, comptages);
    private final JournalService journal = new JournalService(BaseEnMemoire.de(JournalRepo.class), new ObjectMapper());
    private final JourneeController journee = new JourneeController(ventes, depenses, categories, params, bilans, journal, enveloppes, caisse);
    private final ApiController api = new ApiController(ventes, depenses, retraits, paiements, clients, plats, categories, charges,
            params, enveloppes, bilans, journal, caisse);

    @BeforeEach
    void ouvrir() {
        le(LUNDI);
        new DonneesInitiales(params, categories, charges).run();
    }

    @AfterEach
    void fermer() { Temps.horloge = Clock.system(Temps.ZONE); }

    private void le(LocalDate d) { Temps.horloge = Clock.fixed(d.atTime(20, 0).atZone(Temps.ZONE).toInstant(), Temps.ZONE); }
    private void ventes(LocalDate d, long m) { journee.ventes(new JourneeController.Montant(m, null), null, d); }
    private void achat(LocalDate d, long m) { journee.depense(RIZ, new JourneeController.Montant(m, null), null, d); }
    private long gagne(LocalDate d) { return (long) bilans.jour(d).get("gagne"); }
    private long caisse(LocalDate d, String cle) { return (long) bilans.caisse(d).get(cle); }
    private long credit(long m) {
        return (long) api.vendre(new ApiController.VenteDemande(m, null, null, true, null, "Koffi", null, 1)).get(0).get("id");
    }
    private Map<String, Object> carte(String nom, LocalDate echeance) {
        return enveloppes.etat(Temps.aujourdhui()).stream()
                .filter(e -> nom.equals(e.get("nom")) && echeance.equals(e.get("echeance"))).findFirst().orElse(null);
    }

    @Test
    void sansVenteRienNEstMisDeCote() {
        assertEquals(0L, bilans.jour(LUNDI).get("misDeCote"));
        assertEquals(9_300L, bilans.jour(LUNDI).get("partPrevue"));
        ventes(LUNDI, 0);
        assertEquals(0L, journee.journee(LUNDI).get("totalVentes"));
        assertEquals(0L, gagne(LUNDI));
        assertEquals(0L, caisse(LUNDI, "dansEnveloppes"));
    }

    @Test
    void onNeMetPasDeCotePlusQueLArgentDeLaBoite() {
        ventes(LUNDI, 10_000);
        achat(LUNDI, 8_000);
        Map<String, Object> b = bilans.jour(LUNDI);
        assertEquals(2_000L, b.get("misDeCote"));
        assertEquals(7_300L, b.get("manqueCharges"));
        assertEquals(17_300L, b.get("seuil"));
        assertEquals(0L, caisse(LUNDI, "utilisable"));
    }

    @Test
    void uneChargeModifieeLePremierJourChangeLaPartDuJour() {
        ventes(LUNDI, 30_000);
        ChargeFixe loyer = charges.findAllByOrderByIdAsc().get(0);
        loyer.montantMensuel = 70_000;
        charges.save(loyer);
        assertEquals(10_500L, bilans.jour(LUNDI).get("misDeCote")); // loyer 2 500 au lieu de 1 300
    }

    @Test
    void unCreditRembourseNeComptePasDeuxFois() {
        ventes(LUNDI, 30_000);
        long id = credit(2_000);
        le(LUNDI.plusDays(1));
        api.creditPaye(id);
        ventes(LUNDI.plusDays(1), 32_000); // elle compte tout l'argent reçu, remboursement compris
        assertEquals(32_000L, bilans.jour(LUNDI.plusDays(1)).get("ventes"));
        assertEquals(62_000L, caisse(LUNDI.plusDays(1), "attendue"));
        assertThrows(ResponseStatusException.class, () -> ventes(LUNDI.plusDays(1), 1_000));
    }

    @Test
    void oublierJAiPayeNeBloquePasLeMoisSuivant() {
        LocalDate finJanvier = LocalDate.of(2027, 1, 31), finFevrier = LocalDate.of(2027, 2, 28);
        for (LocalDate d = LUNDI; !d.isAfter(LocalDate.of(2027, 2, 27)); d = d.plusDays(1)) {
            le(d);
            if (d.getDayOfWeek() != DayOfWeek.SUNDAY) ventes(d, 30_000);
        }
        assertEquals(true, carte("Salaire employé 1", finJanvier).get("enRetard"));
        assertEquals(35_000L, carte("Salaire employé 1", finJanvier).get("reuni"));
        assertEquals(35_000L, carte("Salaire employé 1", finFevrier).get("reuni"));
        long salaire = charges.findAllByOrderByIdAsc().get(1).id;
        assertEquals(finJanvier, enveloppes.payer(salaire, null, null).echeance); // le plus ancien d'abord
        assertThrows(ResponseStatusException.class, () -> enveloppes.payer(salaire, null, finJanvier));
        assertNull(carte("Salaire employé 1", finJanvier));
        assertNotNull(carte("Salaire employé 1", finFevrier));
    }

    @Test
    void uneFacturePlusCherePeseSurLeResultatDuJour() {
        ventes(LUNDI, 100_000);
        long avant = gagne(LUNDI);
        enveloppes.payer(charges.findAllByOrderByIdAsc().get(0).id, 35_000L, null); // 1 300 seulement dans l'enveloppe
        assertEquals(avant - 33_700, gagne(LUNDI));
    }

    @Test
    void lEpargneDeposeeSortDesEnveloppesSansEtreUnePerte() {
        ventes(LUNDI, 30_000);
        long gagne = gagne(LUNDI), utilisable = caisse(LUNDI, "utilisable");
        long epargne = charges.findAllByOrderByIdAsc().get(3).id;
        assertThrows(ResponseStatusException.class, () -> enveloppes.payer(epargne, 6_000L, null));
        enveloppes.payer(epargne, null, null);
        assertEquals(gagne, gagne(LUNDI));
        assertEquals(utilisable, caisse(LUNDI, "utilisable"));
        assertEquals(4_300L, caisse(LUNDI, "dansEnveloppes"));
    }

    @Test
    void laGeranteRattrapeUnSoirOublieMaisPasLesVieuxJours() {
        ventes(LUNDI, 30_000);
        le(LUNDI.plusDays(2));
        assertEquals(List.of(LUNDI.plusDays(1)), api.etat().get("joursOublies"));
        ventes(LUNDI.plusDays(1), 25_000);
        achat(LUNDI.plusDays(1), 10_000);
        assertEquals(List.of(), api.etat().get("joursOublies"));
        assertTrue((long) bilans.jour(LUNDI.plusDays(1)).get("misDeCote") > 0);
        le(LUNDI.plusDays(3));
        assertThrows(ResponseStatusException.class, () -> ventes(LUNDI, 1_000));
        assertDoesNotThrow(() -> journee.ventes(new JourneeController.Montant(31_000L, null), "1234", LUNDI));
    }

    @Test
    void leComptageGardeLEcartEtLaSuiteRepartDeLArgentReel() {
        ventes(LUNDI, 30_000);
        journee.compter(new JourneeController.Montant(29_500L, null), null, LUNDI);
        assertEquals(-500L, caisse(LUNDI, "ecart"));
        // Elle avait mal noté : la correction explique l'écart, l'argent compté ne bouge pas.
        ventes(LUNDI, 29_500);
        assertEquals(0L, caisse(LUNDI, "ecart"));
        ventes(LUNDI, 30_000);
        le(LUNDI.plusDays(1));
        ventes(LUNDI.plusDays(1), 10_000);
        assertEquals(39_500L, caisse(LUNDI.plusDays(1), "attendue"));
    }

    /** Quatre mois au hasard : les bilans, la boîte et les enveloppes doivent toujours raconter la même histoire. */
    @Test
    void lesChiffresRestentDAccordEntreEux() {
        for (int graine = 0; graine < 15; graine++) simuler(new Random(graine), graine);
    }

    private void simuler(Random h, int graine) {
        ReglesTest t = new ReglesTest();
        t.ouvrir();
        List<Long> credits = new ArrayList<>();
        LocalDate fin = LocalDate.of(2027, 4, 30);
        for (LocalDate d = LUNDI; !d.isAfter(fin); d = d.plusDays(1)) {
            t.le(d);
            if (h.nextInt(10) == 0) credits.add(t.credit(500 + h.nextInt(20) * 100));
            if (!credits.isEmpty() && h.nextInt(6) == 0) t.api.creditPaye(credits.remove(0));
            if (h.nextInt(12) == 0) {
                Map<String, Object> e = t.enveloppes.etat(d).get(0);
                t.enveloppes.payer((long) e.get("chargeId"), 30_000L + h.nextInt(10) * 1_000, (LocalDate) e.get("echeance"));
            }
            LocalDate note = h.nextInt(8) == 0 && d.isAfter(LUNDI.plusDays(2)) ? d.minusDays(1 + h.nextInt(2)) : d;
            if (h.nextInt(9) != 0) {
                t.ventes(note, 5_000 + h.nextInt(40) * 1_000);
                t.achat(note, h.nextInt(20) * 1_000);
            }
            if (h.nextInt(5) == 0) t.journee.compter(new JourneeController.Montant(Math.max(0, t.caisse(d, "attendue") + h.nextInt(5) * 100 - 200), null), null, d);
            if (h.nextInt(10) == 0) {
                long libre = t.caisse(d, "utilisable");
                if (libre > 0) t.api.retirer(new ApiController.RetraitDemande(1 + libre / 3, null));
            }
        }
        long total = 0;
        for (LocalDate d = LUNDI; !d.isAfter(fin); d = d.plusDays(1)) total += t.gagne(d);
        long mois = 0;
        for (int m = 1; m <= 4; m++) mois += (long) t.bilans.periode("mois", LocalDate.of(2027, m, 15)).get("benefice");
        assertEquals(total, mois, "Le mois est la somme de ses jours (graine " + graine + ")");
        long ecarts = t.comptages.totalEcartsAvant(fin.plusDays(1));
        assertEquals(total - t.retraits.totalJusqua(fin) + ecarts, t.caisse(fin, "utilisable"),
                "Argent libre = gagné − pris pour la maison + écarts (graine " + graine + ")");
    }
}
