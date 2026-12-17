import 'dotenv/config';

export const config = {
  discordToken: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  guildId: process.env.GUILD_ID,
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_SECRET_KEY,
  nvidiaApiKey: process.env.NVIDIA_API_KEY,
  nvidiaModel: process.env.NVIDIA_MODEL || 'google/gemma-4-31b-it',
  port: Number(process.env.PORT || 3000)
};

export function validateConfig() {
  const required = [
    ['DISCORD_TOKEN', config.discordToken],
    ['DISCORD_CLIENT_ID', config.clientId],
    ['GUILD_ID', config.guildId],
    ['NVIDIA_API_KEY', config.nvidiaApiKey]
  ];

  const missing = required.filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if ((config.supabaseUrl && !config.supabaseKey) || (!config.supabaseUrl && config.supabaseKey)) {
    console.warn('Supabase is only partially configured. Database-backed commands will be unavailable.');
  }
}
