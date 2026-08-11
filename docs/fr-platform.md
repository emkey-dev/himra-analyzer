# Plateforme FR · apps séparées · empreinte · corrections

## Surfaces

| App | Port | Rôle |
|-----|------|------|
| `apps/web` | 5173 | Utilisateurs (import, analyse, corrections) |
| `apps/admin` | 5174 | Ops (KPI, lexique, validation corrections) |
| `apps/api` | 3000 | API Nest commune |
| `apps/ai-service` | 8000 | Whisper, Librosa, **Chromaprint** (`fpcalc`) |

Les deux frontends sont des projets Vite distincts (auth storage séparée).

```bash
pnpm dev:web    # http://localhost:5173
pnpm dev:admin  # http://localhost:5174
```

Variable optionnelle côté web : `VITE_ADMIN_URL` (défaut `http://localhost:5174`).

## Catalogue partagé

Toute personne connectée peut :

- Parcourir `GET /api/v1/analyses/catalog` (UI `/app/catalogue`)
- Ouvrir les résultats d’une analyse `COMPLETED` (même si un autre utilisateur l’a lancée)
- Chat / corrections sur ces analyses

Si l’audio est déjà analysé (même track, checksum ou empreinte Chromaprint) :

- **Importer** → redirection vers les résultats catalogue
- **Analyser** → réutilise l’analyse existante (`reused: true`), **aucune** nouvelle file BullMQ

À l’upload :

1. SHA-256 exact → morceau déjà connu
2. Empreinte Chromaprint (`fpcalc`) + similarité Jaccard sur paires d’ints → même enregistrement même si ré-encodé
3. Si une analyse `COMPLETED` existe → résultats immédiats (clone pour un nouvel utilisateur)
4. Sinon → import normal + pipeline d’analyse

Rebuild AI requis après ajout de `libchromaprint-tools` :

```bash
pnpm dev:ai
```

## Corrections de paroles

- Utilisateur : `POST /api/v1/analyses/:id/corrections` + historique `GET`
- Admin : `GET/POST /api/v1/admin/corrections` (+ diff ligne à ligne, approve/reject)
- Approve met à jour `transcript.fullText`
