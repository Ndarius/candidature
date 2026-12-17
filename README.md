# Système intelligent d'automatisation de la présélection et de la convocation des candidats

Application web full-stack basée sur le cahier des charges fourni.

## Stack

- **Frontend** : React + Vite (JavaScript)
- **Backend** : Node.js + Express.js
- **Base de données** : NeonDB (PostgreSQL)
- **ORM** : Prisma
- **Authentification** : JWT
- **Traitement des CV** : `pdfjs-dist` (PDF) + `mammoth` (DOCX)
- **IA d'analyse** : API de modèle IA (point d'intégration à brancher)
- **Automatisation** : BullMQ + Redis
- **Emails** : Nodemailer
- **Validation** : Zod

## Structure

```text
.
├── backend/
│   ├── prisma/schema.prisma        # Modèle de données (Neon/Postgres)
│   ├── src/
│   │   ├── app.js                  # App Express + routes
│   │   ├── server.js               # Démarrage API
│   │   ├── worker.js               # Worker BullMQ + scheduler (automatisation)
│   │   ├── config/                 # env, prisma
│   │   ├── middlewares/            # auth JWT, validation Zod, upload, erreurs
│   │   ├── modules/
│   │   │   ├── auth/               # inscription, connexion, reset password
│   │   │   ├── campaigns/          # campagnes de recrutement
│   │   │   ├── criteria/           # profil de poste + critères/pondérations
│   │   │   ├── applications/       # candidatures publiques + admin
│   │   │   ├── analysis/           # orchestration analyse + point IA
│   │   │   ├── automation/         # paramètres de déclenchement
│   │   │   ├── emails/             # modèles et envoi de convocations
│   │   │   ├── shortlists/         # validation / modification manuelle
│   │   │   └── dashboard/          # indicateurs
│   │   ├── jobs/queue.js           # file BullMQ
│   │   └── utils/                  # extraction texte, audit, erreurs
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js
    │   ├── auth/AuthContext.jsx
    │   ├── pages/                  # Login, Dashboard, Campaigns, Detail, PublicApply
    │   └── App.jsx
    └── .env.example
```

## Prérequis

- Node.js 18+
- Un projet NeonDB (PostgreSQL)
- Redis (pour BullMQ / worker d'automatisation)

## Installation

### 1) Backend

```bash
cd backend
cp .env.example .env
# Renseigner DATABASE_URL (Neon), JWT_SECRET, SMTP, REDIS_URL, etc.
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

API: `http://localhost:4000`

### 2) Worker (automatisation)

Dans un second terminal :

```bash
cd backend
npm run worker
```

Le worker traite la file `analysis` et vérifie périodiquement les campagnes dues (modes DATE / DELAY_DAYS).

### 3) Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend: `http://localhost:5173`

## Point d'intégration IA (important)

Le point d'entrée IA est dans :

`backend/src/modules/analysis/ai.provider.js`

Fonction à implémenter/adapter :

```js
analyzeCandidateWithAI({ campaign, criteria, jobRequirements, application, documentsText })
```

### Contrat de retour attendu

```json
{
  "totalScore": 0,
  "isEligible": true,
  "summary": "...",
  "strengths": ["..."],
  "weaknesses": ["..."],
  "missingItems": ["..."],
  "extractedData": {
    "identity": {},
    "education": [],
    "experience": [],
    "skills": [],
    "certifications": [],
    "languages": [],
    "projects": []
  },
  "criteriaScores": [
    {
      "criterionId": "id_du_critere",
      "score": 0,
      "justification": "...",
      "matched": ["..."],
      "missing": ["..."]
    }
  ]
}
```

Par défaut :
- si `AI_API_URL` + `AI_API_KEY` sont configurés, le provider appelle une API compatible OpenAI Chat Completions ;
- sinon, il retourne une évaluation de fallback "à vérifier" (aucune invention de données), pour garder le flux fonctionnel.

Vous pouvez remplacer totalement cette implémentation par votre propre service/modèle.

## Endpoints principaux

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

### Campagnes / configuration
- `GET/POST /api/campaigns`
- `GET/PATCH /api/campaigns/:id`
- `POST /api/campaigns/:id/publish`
- `PUT /api/campaigns/:id/job-requirements`
- `PUT /api/campaigns/:id/criteria`
- `PUT /api/campaigns/:id/automation`

### Candidatures
- `GET /api/public/campaigns` (offres publiées)
- `GET /api/public/campaigns/:id`
- `POST /api/public/campaigns/:id/apply` (multipart: `cv`, `coverLetter`, `diplomas[]`, `certificates[]`, `others[]`)
- `GET /api/campaigns/:id/applications`
- `GET /api/applications/:id`

### Analyse / présélection
- `POST /api/campaigns/:id/analyze` (lancement manuel, body optionnel `{ "force": true }`)
- `GET /api/campaigns/:id/results`
- `POST /api/shortlists/:id/validate`
- `PATCH /api/shortlist-items/:id` (modification manuelle journalisée)

### Convocations
- `POST /api/campaigns/:id/email-templates`
- `GET /api/campaigns/:id/email-templates`
- `POST /api/campaigns/:id/convocations/send`

### Dashboard
- `GET /api/dashboard/summary`

## Règles métier couvertes (base)

- **RG01** : profil de poste requis avant publication.
- **RG02/RG03** : critères configurés et somme des pondérations = 100%.
- **RG04** : candidature liée à une campagne.
- **RG05** : l'IA doit se baser sur le dossier; fallback sans invention.
- **RG06** : classement par éligibilité puis score (seuils/critères obligatoires).
- **RG07/RG08** : nombre max retenu + signalement si insuffisant.
- **RG09** : prévention de double envoi de convocation.
- **RG10** : modifications manuelles journalisées (`audit_logs`).
- **RG11** : envoi de convocations uniquement après validation de la shortlist.
- **RG12** : ne pas utiliser de caractéristiques sensibles (à respecter dans le prompt/modèle IA).

## Notes

- Le traitement d'analyse est conçu pour être lancé manuellement ou via worker planifié.
- Les documents sont stockés localement dans `backend/uploads/` (à remplacer par S3/Blob en production).
- L'envoi email passe en mode "READY_NO_SMTP" si SMTP n'est pas configuré (utile en dev).
- Ce dépôt est une base de projet solide (schéma, API, flux métier, point IA). Il reste à compléter selon vos besoins (UI avancée, tests, RBAC fin, déploiement).
