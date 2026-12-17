# StartupArea Zem Bot

Zem is the AI assistant for StartupArea. This version replaces the original CryptoArea forex/trading functionality with startup mentoring, idea reviews, pitch feedback, startup showcases and founder networking.

## Features

| Command | Purpose |
| --- | --- |
| `/ask` | Ask questions about startups, business, products or technology |
| `/idea` | Review and improve a startup idea |
| `/pitch` | Get constructive feedback on a startup pitch |
| `/resources` | Get tools and resources for a topic |
| `/startup` | Submit a startup to the community showcase |
| `/profile` | Create or update a builder profile |
| `/cofounder` | Search member profiles by role, skill or what they need |
| `/feedback` | Send private feedback to the StartupArea team |
| `/help` | Show the command list |

Zem also responds when a member directly mentions the bot. It no longer responds whenever someone simply types the word `zem`.

## Requirements

- Node.js 20 or newer
- A Discord application and bot
- An NVIDIA API key compatible with the NVIDIA Integrate chat-completions endpoint
- Supabase project (required for `/startup`, `/profile`, `/cofounder` and `/feedback`)

## 1. Configure environment variables

Copy `.env.example` to `.env` locally and fill in:

- `DISCORD_TOKEN`
- `DISCORD_CLIENT_ID`
- `GUILD_ID`
- `NVIDIA_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`

`NVIDIA_MODEL` is optional and defaults to the model used by the previous Zem bot. If that model is not enabled for your NVIDIA account, set it to a model available in your NVIDIA API catalog.

Never commit `.env` or share your Discord token, NVIDIA key or Supabase secret key.

## 2. Set up Supabase

Open the Supabase SQL Editor and run the complete contents of `schema.sql`.

The bot uses the Supabase secret/service key from its server environment. Keep it private. The database tables have Row Level Security enabled; do not add public access policies for the service key.

If Supabase is not configured, AI commands still work, but database-backed commands explain that setup is required.

## 3. Install and run

```bash
npm install
npm run check
npm start
```

## 4. Discord Developer Portal

In your Discord application's Bot settings:

1. Enable the `Message Content Intent` only if you want the bot to read message content. The current bot only needs message content to detect direct mentions and read the text accompanying them.
2. In OAuth2 URL Generator, select `bot` and `applications.commands`.
3. Grant the bot permission to view channels, send messages, embed links and use application commands.
4. Invite it to your StartupArea server.

The bot uses guild-scoped slash commands, so set `GUILD_ID` to the StartupArea server ID. Commands are registered when the bot starts.

## 5. Deploy on Render

Create a Web Service connected to this repository:

- Build command: `npm install`
- Start command: `npm start`

Add the environment variables from `.env.example` in Render's Environment settings. Render provides `PORT` automatically.

The bot exposes `/health` and `/` for a basic health check. A web health check does not guarantee a free hosting plan will keep a service awake; hosting sleep policies depend on the provider and plan.

## Notes

- Forex price commands, forex alerts and the economic calendar have been removed.
- Existing `forex_alerts` data is not deleted by this project. The new bot simply no longer reads or writes that table.
- `/profile` information is visible to members who use `/cofounder`; tell members this when inviting them to create a profile.
- `/feedback` is stored in Supabase. Review the `community_feedback` table as an administrator.
- Startup submissions are stored in `startup_projects`.
