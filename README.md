# SENIX STUDIO

Portfolio personnel construit avec HTML, CSS, JavaScript et Supabase.

## Structure

- `index.html` : portfolio public.
- `admin/login.html` : connexion à l'espace privé.
- `admin/dashboard.html` : gestion des projets, publications et fichiers.
- `css/` et `admin/admin.css` : styles publics et administration.
- `js/` : initialisation Supabase, authentification, administration et vitrine.
- `supabase/schema.sql` : schéma complet pour une nouvelle installation.
- `supabase/migration_security_hardening.sql` : mise à niveau d'une installation existante.
- `tests/` : contrôles statiques automatisés.

## Configuration Supabase

1. Dans Supabase, crée un utilisateur administrateur depuis **Authentication → Users**.
2. Désactive les inscriptions publiques dans **Authentication → Settings**.
3. Active **Leaked password protection** dans les paramètres de sécurité Auth.
4. Dans **Project Settings → API**, copie l'URL et la clé publishable.
5. Remplace les valeurs de démonstration dans `js/supabase.js`.
6. Ajoute l'UUID de l'utilisateur administrateur dans `public.senix_admins` (voir la commande SQL commentée dans le schéma).
7. Active l'authentification multifacteur pour le compte administrateur lorsque cette option est disponible dans ton projet.

La clé publishable est conçue pour être exposée dans le navigateur. N'ajoute jamais une clé `service_role`, une clé secrète ou un mot de passe dans ce dépôt.

## Mise à niveau d'une installation existante

Avant toute modification de production, vérifie que tu disposes d'une sauvegarde récente de la base de données.

1. Fusionne la Pull Request après revue.
2. Ouvre `supabase/migration_security_hardening.sql`.
3. Exécute son contenu une seule fois dans **Supabase → SQL Editor**.
4. Vérifie dans Storage que `project-files` est bien privé et que `project-images` reste public.
5. Teste les cas décrits dans la section Vérification.

La migration conserve les projets et tente de récupérer `file_path` depuis les anciennes URL publiques. Les anciennes URL publiques de téléchargement ne doivent plus être utilisées : le site génère maintenant des liens signés de cinq minutes, uniquement pour les projets publiés.

**Important :** le bucket `project-files` devient privé. Toute ancienne URL publique directe cesse donc de fonctionner. Les fichiers actuellement présents ne sont pas supprimés.

## Types de projets

- **Projet en ligne** : le visiteur ouvre une URL HTTP(S), par exemple un site publié sur Netlify ou Vercel.
- **Fichier téléchargeable** : le fichier est conservé dans un bucket privé. Une URL signée temporaire est générée seulement quand le visiteur ouvre un projet publié.

Les formats acceptés par le formulaire sont PDF, ZIP, PNG, JPG, WEBP, TXT, CSV, JSON, Markdown, HTML, CSS, JavaScript et les formats Office courants. Limite : 50 Mo pour un fichier et 5 Mo pour une image.

Les vérifications côté navigateur améliorent l'expérience, mais ne remplacent pas l'analyse antivirus ou un contrôle serveur du contenu réel. Ne téléverse pas de fichiers sensibles ou inconnus.

## Importer des créations Canva

Dans l’administration, choisis « Projet en ligne » puis colle le lien de partage Canva en mode lecture. Les liens de design Canva compatibles sont affichés dans la fiche du projet, dans une intégration sécurisée. Les visiteurs doivent disposer des autorisations de partage nécessaires définies dans Canva. Les autres liens externes restent accessibles par le bouton d’ouverture.

Pour proposer aussi le téléchargement, exporte le design depuis Canva (par exemple en PDF, PNG ou JPG), puis ajoute le fichier avec le type « Fichier téléchargeable ». SENIX STUDIO ne copie pas le document source Canva et ne se connecte pas au compte Canva : l’aperçu dépend du lien de partage et de la prise en charge de l’intégration par Canva.

La colonne `embed_url` est ajoutée par la migration `supabase/migration_external_project_import.sql`. Exécute cette migration dans Supabase SQL Editor après le déploiement du code, avant d’enregistrer des projets Canva.

## Vérification locale

Avec Node.js 22 ou supérieur :

```bash
node --check js/supabase.js
node --check js/admin-auth.js
node --check js/admin.js
node --check js/main.js
node --test tests/*.test.mjs
```

Ouvre ensuite le site avec un serveur local, puis teste la connexion, les projets en ligne, les projets téléchargeables, les brouillons et les opérations de suppression.

## Déploiement

Le site statique peut rester hébergé sur GitHub Pages. Le déploiement du code ne lance pas automatiquement la migration SQL : celle-ci doit être appliquée dans Supabase avant d'utiliser les nouveaux téléchargements privés.
