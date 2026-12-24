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

1. Ouvre `supabase/migration_security_hardening.sql` et exécute son contenu une seule fois dans **Supabase → SQL Editor** si cette migration de sécurité n'a pas déjà été appliquée.
2. Ouvre `supabase/migration_add_github_url.sql` et exécute son contenu dans **Supabase → SQL Editor** pour ajouter la colonne des liens GitHub.
3. Vérifie dans Storage que `project-files` est bien privé et que `project-images` reste public.
4. Teste les cas décrits dans la section Vérification.

La migration conserve les projets et tente de récupérer `file_path` depuis les anciennes URL publiques. Les anciennes URL publiques de téléchargement ne doivent plus être utilisées : le site génère maintenant des liens signés de cinq minutes, uniquement pour les projets publiés.

**Important :** le bucket `project-files` devient privé. Toute ancienne URL publique directe cesse donc de fonctionner. Les fichiers actuellement présents ne sont pas supprimés.

## Types de projets

- **Projet en ligne** : le visiteur ouvre une URL HTTP(S), par exemple un site publié sur Netlify ou Vercel.
- **Fichier téléchargeable** : le fichier est conservé dans un bucket privé. Une URL signée temporaire est générée seulement quand le visiteur ouvre un projet publié.

Chaque projet peut aussi contenir un lien facultatif vers un dépôt GitHub public, au format `https://github.com/utilisateur/depot`. Ce lien est affiché dans la fiche du projet sur le portfolio.\n\nLes formats acceptés par le formulaire sont PDF, ZIP, PNG, JPG, WEBP, TXT, CSV, JSON, Markdown, HTML, CSS, JavaScript et les formats Office courants. Limite : 50 Mo pour un fichier et 5 Mo pour une image.

Les vérifications côté navigateur améliorent l'expérience, mais ne remplacent pas l'analyse antivirus ou un contrôle serveur du contenu réel. Ne téléverse pas de fichiers sensibles ou inconnus.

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


## Interface et sécurité

La vitrine et l'administration utilisent une palette bleu nuit / ivoire. L'administration permet de rechercher les projets, filtrer par type, publication et avancement, trier la bibliothèque et publier/dépublier un projet directement depuis sa fiche.

Les pages définissent une Content Security Policy adaptée aux ressources utilisées par le site. Les protections essentielles restent côté Supabase : Auth, liste d'administrateurs, RLS et règles Storage. Une clé publishable peut être visible dans le navigateur ; une clé secrète ou `service_role` ne doit jamais y être placée.

Après toute modification de la configuration Supabase, vérifie les politiques RLS, les buckets et les paramètres Auth dans le tableau de bord. Les contrôles de type MIME du navigateur ne remplacent pas une validation du contenu côté serveur.
