# Publicar SR Life en Render

## 1) Sube este proyecto a GitHub

- Crea un repo nuevo.
- Sube el contenido de esta carpeta (`life-dashboard`).

## 2) Crea servicio en Render

- En Render: **New +** > **Blueprint** (recomendado) o **Web Service**.
- Si eliges Blueprint, detecta automaticamente `render.yaml`.
- Si eliges Web Service manual:
  - Build Command: `npm install`
  - Start Command: `npm start`

## 3) Variables de entorno

- `PORT=10000` (Render suele inyectarlo; igual ya queda en `render.yaml`)
- Si quieres IA OpenAI en nube:
  - `OPENAI_API_KEY=...`
  - `OPENAI_MODEL=gpt-4.1-mini`

## 4) Dominio

- Despues del deploy, Render te da una URL publica.
- Puedes agregar dominio propio desde **Settings > Custom Domains**.

## 5) Nota sobre IA local gratis (Ollama)

- En local funciona perfecto (`ollama serve`).
- En hosting, `http://127.0.0.1:11434` no existe a menos que tambien hospedes Ollama.
- Para produccion publica, usa OpenAI API o un servidor propio con Ollama.
