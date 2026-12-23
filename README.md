# Logiciel de gestion du mini resto

Application de bureau 100 % hors ligne : **React** (interface) + **Spring Boot** (serveur local) + **PostgreSQL** (base de données).

## Lancer le logiciel

Double-cliquez sur **`Lancer Mini Resto.bat`**.
Le serveur démarre en arrière-plan, puis une fenêtre s'ouvre directement sur l'écran du jour.
Pour avoir une icône sur le bureau, faites un clic droit sur le fichier, puis **Envoyer vers > Bureau (créer un raccourci)**.

Prérequis sur le PC : Java 17 ou plus récent, et PostgreSQL démarré (service `postgresql-x64-17`).

## Mot de passe de la base

Le mot de passe PostgreSQL **n'est pas dans le code**. Il est lu dans `backend/config/secret.properties`.
Ce fichier est exclu de git (`.gitignore`) : ne le partagez pas.

```properties
spring.datasource.password=...
```

Vous pouvez aussi utiliser la variable d'environnement `DB_PASSWORD`.

## Après une modification du code

Double-cliquez sur **`Construire.bat`** : il construit l'interface React dans `backend/src/main/resources/static`, puis le fichier `backend/target/miniresto-0.0.1-SNAPSHOT.jar`.

Pour développer :

- serveur : `cd backend && mvnw spring-boot:run`
- interface : `cd frontend && npm run dev`, puis ouvrez http://localhost:5173

## Tests

`cd backend && mvnw test` : les règles d'argent sont vérifiées sans base PostgreSQL, y compris une simulation de 4 mois.

## Premier réglage (superviseur)

1. Ouvrez **Superviseur**. Le code PIN par défaut est **1234** : changez-le tout de suite (onglet « Code PIN »).
2. **Réglages** : nom du resto, jours d'ouverture, fond de caisse de départ, plafond de confirmation.
3. **Achats (catégories)** : la liste des achats proposés le soir.
4. **Charges fixes** : par mois (loyer, salaires…) ou par jour (épargne).
   La première date à payer est choisie automatiquement : la prochaine, ou celle du mois suivant si elle tombe dans moins de 10 jours.

## Les comptes du soir

Rien n'est noté pendant le service. Le soir, la gérante touche **Faire mes comptes du soir** :

1. **Mes ventes** : tout l'argent reçu dans la journée. Les crédits remboursés ce jour-là sont déjà notés : le logiciel les retire pour ne pas les compter deux fois. « Je n'ai rien vendu » note 0.
2. **Mes achats** : elle touche l'image et tape le prix. Ses 8 achats les plus fréquents sont montrés en premier.
3. **Ma boîte** (facultatif) : elle compte l'argent réel, et le logiciel dit si le compte est juste. Le lendemain, le calcul repart de l'argent compté.
4. **Le résultat** : gagné ou perdu, combien mettre de côté, combien il doit y avoir dans la boîte.

Un soir oublié est rappelé à l'accueil. La gérante peut noter ou corriger aujourd'hui et les 2 jours d'avant (`JOURS_LIBRES` dans `ParamService.java`). Pour un jour plus ancien : Superviseur > Jours passés.

## Règles de calcul

- **R1, part du jour** (`EnveloppeService.java`) : ce qui reste à réunir, divisé par les jours d'ouverture restants avant la date à payer. Elle est mise de côté seulement si des ventes sont notées, et jamais au-delà de l'argent de la boîte.
- **Paiement en retard** : il reste affiché jusqu'à « J'ai payé », sans empêcher de préparer le mois suivant.
- **R2, R3, R5, bilans** (`BilanService.java`) : gagné = ventes − achats − mis de côté − différence sur les charges payées. Le calcul est le même pour un jour, une semaine et un mois : le mois est toujours la somme de ses jours.
- **R4, boîte** (`CaisseService.java`) : fond de départ + ventes − achats − charges payées − argent pris pour la maison + écarts des comptages précédents.

Impression, PDF et Excel : Superviseur > Rapports.

## Sauvegardes

- **Automatiques**, dans `C:\Users\<vous>\MiniResto\sauvegardes` : une à chaque démarrage et une chaque soir à 22 h si le PC est allumé. Fermer la fenêtre n'arrête pas le logiciel, il reste prêt en arrière-plan. Les 30 dernières sont gardées.
- **Sur clé USB** : Superviseur > Sauvegarde. Un point orange s'affiche à côté de « Superviseur » si aucune sauvegarde sur clé n'a été faite depuis 7 jours.
- **Restauration** : Superviseur > Sauvegarde. Le logiciel affiche la date et le nombre de lignes, puis sauvegarde la base actuelle avant de la remplacer.
- **Code PIN** : il n'est jamais écrit dans une sauvegarde, et une restauration garde le code actuel. Les sauvegardes faites avec l'ancienne version, elles, le contiennent encore.

Pour restaurer sur un autre PC : installez PostgreSQL, créez une base `miniresto`, lancez le logiciel, puis restaurez le fichier de la clé.

## Images

Les dessins des achats sont dans `frontend/public/images` (Fluent Emoji de Microsoft, licence MIT). Vous pouvez les remplacer par de vraies photos.
