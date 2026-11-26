# NextBusiness — première base de développement

Cette version est le **socle initial** du projet : page d'accueil, inscription, connexion et création d'un espace entreprise. Elle n'est pas encore le logiciel complet de gestion.

## 1. Ce qu'il faut préparer
- Un compte Supabase : https://supabase.com/
- Node.js installé sur l'ordinateur ou dans Termux.
- Un compte GitHub et un compte Vercel pour le déploiement (facultatifs pour le test local).

## 2. Créer la base de données
1. Créez un projet dans Supabase.
2. Ouvrez **SQL Editor**.
3. Ouvrez le fichier `supabase/schema.sql` de ce projet.
4. Copiez tout son contenu dans SQL Editor puis cliquez sur **Run**.
5. Dans Supabase, ouvrez **Project Settings > API** et récupérez l'URL du projet et la clé `anon` / publishable.

## 3. Configurer l'application
1. Renommez `.env.example` en `.env.local`.
2. Remplacez les valeurs par votre URL Supabase et votre clé publique.
3. Dans le terminal, à la racine du projet, exécutez :

```bash
npm install
npm run dev
```

4. Ouvrez `http://localhost:3000`.

## 4. Parcours de test
1. Ouvrir **Créer un compte**.
2. Créer un compte avec une adresse e-mail et un mot de passe d'au moins 8 caractères.
3. Si la confirmation e-mail Supabase est activée, confirmer l'adresse.
4. Se connecter.
5. Créer un espace entreprise (nom, activité, devise).
6. Vérifier que l'espace affiche les informations de l'entreprise.

## 5. Sécurité
- La base utilise PostgreSQL et Row Level Security (RLS).
- Les entreprises et leurs membres sont séparés par les politiques de sécurité.
- La clé `service_role` Supabase ne doit jamais être mise dans une application web ou Android.
- Avant la mise en production, les politiques devront être auditées et complétées (invitation d'employés, changement de rôles, suppression, récupération de compte, journal d'audit, limitation des accès).

## 6. Prochain développement
Après validation de l'inscription et de la création d'entreprise :
1. module Produits ;
2. mouvements de stock ;
3. ventes et reçus ;
4. caisse, dépenses et créances ;
5. rapports et gestion des employés ;
6. application Android partageant la même API et base de données.

## Important
Cette livraison est un **prototype technique de départ**. Les paiements, abonnements, applications Android, fonctionnement hors connexion et intégrations Mobile Money ne sont pas encore implémentés.
