# Enterprise AI Knowledge & Task Agent

A full stack AI assistant with a Next.js interface and a NestJS API. The backend combines Google Gemini, PostgreSQL backed task and knowledge services, and Model Context Protocol (MCP) tools.

## Repository layout

```text
backend/              NestJS API, Promptfoo configuration, and local workspace
frontend/             Next.js application
docker-compose.yml     Local PostgreSQL with pgvector
```

## Features

- Gemini powered chat and tool calling through the Vercel AI SDK.
- Knowledge ingestion and retrieval using Gemini embeddings and PostgreSQL `pgvector`.
- Task tools for creating, listing, completing, and deleting tasks.
- Approval step for task deletion.
- Optional filesystem MCP tools configured by the backend.
- Promptfoo evaluation configuration in `backend/promptfooconfig.yaml`.

## Requirements

- Node.js and npm
- Docker with Docker Compose
- A Google Gemini API key

## Quick start

Start PostgreSQL from the repository root:

```bash
docker compose up -d
```

Configure and start the backend:

```bash
cd backend
cp .env.example .env
# Set GOOGLE_GENERATIVE_AI_API_KEY in .env
npm install
npm run start:dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm install
npm run dev -- --port 3001
```

The API listens on port `3000` by default. The database connection currently uses the local Compose credentials and port configured in the backend source.

## Prompt evaluations

With the backend environment configured, run:

```bash
cd backend
npx promptfoo eval -c promptfooconfig.yaml --env-file .env --no-write
```

## Local files and secrets

Keep API keys in `backend/.env`; environment files, dependencies, build output, and files inside `backend/workspace/` are excluded from Git. The workspace `.gitkeep` is tracked so the empty directory is present in a checkout.
