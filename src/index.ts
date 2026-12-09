import 'dotenv/config';

import {
    Client,
    Collection,
    GatewayIntentBits,
    Events
} from 'discord.js';

import fs from 'node:fs';
import path from 'node:path';

import type { BotCommand } from './types/index.js';

import readyEvent from './events/ready.js';
import interactionCreateEvent from './events/interactionCreate.js';

const token = process.env.DISCORD_TOKEN;

if (!token) {
    throw new Error('DISCORD_TOKEN is missing!');
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

client.commands = new Collection<string, BotCommand>();

// Load commands
const commandsPath = path.join(__dirname, 'commands');

const commandFiles = fs.readdirSync(commandsPath)
    .filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const commandModule = require(
        path.join(commandsPath, file)
    ) as Record<string, BotCommand>;

    for (const command of Object.values(commandModule)) {
        if (
            !command ||
            !command.data ||
            typeof command.execute !== 'function'
        ) {
            continue;
        }

        client.commands.set(command.data.name, command);

        console.log(`Loaded command: ${command.data.name}`);
    }
}

// Register events
client.once(Events.ClientReady, () => {
    readyEvent.execute(client);
});

client.on(Events.InteractionCreate, async interaction => {
    await interactionCreateEvent.execute(interaction, client);
});

// Start bot
client.login(token);
