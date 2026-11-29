# Putting BoloBill on the internet

The app is one container that serves both the website and the API, plus a
Postgres database. That is the whole topology — there is no separate frontend
deployment to keep in sync, and no CORS to configure, because the React bundle
is served from the same origin as the API it calls.

**Why hosting is not optional.** Browsers refuse `getUserMedia` and refuse to
install a web app over plain HTTP. Everything about this product that is
distinctive — speaking to it, installing it on a parent's phone — only becomes
testable once there is an HTTPS URL. Until then the voice loop can only be
driven from the transcript inwards.

---

## Render (recommended, free, ~8 minutes)

[`render.yaml`](render.yaml) describes the service, so the deployment is
reviewable in the repo rather than living in a dashboard.

1. Go to [render.com](https://render.com) → **New** → **Blueprint** → pick the
   `Bolobill` repo → **Apply**.

2. Render creates the Postgres instance declared in the blueprint and injects
   its connection string into the web service. There is no database password
   to copy, paste or store anywhere — which is the point of declaring it here
   rather than wiring it by hand.

   It arrives as a plain `postgresql://` string; `app/config.py` names the
   asyncpg driver on it, so platform-issued URLs work unedited.

3. The one value Render asks for is `GROQ_API_KEY`, and it is optional.

   Leaving `GROQ_API_KEY` blank is a supported configuration, not a degraded
   one: the app falls back to the browser's own speech recognition and to
   rule-based bill decisions, and every screen still works. That fallback is
   also the answer to the dependency-risk question in the deck — if Groq gets
   expensive or goes down, the product does not.

4. Wait for the first build (~6 minutes; the Docker image builds the React
   bundle and then the Python app). On boot the container runs the migrations
   and seeds the demo household by itself.

5. Open the URL Render gives you, on a phone. Press the microphone.

**One caveat worth knowing before a judge clicks your link:** the free instance
sleeps after 15 minutes of no traffic, and the next request waits ~50 seconds
for it to wake. Before anyone demos, open the link yourself a minute earlier.
If that is too fragile for the submission, the Starter instance ($7/month) does
not sleep.

---

### Using Supabase instead

Delete the `databases:` block from `render.yaml`, set `DATABASE_URL` to
`sync: false`, and paste the **session pooler** string — port **5432**, not the
transaction pooler on 6543, which discards the prepared statements asyncpg
depends on. Percent-encode `@` in the password as `%40`.

Render's free Postgres expires 30 days after creation. That is past the
hackathon, but not past the life of the project.

---

## Anywhere else

The container needs no platform-specific anything. It reads `PORT` at runtime
and binds it, so Fly.io, Railway, Cloud Run and a plain VPS all work:

```
docker build -t bolobill .
docker run -p 8000:8000 \
  -e DATABASE_URL='postgresql+asyncpg://...' \
  -e SECURE_COOKIES=true \
  -e SESSION_SECRET_KEY="$(openssl rand -hex 32)" \
  bolobill
```

Set `DB_HOST` only when the database is a container that starts alongside the
app and needs waiting for — Compose does this. With a managed database, leave
it empty and the boot sequence skips the wait.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | any `postgres://`, `postgresql://` or `…+asyncpg://` string |
| `SESSION_SECRET_KEY` | yes | signs the login cookie; generate a random one |
| `SECURE_COOKIES` | on HTTPS | `true` marks the session cookie HTTPS-only |
| `GROQ_API_KEY` | no | enables Whisper transcription and LLM proposals |
| `GROQ_API_KEY_BACKUP` | no | tried when the first key is revoked or rate-limited |
| `GROQ_MODEL` | no | `llama-3.3-70b-versatile` |
| `GROQ_WHISPER_MODEL` | no | `whisper-large-v3` |
| `DB_HOST` | no | set only to wait for a sibling database container |
| `LANGGRAPH_CHECKPOINT_SCHEMA` | no | `langgraph` |
| `ENVIRONMENT` | no | `production` |

Keys belong in the host's environment settings, never in the repo. `.env` is
gitignored and has never been committed.
