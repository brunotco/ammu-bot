import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';

import type { BotCommand } from '../types/index.js';

const command: BotCommand = {
    data: new SlashCommandBuilder()
        .setName('info')
        .setDescription('Show bot information'),

    async execute(interaction) {
        const client = interaction.client;

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('Bot Information')
            .addFields(
                {
                    name: 'Bot Name',
                    value: client.user?.username ?? 'Unknown',
                    inline: true
                },
                {
                    name: 'Servers',
                    value: `${client.guilds.cache.size}`,
                    inline: true
                },
                {
                    name: 'Ping',
                    value: `${client.ws.ping}ms`,
                    inline: true
                }
            )
            .setTimestamp();

        await interaction.reply({
            embeds: [embed]
        });
    }
};

export default command;