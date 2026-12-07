import 'dotenv/config';

import {
    REST,
    Routes,
    SlashCommandBuilder
} from 'discord.js';

import fs from 'node:fs';
import path from 'node:path';

const DISCORD_TOKEN: string = process.env.DISCORD_TOKEN ?? '';
const CLIENT_ID: string = process.env.CLIENT_ID ?? '';
const GUILD_ID: string = process.env.GUILD_ID ?? '';

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
    throw new Error(
        'Missing DISCORD_TOKEN, CLIENT_ID or GUILD_ID environment variables!'
    );
}

async function deployCommands(): Promise<void> {
    const commandsPath = path.join(__dirname, 'commands');

    const commandFiles = fs.readdirSync(commandsPath)
        .filter(file => file.endsWith('.js'));

    const commands: ReturnType<SlashCommandBuilder['toJSON']>[] = [];

    for (const file of commandFiles) {
        const commandModule = require(
            path.join(commandsPath, file)
        ) as Record<string, {
            data?: {
                toJSON: () => ReturnType<SlashCommandBuilder['toJSON']>
            }
        }>;

        for (const command of Object.values(commandModule)) {
            if (
                command?.data &&
                typeof command.data.toJSON === 'function'
            ) {
                commands.push(command.data.toJSON());
            }
        }
    }

    const rest = new REST({ version: '10' })
        .setToken(DISCORD_TOKEN);

    console.log('Registering slash commands...');
    console.log('Commands:', commands.map(command => command.name));

    await rest.put(
        Routes.applicationGuildCommands(
            CLIENT_ID,
            GUILD_ID
        ),
        { body: commands }
    );

    console.log('Slash commands registered successfully!');
}

deployCommands().catch(console.error);
