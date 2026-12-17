import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

const databaseConfigured = Boolean(config.supabaseUrl && config.supabaseKey);

export const supabase = databaseConfigured
  ? createClient(config.supabaseUrl, config.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

export function isDatabaseEnabled() {
  return Boolean(supabase);
}

function requireDatabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.');
  }
}

export async function saveStartup({ discordId, founderTag, name, description, url }) {
  requireDatabase();

  const { error } = await supabase.from('startup_projects').insert({
    discord_id: discordId,
    founder_tag: founderTag,
    name,
    description,
    url
  });

  if (error) throw error;
}

export async function saveMemberProfile({ discordId, displayName, role, skills, lookingFor, bio }) {
  requireDatabase();

  const { error } = await supabase.from('member_profiles').upsert({
    discord_id: discordId,
    display_name: displayName,
    role,
    skills,
    looking_for: lookingFor,
    bio,
    updated_at: new Date().toISOString()
  }, { onConflict: 'discord_id' });

  if (error) throw error;
}

export async function findCofounders(term, excludeDiscordId) {
  requireDatabase();

  const pattern = `%${term.replace(/[%_,]/g, ' ').trim()}%`;
  const fields = ['role', 'skills', 'looking_for'];

  const results = await Promise.all(fields.map(field =>
    supabase
      .from('member_profiles')
      .select('discord_id, display_name, role, skills, looking_for, bio')
      .ilike(field, pattern)
      .neq('discord_id', excludeDiscordId)
      .limit(10)
  ));

  const errors = results.filter(result => result.error);
  if (errors.length) throw errors[0].error;

  const unique = new Map();
  for (const result of results) {
    for (const profile of result.data || []) {
      unique.set(profile.discord_id, profile);
    }
  }

  return [...unique.values()].slice(0, 10);
}

export async function saveFeedback({ discordId, message }) {
  requireDatabase();

  const { error } = await supabase.from('community_feedback').insert({
    discord_id: discordId,
    message
  });

  if (error) throw error;
}
