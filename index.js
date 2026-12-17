import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder
} from 'discord.js';
import http from 'node:http';
import { config, validateConfig } from './lib/config.js';
import {
  isDatabaseEnabled,
  saveStartup,
  saveMemberProfile,
  findCofounders,
  saveFeedback
} from './lib/db.js';
import { askZem } from './lib/zem.js';

validateConfig();

// Lightweight health endpoint for Render or another hosting provider.
const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'StartupArea Zem Bot' }));
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});
server.listen(config.port, () => {
  console.log(`Health server listening on port ${config.port}`);
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages
  ]
});

const commands = [
  new SlashCommandBuilder()
    .setName('ask')
    .setDescription('Ask Zem an AI question about startups, business or building products')
    .addStringOption(option =>
      option.setName('question')
        .setDescription('What would you like help with?')
        .setRequired(true)
        .setMaxLength(1500)
    ),

  new SlashCommandBuilder()
    .setName('idea')
    .setDescription('Evaluate and improve a startup idea')
    .addStringOption(option =>
      option.setName('idea')
        .setDescription('Describe your startup idea')
        .setRequired(true)
        .setMaxLength(1500)
    ),

  new SlashCommandBuilder()
    .setName('pitch')
    .setDescription('Get constructive feedback on your startup pitch')
    .addStringOption(option =>
      option.setName('pitch')
        .setDescription('Paste your pitch or describe your product')
        .setRequired(true)
        .setMaxLength(1800)
    ),

  new SlashCommandBuilder()
    .setName('resources')
    .setDescription('Get useful tools and resources for a startup topic')
    .addStringOption(option =>
      option.setName('topic')
        .setDescription('Example: marketing, SaaS, fundraising, AI, product design')
        .setRequired(true)
        .setMaxLength(150)
    ),

  new SlashCommandBuilder()
    .setName('startup')
    .setDescription('Showcase your startup to the StartupArea community')
    .addStringOption(option =>
      option.setName('name')
        .setDescription('Startup or product name')
        .setRequired(true)
        .setMaxLength(80)
    )
    .addStringOption(option =>
      option.setName('description')
        .setDescription('What does it do, and who is it for?')
        .setRequired(true)
        .setMaxLength(900)
    )
    .addStringOption(option =>
      option.setName('url')
        .setDescription('Website or demo URL (optional)')
        .setRequired(false)
        .setMaxLength(300)
    ),

  new SlashCommandBuilder()
    .setName('profile')
    .setDescription('Create or update your StartupArea builder profile')
    .addStringOption(option =>
      option.setName('role')
        .setDescription('Your main role')
        .setRequired(true)
        .addChoices(
          { name: 'Founder', value: 'Founder' },
          { name: 'Developer', value: 'Developer' },
          { name: 'Designer', value: 'Designer' },
          { name: 'Marketer', value: 'Marketer' },
          { name: 'Investor', value: 'Investor' },
          { name: 'Student', value: 'Student' },
          { name: 'Other', value: 'Other' }
        )
    )
    .addStringOption(option =>
      option.setName('skills')
        .setDescription('Your skills, separated by commas')
        .setRequired(true)
        .setMaxLength(300)
    )
    .addStringOption(option =>
      option.setName('looking_for')
        .setDescription('What kind of people or opportunities are you looking for?')
        .setRequired(false)
        .setMaxLength(300)
    )
    .addStringOption(option =>
      option.setName('bio')
        .setDescription('A short introduction')
        .setRequired(false)
        .setMaxLength(500)
    ),

  new SlashCommandBuilder()
    .setName('cofounder')
    .setDescription('Find community members by role, skill or what they are looking for')
    .addStringOption(option =>
      option.setName('search')
        .setDescription('Example: React, marketing, designer, co-founder')
        .setRequired(true)
        .setMaxLength(80)
    ),

  new SlashCommandBuilder()
    .setName('feedback')
    .setDescription('Send private feedback or a suggestion to the StartupArea team')
    .addStringOption(option =>
      option.setName('message')
        .setDescription('Your feedback or suggestion')
        .setRequired(true)
        .setMaxLength(1500)
    ),

  new SlashCommandBuilder()
    .setName('help')
    .setDescription('See what StartupArea Zem can do')
].map(command => command.toJSON());

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(config.discordToken);
  await rest.put(
    Routes.applicationGuildCommands(config.clientId, config.guildId),
    { body: commands }
  );
  console.log(`Registered ${commands.length} StartupArea slash commands.`);
}

function splitDiscordMessage(value, maxLength = 1900) {
  const text = String(value ?? '').trim();
  if (!text) return ["I couldn't generate a response. Please try again."];

  const chunks = [];
  let remaining = text;

  while (remaining.length > maxLength) {
    let cut = remaining.lastIndexOf('\n', maxLength);
    if (cut < Math.floor(maxLength * 0.55)) {
      cut = remaining.lastIndexOf(' ', maxLength);
    }
    if (cut < Math.floor(maxLength * 0.55)) cut = maxLength;

    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

async function sendInteractionText(interaction, text) {
  const chunks = splitDiscordMessage(text);
  await interaction.editReply(chunks[0]);
  for (const chunk of chunks.slice(1)) {
    await interaction.followUp({ content: chunk });
  }
}

async function requireDatabase(interaction) {
  if (isDatabaseEnabled()) return true;
  await interaction.editReply(
    'This feature needs Supabase. Add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` to your hosting environment, then run the updated `schema.sql` in Supabase.'
  );
  return false;
}

function validHttpUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

client.once('ready', async () => {
  console.log(`Logged in as ${client.user.tag}`);
  try {
    await registerCommands();
  } catch (error) {
    console.error('Could not register slash commands:', error);
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  try {
    const command = interaction.commandName;

    if (command === 'help') {
      const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle('🤖 StartupArea Zem')
        .setDescription('Your AI assistant for building, launching and growing startups.')
        .addFields(
          { name: '/ask', value: 'Ask startup, business, product or technology questions.' },
          { name: '/idea', value: 'Get a structured review of a startup idea.' },
          { name: '/pitch', value: 'Get feedback on your startup pitch.' },
          { name: '/resources', value: 'Find tools and resources for a topic.' },
          { name: '/startup', value: 'Showcase your startup to the community.' },
          { name: '/profile', value: 'Create your builder profile.' },
          { name: '/cofounder', value: 'Search for potential collaborators.' },
          { name: '/feedback', value: 'Send a private suggestion to the team.' }
        )
        .setFooter({ text: 'StartupArea • Build together. Grow together.' });

      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (command === 'ask' || command === 'idea' || command === 'pitch' || command === 'resources') {
      await interaction.deferReply();

      let answer;
      if (command === 'ask') {
        answer = await askZem(interaction.options.getString('question'), 'general');
      } else if (command === 'idea') {
        answer = await askZem(interaction.options.getString('idea'), 'idea');
      } else if (command === 'pitch') {
        answer = await askZem(interaction.options.getString('pitch'), 'pitch');
      } else {
        answer = await askZem(interaction.options.getString('topic'), 'resources');
      }

      await sendInteractionText(interaction, `🤖 **Zem — StartupArea AI**\n\n${answer}`);
      return;
    }

    if (command === 'startup') {
      await interaction.deferReply();
      if (!(await requireDatabase(interaction))) return;

      const name = interaction.options.getString('name', true).trim();
      const description = interaction.options.getString('description', true).trim();
      const rawUrl = interaction.options.getString('url');
      const url = validHttpUrl(rawUrl);

      if (rawUrl && !url) {
        await interaction.editReply('Please provide a valid website URL beginning with https:// or http://.');
        return;
      }

      await saveStartup({
        discordId: interaction.user.id,
        founderTag: interaction.user.tag,
        name,
        description,
        url
      });

      const embed = new EmbedBuilder()
        .setColor(0x8B5CF6)
        .setTitle(`🚀 ${name}`)
        .setDescription(description)
        .addFields({ name: 'Shared by', value: interaction.user.toString(), inline: true })
        .setFooter({ text: 'StartupArea • Startup showcase' });

      if (url) embed.addFields({ name: 'Website / Demo', value: url });
      await interaction.editReply({ content: 'A new community startup has been submitted!', embeds: [embed] });
      return;
    }

    if (command === 'profile') {
      await interaction.deferReply({ ephemeral: true });
      if (!(await requireDatabase(interaction))) return;

      const profile = {
        discordId: interaction.user.id,
        displayName: interaction.user.globalName || interaction.user.username,
        role: interaction.options.getString('role', true),
        skills: interaction.options.getString('skills', true).trim(),
        lookingFor: interaction.options.getString('looking_for')?.trim() || '',
        bio: interaction.options.getString('bio')?.trim() || ''
      };

      await saveMemberProfile(profile);
      await interaction.editReply(
        '✅ Your StartupArea builder profile has been saved. You can update it anytime by running `/profile` again. Other members may find it using `/cofounder`.'
      );
      return;
    }

    if (command === 'cofounder') {
      await interaction.deferReply({ ephemeral: true });
      if (!(await requireDatabase(interaction))) return;

      const term = interaction.options.getString('search', true).trim();
      const profiles = await findCofounders(term, interaction.user.id);

      if (!profiles.length) {
        await interaction.editReply(`I couldn't find profiles matching **${term}** yet. Invite members to create profiles with \`/profile\`.`);
        return;
      }

      const lines = profiles.map(profile => {
        const parts = [
          `**${profile.display_name || 'StartupArea member'}** — ${profile.role || 'Role not specified'}`,
          `Skills: ${profile.skills || 'Not listed'}`,
          profile.looking_for ? `Looking for: ${profile.looking_for}` : null,
          profile.bio ? `About: ${profile.bio}` : null,
          `Discord: <@${profile.discord_id}>`
        ].filter(Boolean);
        return parts.join('\n');
      });

      await sendInteractionText(interaction, `🔎 **Potential collaborators matching "${term}"**\n\n${lines.join('\n\n')}`);
      return;
    }

    if (command === 'feedback') {
      await interaction.deferReply({ ephemeral: true });
      if (!(await requireDatabase(interaction))) return;

      const message = interaction.options.getString('message', true).trim();
      await saveFeedback({ discordId: interaction.user.id, message });
      await interaction.editReply('✅ Thanks! Your feedback has been sent privately to the StartupArea team.');
    }
  } catch (error) {
    console.error(`Command ${interaction.commandName} failed:`, error);

    const message = 'Something went wrong while processing that command. Please try again in a moment.';
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

// Zem responds when directly mentioned, not whenever somebody types the word "zem".
client.on('messageCreate', async message => {
  if (message.author.bot || !client.user || !message.mentions.has(client.user)) return;

  const prompt = message.content
    .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
    .trim();

  if (!prompt) {
    await message.reply('Hey! Ask me something about startups, products, marketing or building a business. Try `/help`.');
    return;
  }

  try {
    const answer = await askZem(prompt, 'general');
    const chunks = splitDiscordMessage(`🤖 **Zem:**\n${answer}`);
    await message.reply(chunks[0]);
    for (const chunk of chunks.slice(1)) {
      await message.channel.send(chunk);
    }
  } catch (error) {
    console.error('Mention reply failed:', error);
    await message.reply("I'm having trouble answering right now. Please try again shortly.");
  }
});

client.on('error', error => console.error('Discord client error:', error));

process.on('unhandledRejection', error => {
  console.error('Unhandled promise rejection:', error);
});

client.login(config.discordToken);
