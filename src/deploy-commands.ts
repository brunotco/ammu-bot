import 'dotenv/config';

import {
    REST,
    Routes
} from 'discord.js';

import fs from 'node:fs';
import path from 'node:path';

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
    throw new Error(
        'Missing DISCORD_TOKEN, CLIENT_ID or GUILD_ID environment variables!'
    );
}

// Register the bot's slash commands.
async function deployCommands(): Promise<void> {
    const commandsPath = path.join(__dirname, 'commands');

    const commandFiles = fs.readdirSync(commandsPath)
        .filter(file => file.endsWith('.ts') || file.endsWith('.js'));

    const commands = commandFiles.map(file => {
        const command = require(
            path.join(commandsPath, file)
        ).default;

        return command.data.toJSON();
    });

    const rest = new REST({ version: '10' })
        .setToken(DISCORD_TOKEN);

    console.log('Registering slash commands...');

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
