# 🧠 Enterprise AI Knowledge & Task Agent

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-000000?logo=next.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Promptfoo](https://img.shields.io/badge/LLM_Evals-Promptfoo-7C3AED)

A full stack AI agent combining **retrieval-augmented generation (RAG)**, **multi-step tool calling**, **Model Context Protocol (MCP)**, **human approval for sensitive actions**, and **LLM evaluations**.

## 🏗️ Architecture

```text
┌─────────────────────┐   AI SDK UI message stream   ┌────────────────────────────────────┐
│   Next.js frontend  │ ◄──────────────────────────► │          NestJS backend             │
│       useChat       │                              │   Vercel AI SDK · Gemini · Zod      │
└─────────────────────┘                              └──────┬───────────┬───────────┬─────┘
                                                            │           │           │
                       ┌────────────────────────────────────┘           │           └──────────────────┐
                       ▼                                                ▼                              ▼
       ┌──────────────────────────┐                    ┌──────────────────────────┐     ┌────────────────────────┐
       │     Google Gemini API    │                    │ PostgreSQL + pgvector   │     │ Filesystem MCP server │
       │  gemini-3.5-flash-lite   │                    │ tasks · knowledge chunks│     │ restricted to workspace│
       │  gemini-embedding-001    │                    │ vector similarity search│     │ read · write · list    │
       └──────────────────────────┘                    └──────────────────────────┘     └────────────────────────┘
```

## ✨ Key features

- **Live chat and approval UI:** The Next.js chat streams assistant messages from NestJS and renders an approval card before a task deletion can run.
- **Grounded knowledge retrieval:** Text is split into overlapping chunks, embedded with `gemini-embedding-001` (768 dimensions), and stored in PostgreSQL with `pgvector`. Chat retrieves up to three similar chunks using a `0.65` similarity cutoff and passes their source metadata to Gemini.
- **Multi-step task agent:** Gemini can create, list, complete, and request deletion of tasks, with up to six tool steps per response.
- **Human approval:** Task deletion pauses for an explicit approval or rejection in the frontend.
- **Filesystem MCP tools:** The backend launches the MCP filesystem server with `backend/workspace` as its allowed directory.
- **Promptfoo evaluations:** The configuration covers a grounded answer with a source, refusal when context lacks an answer, and a prompt injection attempt.

## 🗂️ Repository structure

```text
backend/              NestJS API, RAG and task services, MCP, Promptfoo config
frontend/             Next.js chat interface
docker-compose.yml     PostgreSQL with pgvector
```

## 🚀 Quick start

### Requirements

- Node.js and npm
- Docker with Docker Compose
- A Google Gemini API key

### 1. Start PostgreSQL

Run from the repository root:

```bash
docker compose up -d
```

### 2. Configure and run the backend

```bash
cd backend
cp .env.example .env
```

Add your `GOOGLE_GENERATIVE_AI_API_KEY` to `backend/.env`, then run:

```bash
npm install
npm run start:dev
```

The API listens on port `3000` by default. The database uses the local Compose credentials and port configured in the backend source.

### 3. Run the frontend

In another terminal, from the repository root:

```bash
cd frontend
npm install
npm run dev -- --port 3001
```

Open [http://localhost:3001](http://localhost:3001). The frontend connects to the API at `http://localhost:3000`.

### 4. Run LLM evaluations

With the Gemini key available in `backend/.env`:

```bash
cd backend
npx promptfoo eval -c promptfooconfig.yaml --env-file .env --no-write
```

## 🔐 Local configuration

Keep API keys in `backend/.env`. Environment files, dependencies, build output, and files inside `backend/workspace/` are excluded from Git. The tracked `.gitkeep` preserves the empty workspace directory in fresh checkouts.
