# CarRental Manager - Frontend

Application React permettant de gérer une agence de location de véhicules : tableau de bord,
utilisateurs, clients, véhicules, catégories, réservations, locations, paiements, dépenses,
fournisseurs, rapports et journaux d'activité.

## Technologies utilisées

- **React 19** : création des composants et de l'interface utilisateur.
- **Vite 8** : serveur de développement rapide et génération de la version de production.
- **React Router DOM 7** : navigation entre les pages et protection des routes.
- **Axios** : appels HTTP vers l'API NestJS et gestion du jeton JWT.
- **Recharts** : graphiques du tableau de bord.
- **Lucide React** : icônes de l'interface.
- **Oxlint** : analyse statique du code JavaScript/JSX.

## Prérequis

- Node.js **20.19+** ou **22.12+**.
- npm (livré avec Node.js).
- Le backend NestJS démarré sur `http://localhost:4000`.

## Installation

```powershell
cd D:\Projet_Final_React
npm install
```

## Configuration

Créer ou modifier le fichier `.env` à la racine du frontend :

```env
VITE_API_URL=http://localhost:4000/api
```

- `VITE_API_URL` contient l'adresse de l'API REST.
- Modifier cette valeur si le backend utilise un autre hôte ou port.
- Redémarrer Vite après toute modification du fichier `.env`.

## Lancement

```powershell
npm run dev
```

Application : `http://localhost:5173`

## Commandes disponibles

| Commande | Utilité |
|---|---|
| `npm run dev` | Lance le serveur de développement Vite |
| `npm run build` | Produit le dossier `dist` prêt pour la mise en production |
| `npm run preview` | Teste localement la version compilée |
| `npm run lint` | Vérifie le code avec Oxlint |

## Dépendances principales

| Dépendance | Utilité |
|---|---|
| `react` | Bibliothèque principale pour construire l'interface |
| `react-dom` | Montage de React dans le navigateur |
| `react-router-dom` | Gestion des URLs et des routes protégées |
| `axios` | Communication avec l'API, timeout et intercepteur JWT |
| `recharts` | Graphiques des revenus, véhicules et statistiques |
| `lucide-react` | Collection d'icônes utilisée dans les pages et menus |

## Dépendances de développement

| Dépendance | Utilité |
|---|---|
| `vite` | Serveur de développement et compilation |
| `@vitejs/plugin-react` | Support JSX et React Fast Refresh |
| `@types/react` | Types TypeScript de React |
| `@types/react-dom` | Types TypeScript du rendu React |
| `oxlint` | Analyse rapide du code |

## Structure du projet

```text
src/
  components/   Composants réutilisables : tableaux, formulaires, modales
  context/      Contexte d'authentification
  layouts/      Structures des pages authentifiées et publiques
  pages/        Pages fonctionnelles de l'application
  routes/       Définition des routes et contrôle des rôles
  services/     Appels Axios vers les ressources du backend
  styles/       Feuille de style du mode sombre
  utils/        Fonctions utilitaires
```

Le jeton d'accès est enregistré dans `localStorage` sous la clé
`carrental_access_token`. Axios l'ajoute automatiquement dans l'en-tête
`Authorization: Bearer <token>`.