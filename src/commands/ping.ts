import {
    SlashCommandBuilder
} from 'discord.js';

import type { BotCommand } from '../types/index.js';

const command: BotCommand = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Check the bot latency'),

    async execute(interaction) {
        await interaction.reply({
            content: `Pong! 🏓 API Latency: ${interaction.client.ws.ping}ms`
        });
    }
};

export default command;