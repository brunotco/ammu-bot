import { Client, Interaction } from 'discord.js';
import { BOT_CHANNEL_ID } from '../utils/permissions.js';

export default {
    async execute(interaction: Interaction, client: Client): Promise<void> {
        if (!interaction.isChatInputCommand()) return;

        // Restrict all bot commands to the #bot channel
        if (interaction.channelId !== BOT_CHANNEL_ID) {
            await interaction.reply({
                content: '❌ Todos os comandos do bot só podem ser utilizados no canal <#1579541671895638156>.',
                ephemeral: true
            });
            return;
        }

        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            await command.execute(interaction, client);
        } catch (error) {
            console.error(`Command error: ${interaction.commandName}`, error);

            const response = {
                content: 'An error occurred while executing this command.',
                ephemeral: true
            };

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(response);
            } else {
                await interaction.reply(response);
            }
        }
    }
};
