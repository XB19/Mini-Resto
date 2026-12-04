package tg.miniresto.service;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tg.miniresto.model.Categorie;
import tg.miniresto.model.ChargeFixe;
import tg.miniresto.repo.ChargeFixeRepo;
import tg.miniresto.model.Plat;
import tg.miniresto.repo.CategorieRepo;
import tg.miniresto.repo.PlatRepo;

/** Au premier lancement : réglages, catégories et plats par défaut. */
@Component
public class DonneesInitiales implements CommandLineRunner {
    private final ParamService params;
    private final CategorieRepo categories;
    private final PlatRepo plats;
    private final ChargeFixeRepo charges;

    public DonneesInitiales(ParamService params, CategorieRepo categories, PlatRepo plats, ChargeFixeRepo charges) {
        this.params = params;
        this.categories = categories;
        this.plats = plats;
        this.charges = charges;
    }

    private void charge(String nom, long montant, int jour, String icone, String frequence) {
        ChargeFixe c = new ChargeFixe();
        c.nom = nom;
        c.montantMensuel = montant;
        c.jourEcheance = jour;
        c.icone = icone;
        c.frequence = frequence;
        c.dateDebut = Temps.aujourdhui();
        if (!c.parJour()) c.premiereEcheance = EnveloppeService.premiereEcheanceProposee(c, c.dateDebut);
        charges.save(c);
    }

    @Override
    @Transactional
    public void run(String... args) {
        params.initialiser();
        if (categories.count() == 0) {
            // Ce qu'il faut pour préparer l'ayimolou et ses accompagnements, puis les frais de préparation.
            String[][] defaut = {
                    {"Riz", "riz", "ingredient"}, {"Haricots", "haricot", "ingredient"},
                    {"Spaghetti", "soupe", "ingredient"}, {"Œufs", "oeuf", "ingredient"},
                    {"Saucisses", "viande", "ingredient"}, {"Poisson", "poisson", "ingredient"},
                    {"Huile", "goutte", "ingredient"}, {"Tomates", "legume", "ingredient"},
                    {"Oignons", "oignon", "ingredient"}, {"Piment", "piment", "ingredient"},
                    {"Salade (herbes)", "salade", "ingredient"}, {"Épices et cubes", "condiment", "ingredient"},
                    {"Gari", "bol", "ingredient"},
                    {"Gaz", "flamme", "frais"}, {"Eau", "eau", "frais"}, {"Charbon / bois", "bois", "frais"},
                    {"Sachets et emballages", "sac", "frais"}, {"Transport (marché)", "moto", "frais"},
                    {"Savon et nettoyage", "nettoyage", "frais"}, {"Autre", "carton", "frais"}};
            for (int i = 0; i < defaut.length; i++) {
                Categorie c = new Categorie();
                c.nom = defaut[i][0];
                c.icone = defaut[i][1];
                c.groupe = defaut[i][2];
                c.couleur = "#dc2626";
                c.ordre = i;
                categories.save(c);
            }
        }
        if (charges.count() == 0) {
            // Charges du resto (modifiables par le superviseur).
            charge("Loyer", 35_000, 5, "maison", "mois");
            charge("Salaire employé 1", 35_000, 31, "personne", "mois");
            charge("Salaire employé 2", 35_000, 31, "personne", "mois");
            charge("Épargne forcée", 5_000, 31, "tirelire", "jour");
        }
        if (plats.count() == 0) {
            Object[][] defaut = {{"Ayimolou", 500L, "riz"}, {"Ayimolou + œuf", 700L, "oeuf"}, {"Ayimolou complet", 1000L, "marmite"}, {"Boisson", 300L, "boisson"}};
            for (int i = 0; i < defaut.length; i++) {
                Plat p = new Plat();
                p.nom = (String) defaut[i][0];
                p.prix = (Long) defaut[i][1];
                p.icone = (String) defaut[i][2];
                p.ordre = i;
                plats.save(p);
            }
        }
    }
}
