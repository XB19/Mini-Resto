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

## Premier réglage (superviseur)

1. Ouvrez **Superviseur**. Le code PIN par défaut est **1234** : changez-le tout de suite (onglet « Code PIN »).
2. **Réglages** : nom du resto, jours d'ouverture, fond de caisse de départ, plafond de confirmation.
3. **Achats (catégories)** : la liste des achats proposés le soir (ingrédients et frais de préparation).
4. **Charges fixes** : par mois (loyer, salaires…) ou par jour (épargne forcée).
   La première échéance est choisie automatiquement : la prochaine, ou celle du mois suivant si elle tombe dans moins de 10 jours. Vous pouvez aussi la fixer vous-même.

## Fonctionnement d'une journée

Rien n'est noté pendant le service. Le soir, depuis l'accueil, la gérante fait le **bilan du soir** en 3 étapes :

1. **Mes ventes** : le total de l'argent encaissé dans la journée (un seul montant).
2. **Mes achats** : elle touche chaque achat (riz, haricots, spaghetti, œufs, saucisses, salade, oignons, gaz, eau…) et tape son prix. Le bouton « Reprendre les achats du … » recopie ceux du dernier jour.
3. **Le résultat** : calculé tout seul. Ventes − achats − part du jour des charges = argent gagné, avec le minimum qu'il fallait vendre.

Charges installées par défaut (modifiables dans Superviseur > Charges fixes) :

- Loyer : 35 000 FCFA par mois.
- Deux salaires : 35 000 FCFA par mois chacun.
- Épargne forcée : 5 000 FCFA par jour d'ouverture.

La part du jour des charges mensuelles se calcule avec la règle R1 : ce qui reste à réunir, divisé par les jours d'ouverture restants avant l'échéance.

## Ce que fait le logiciel

| Module | Où |
|---|---|
| F1 Ventes : total du jour (crédits à part) | Bilan du soir, étape 1 |
| F2 Achats du jour, prix par article | Bilan du soir, étape 2 |
| F3 Enveloppes et « J'ai payé » | « Mes enveloppes » |
| F4 Résultat du jour et caisse attendue | Bilan du soir, étape 3 ; Bilans > Jour |
| F5 Bilans semaine et mois, graphique, comparaison | Bilans |
| F6 Impression, PDF, export Excel | Bilans (boutons en haut) |
| F7 Crédits clients | Crédits |
| F8 Paramètres, sauvegarde, restauration, historique | Superviseur (PIN) |

Règles de calcul (section 5 du cahier des charges) :

- **R1** dans `backend/.../service/EnveloppeService.java` ;
- **R2 à R5** dans `backend/.../service/BilanService.java`.

## Sauvegardes

- **Automatiques**, dans `C:\Users\<vous>\MiniResto\sauvegardes` : une à chaque démarrage, une chaque soir à 22 h et une à la fermeture normale. Les 30 dernières sont gardées.
- **Sur clé USB** : bouton « Sauvegarder sur ma clé ». Un rappel s'affiche si aucune sauvegarde sur clé n'a été faite depuis 7 jours.
- **Restauration** : Superviseur > Sauvegarde. Le logiciel affiche la date et le nombre de lignes, puis sauvegarde la base actuelle avant de la remplacer.

Pour restaurer sur un autre PC : installez PostgreSQL, créez une base `miniresto`, lancez le logiciel, puis restaurez le fichier de la clé.
