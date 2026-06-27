# CodeProve Fullstack

CodeProve la mot ung dung danh gia nang luc lap trinh trong boi canh nguoi hoc co the su dung AI. Thay vi chi cham code cuoi cung, he thong tap trung vao toan bo qua trinh giai quyet van de: hieu de, dat gia thuyet, prompt AI, kiem chung, test va debug.

Repository nay gom ca backend va frontend trong cung mot Git repo:

- `CodeProve-Backend`: FastAPI backend cho auth, exercises, attempts, AI mentor, scoring va dashboard API.
- `CodeProve-UI`: Next.js frontend cho marketing site, workspace UI, dashboard va feedback pages.

## Tech Stack

| Layer | Stack |
| --- | --- |
| Backend | Python, FastAPI, SQLAlchemy async, Alembic, Pydantic |
| Database | PostgreSQL 16 via Docker Compose |
| AI | OpenAI API |
| Frontend | Next.js 14 App Router, React, TypeScript |
| Styling | Tailwind CSS, CSS variables |
| Motion / 3D | Framer Motion, Three.js, React Three Fiber |
| Testing | Pytest, pytest-asyncio |

## Project Structure

```text
.
+-- CodeProve-Backend/
|   +-- app/
|   |   +-- core/
|   |   +-- features/
|   |   +-- models/
|   |   +-- schemas/
|   |   +-- seed/
|   +-- alembic/
|   +-- docs/
|   +-- tests/
|   +-- docker-compose.yml
|   +-- requirements.txt
+-- CodeProve-UI/
|   +-- app/
|   +-- components/
|   +-- lib/
|   +-- package.json
|   +-- tailwind.config.ts
+-- Techstack.md
```

## Prerequisites

- Python 3.10+
- Node.js 18+
- Docker Desktop
- Git

## Backend Setup

Chay cac lenh sau trong PowerShell:

```powershell
cd CodeProve-Backend
docker compose up -d db

python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

copy .env.example .env
```

Mo file `.env` va dien cac bien can thiet:

```env
JWT_SECRET=change-me-to-a-long-random-string
OPENAI_API_KEY=sk-...
```

Sau do migrate database, seed data va chay API:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.seed.exercises_seed
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Backend se chay tai:

```text
http://localhost:8000
```

Health check:

```powershell
curl http://localhost:8000/health
```

Expected response:

```json
{"status":"ok"}
```

## Frontend Setup

Mo terminal khac va chay:

```powershell
cd CodeProve-UI
npm.cmd install
npm.cmd run dev
```

Frontend se chay tai:

```text
http://localhost:3000
```

## Main Features

- Authentication API with JWT-based login and protected user profile endpoint.
- Exercise catalog grouped by level and difficulty.
- Attempt flow with code snapshots, events, test execution and submission.
- AI mentor endpoints for guided help and hypothesis review.
- Six-axis scoring model for AI-assisted coding fluency.
- Dashboard API for progress, reports and activity overview.
- Next.js marketing pages with Vietnamese/English content support.
- Workspace, dashboard and feedback UI for the CodeProve product experience.

## Useful Commands

Backend:

```powershell
cd CodeProve-Backend
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Frontend:

```powershell
cd CodeProve-UI
npm.cmd run dev
npm.cmd run build
npm.cmd run start
```

Git:

```powershell
git status
git add .
git commit -m "docs: update README"
git push
```

## Environment Notes

- Khong commit file `.env` hoac `.env.local`.
- Backend `.env.example` la template cau hinh local.
- Mac dinh backend cho phep CORS tu `http://localhost:3000`.
- PostgreSQL local dung user/password/database mac dinh la `codeprove`.

## License

This project is for academic and MVP development purposes.
