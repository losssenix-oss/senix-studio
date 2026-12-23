# SENIX — Portfolio

Portfolio personnel construit avec HTML, CSS, JavaScript et Supabase.

## Structure

- `index.html` : portfolio public.
- `admin/login.html` : connexion à l'espace privé.
- `admin/dashboard.html` : gestion des projets (ajout, modification, suppression et publication).
- `css/` : styles du site.
- `js/` : affichage public et logique d'administration.
- `supabase/schema.sql` : tables, règles de sécurité et stockage des images.

## Configuration Supabase

1. Crée un projet Supabase.
2. Ouvre `supabase/schema.sql` et exécute son contenu dans **SQL Editor**.
3. Dans **Project Settings → API**, copie l'URL du projet et la clé publique (publishable/anon).
4. Remplace les deux valeurs de démonstration dans `js/supabase.js`.
5. Dans **Authentication → Users**, crée manuellement ton compte administrateur.
6. Désactive les inscriptions publiques dans les paramètres Authentication.

La clé publique Supabase est destinée à être utilisée dans le navigateur. N'ajoute jamais une clé `service_role` ou une clé secrète dans ce dépôt.

## Lancement

Ouvre `index.html` avec un serveur local (par exemple Live Server dans VS Code). L'espace admin se trouve à `/admin/login.html`.

Sans configuration Supabase, la vitrine s'affiche avec son état vide et l'administration indique qu'elle doit être configurée.

## Sécurité

La sécurité des données repose sur les politiques Row Level Security et Storage définies dans `supabase/schema.sql`. Pour ce portfolio personnel, crée uniquement le compte administrateur prévu et garde les inscriptions publiques désactivées.

## Types de projets

L'administration permet de publier deux types de réalisations :
- **Projet en ligne** : ouvre une URL publique (Netlify, Vercel, etc.).
- **Fichier téléchargeable** : propose au visiteur un fichier hébergé dans le bucket public `project-files` (limite : 50 Mo).

### Mise à niveau d'un projet Supabase existant

Si le projet Supabase est déjà configuré, exécute une seule fois le fichier `supabase/migration_project_delivery.sql` dans **Supabase → SQL Editor**. Cette migration ajoute les colonnes et le bucket nécessaires sans supprimer les projets existants. Les projets déjà enregistrés restent de type « En ligne » par défaut.

Pour une nouvelle installation, exécute le fichier complet `supabase/schema.sql`.

Les fichiers du bucket `project-files` sont publics afin que les visiteurs puissent les télécharger. Seul le compte SENIX administrateur peut téléverser, remplacer ou supprimer les fichiers via les politiques RLS.
