# CRM Marketing

**Un outil de segmentation CRM et de création de campagnes e-mail pour les équipes marketing.**

![React 19](https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white)
![Vite 7](https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white)
![ASP.NET Core 8](https://img.shields.io/badge/ASP.NET%20Core-8-512BD4?style=flat-square&logo=dotnet&logoColor=white)
![EF Core 8](https://img.shields.io/badge/EF%20Core-8-512BD4?style=flat-square)
![SQL Server](https://img.shields.io/badge/SQL%20Server-CC2927?style=flat-square)
![Brevo](https://img.shields.io/badge/Brevo-087D4F?style=flat-square)

[Fonctionnalités](#fonctionnalités) · [Architecture](#architecture) · [Démarrage](#démarrage)

## Présentation du projet

Pour préparer une campagne, une équipe marketing doit savoir **quels contacts cibler** et **comment cette audience a évolué** depuis sa dernière vérification. CRM Marketing réunit ces étapes dans une même interface. L’équipe peut combiner des critères comme la fréquence des visites, l’historique d’achat et le consentement à recevoir des e-mails, puis prévisualiser les contacts correspondants et enregistrer la sélection.

Une audience enregistrée conserve ses règles et une liste figée de ses membres. L’équipe peut comparer cette liste aux résultats actuels, choisir les destinataires et composer le message dans un éditeur visuel. L’application envoie la campagne via Brevo et consigne le résultat de l’envoi pour chaque destinataire.

## Fonctionnalités

| Module | Fonctionnalités |
| --- | --- |
| Éditeur d’audiences | Glisser-déposer des filtres du catalogue dans des groupes imbriqués (`AND`, `OR`, `EXCLUDE`). Configurer des seuils et des périodes pour les filtres compatibles, estimer la taille de l’audience et prévisualiser les contacts. |
| Audiences enregistrées | Enregistrer une sélection et la réutiliser dans une autre règle. Comparer les résultats actuels à la liste enregistrée pour repérer les ajouts et les retraits, puis actualiser la liste à la demande. |
| Segmentation assistée par IA | Transformer une demande en règles modifiables, préciser les critères ambigus et appliquer les modifications proposées. Obtenir une explication ou une validation des règles sélectionnées, ainsi qu’une proposition de nom et de description avant l’enregistrement. |
| Éditeur d’e-mails | Composer un message à partir de modèles et de blocs modifiables, vérifier le rendu sur ordinateur et mobile, puis enregistrer, rouvrir ou dupliquer un brouillon. L’IA peut recommander un modèle et proposer du contenu pour ses blocs. |
| Envoi de campagnes | Compter les destinataires éligibles, activer le filtre de consentement si nécessaire et envoyer à la sélection en cours ou à une audience enregistrée. Consulter l’historique des campagnes et le résultat de chaque envoi. |

## Architecture

```mermaid
flowchart LR
    UI["Interface React"] <-->|JSON sur HTTP| API["API REST ASP.NET Core"]
    API --> APP["Contrats et DTO de la couche Application"]
    API --> INFRA["Services de la couche Infrastructure"]
    INFRA --> APP
    APP --> DOMAIN["Entités du domaine"]
    INFRA --> DOMAIN
    INFRA -->|EF Core| SQL[("SQL Server")]
    INFRA --> BREVO["API d’envoi Brevo"]
    INFRA --> LLM["OpenRouter, Gemini, Cerebras, Groq"]
```

L’API assemble les services par injection de dépendances. La couche Application définit leurs interfaces et les types de données échangés. La couche Infrastructure évalue les règles, accède à SQL Server et appelle les services externes. La couche Domain contient les entités du CRM. L’interface utilise la même structure de règles pour les sélections manuelles et les suggestions appliquées depuis le panneau IA.

### Technologies

| Couche | Technologies | Rôle |
| --- | --- | --- |
| Interface | React 19, Vite 7, CSS Modules | Éditeurs d’audiences et de campagnes, serveur de développement |
| HTTP | Axios, C#, ASP.NET Core 8, Swagger UI | Requêtes JSON, routes REST et exploration de l’API |
| Persistance | Entity Framework Core 8, SQL Server | Données relationnelles, requêtes LINQ, transactions et migrations |
| Envoi d’e-mails | Brevo | Transmission des messages HTML personnalisés |
| Intégration IA | OpenRouter, Gemini, Cerebras, Groq | Suggestions de règles structurées, aide à l’analyse des sélections et à la rédaction des campagnes |

### Accès à l’API

Les routes de l’API sont accessibles sans authentification. La politique CORS autorise les origines locales configurées pour l’interface, et le serveur lit les clés des fournisseurs. Exécutez l’application en local avec des données de test.

## Parcours d’une campagne

```mermaid
flowchart TD
    START["Construire les règles ou examiner les suggestions de l’IA"] --> PREVIEW["Estimer la taille de l’audience et prévisualiser les contacts"]
    PREVIEW --> SAVE{"Réutiliser cette audience plus tard ?"}
    SAVE -->|Oui| SAVED["Enregistrer les règles et la liste des contacts"]
    SAVE -->|Non| CURRENT["Utiliser la sélection en cours"]
    SAVED --> MODE["Choisir la liste enregistrée, les résultats actuels ou les deux"]
    MODE --> COMPOSE["Composer et prévisualiser l’e-mail"]
    CURRENT --> COMPOSE
    COMPOSE --> COUNT["Vérifier les destinataires éligibles et le filtre de consentement"]
    COUNT --> SEND["Envoyer via Brevo"]
    SEND --> HISTORY["Consulter les résultats dans l’historique"]
```

Le mode `snapshot` utilise les identifiants enregistrés. Le mode `dynamic` réévalue les règles à partir des données actuelles du CRM. Pour un envoi, le mode `both` réunit les deux listes. L’application vérifie la présence d’une adresse e-mail et le statut RGPD du contact. Lorsque le filtre de consentement est activé, elle vérifie également que le contact a accepté de recevoir des e-mails.

## Points techniques

- **Évaluation récursive des règles.** L’arbre de sélection représente les filtres prédéfinis du catalogue, les conditions paramétrables, les groupes imbriqués et les références aux audiences enregistrées. Le moteur exécute des requêtes sur des champs ou des agrégats via EF Core, puis combine les identifiants par intersection, union ou différence.
- **Cohérence des listes enregistrées.** Lors d’un enregistrement, d’une modification ou d’une actualisation, une transaction écrit la liste des membres et ses métadonnées. La comparaison avec les résultats actuels distingue les ajouts, les retraits et les contacts toujours présents.
- **Validation des suggestions par l’utilisateur.** L’API rattache les réponses structurées au catalogue, interprète les critères pris en charge et conserve en SQL les sessions de clarification en cours. Des fournisseurs de secours peuvent prendre le relais selon l’opération. L’utilisateur choisit les règles ou le contenu à appliquer.
- **Brouillons modifiables et rendu HTML.** Les brouillons conservent l’état JSON de l’éditeur et le HTML généré. Le rendu utilise des mises en page à base de tableaux et un balisage de boutons adapté à Outlook. À l’envoi, le serveur remplace les variables de personnalisation par les données du destinataire et enregistre le succès ou l’échec signalé par Brevo.

## Modèle de données

| Domaine | Tables et relations principales |
| --- | --- |
| Données CRM | Un contact dans `Contacts` peut avoir un enregistrement dans `Consents` et plusieurs visites, transactions, réservations ou enquêtes dans `Visits`, `Transactions`, `Bookings` et `Surveys`. Certaines activités référencent `Locations` ou `Products`. |
| Catalogue de segments | `SegmentNodes` représente une hiérarchie de nœuds. Chaque nœud peut contenir des métadonnées de filtre et être lié à plusieurs conditions dans `SegmentNodeRuleConditions`. |
| Audiences enregistrées | `Audiences` stocke l’arbre des règles en JSON et les métadonnées de la liste figée. `AudienceMembers` relie chaque audience à ses contacts avec une clé composite. |
| Campagnes et brouillons | `EmailLogs` relie un contact destinataire à sa campagne dans `EmailCampaigns`. `EmailDrafts` conserve le document modifiable et s’associe à plusieurs événements dans `DraftHistoryEvents`. |
| Sessions IA | `AiSessions` conserve l’arbre de règles partiel, l’historique de conversation et la date de mise à jour de chaque session. |

## Structure du projet

```text
CrmMarketingBack/
├── CrmMarketing.API/             Contrôleurs, Swagger et démarrage de l’API
├── CrmMarketing.Application/     Contrats des services et DTO
├── CrmMarketing.Domain/          Entités du CRM
└── CrmMarketing.Infrastructure/  Mappage EF Core, migrations et intégrations
crm-frontend/
└── src/
    ├── api/                      Clients HTTP pour les routes de l’API
    ├── components/               Éditeurs d’audiences et de campagnes
    ├── hooks/                    État et opérations sur les audiences
    └── utils/                    Fonctions de construction de l’arbre de règles
```

## Démarrage

### 1. Préparer la base de données

Utilisez le **SDK .NET 8**, **Node.js 22.12 ou une version ultérieure** avec npm, et une base de développement **SQL Server** contenant le schéma du CRM et un catalogue de segments renseigné. Ajoutez des contacts de test et des activités associées pour pouvoir prévisualiser les résultats des filtres.

Le schéma doit correspondre à la version du code utilisée. Lors de l’initialisation d’une base vide, la migration des règles RGPD suppose que les nœuds correspondants existent déjà. L’export fournit les définitions et les données des deux tables de segmentation. [Export SQL du catalogue de segments](structure%20et%20data%20de%20SegmentNodes%20et%20SegmentNodeRuleConditions.sql)

<details>
<summary>Initialiser une base à partir des exports SQL locaux</summary>

Si vous disposez de l’export complet du schéma (`structure all table.sql`), créez une base de développement vide nommée `CrmMarketing`, puis exécutez cet export sur la base. Pour le catalogue, exécutez uniquement les instructions d’insertion de données. Insérez les nœuds parents avant leurs enfants, puis les conditions de règles en conservant les instructions `IDENTITY_INSERT` associées. Cette méthode initialise la base à partir du schéma exporté.

</details>

### 2. Configurer et lancer l’API

Dans PowerShell, placez-vous à la racine du dépôt et remplacez la valeur d’exemple par la chaîne de connexion à votre base de développement. Le profil HTTP de développement charge ces paramètres via le gestionnaire de secrets utilisateur de .NET.

```powershell
$apiProject = './CrmMarketingBack/CrmMarketing.API/CrmMarketing.API.csproj'
dotnet user-secrets set 'ConnectionStrings:DefaultConnection' '<votre chaîne de connexion SQL Server>' --project $apiProject
```

Utilisez la même commande `dotnet user-secrets set` pour les intégrations à activer.

| Clé de configuration | Utilisation |
| --- | --- |
| `Brevo:ApiKey` | Envoyer des e-mails avec un expéditeur configuré dans votre compte Brevo. |
| `Groq:ApiKey` | Activer les opérations IA qui utilisent Groq, notamment l’identification de l’intention de la demande et l’extraction des paramètres de filtre. |
| `OpenRouter:ApiKey`, `Gemini:ApiKey`, `Cerebras:ApiKey` | Activer les fournisseurs IA correspondants pour la génération de réponses ou comme solution de secours. |

Lancez l’API dans le même terminal.

```powershell
dotnet run --project $apiProject --launch-profile http
```

L’API écoute sur le port `5259`. Swagger permet d’explorer ses routes et la route de contrôle permet de vérifier l’accès à la base. [Interface Swagger](http://localhost:5259/swagger) · [État de la connexion SQL](http://localhost:5259/api/system/ready)

### 3. Lancer l’interface

Ouvrez un second terminal à la racine du dépôt.

```powershell
cd crm-frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Vite redirige les requêtes `/api` vers `http://localhost:5259`. Si l’API utilise un autre port, définissez `VITE_DEV_PROXY_TARGET` avant de lancer Vite. [Ouvrir l’éditeur d’audiences](http://localhost:5173)

## Auteur

Fakhfakh Yassine
