import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';

import type { BotCommand } from '../types/index.js';

const command: BotCommand = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Show available commands'),

    async execute(interaction) {
        const commands = interaction.client.commands;

        const description = [...commands.values()]
            .map(command =>
                `**/${command.data.name}** — ${command.data.description}`
            )
            .join('\n');

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('Bot Commands')
            .setDescription(description || 'No commands available.')
            .setFooter({ text: 'Discord Bot' });

        await interaction.reply({
            embeds: [embed]
        });
    }
};

export default command;