
import {
    Client,
    Interaction,
    AutocompleteInteraction,
    ChatInputCommandInteraction
} from 'discord.js';

import { BOT_CHANNEL_ID } from '../utils/permissions/common.js';

export default {
    async execute(interaction: Interaction, client: Client): Promise<void> {

        // Tratar autocomplete
        if (interaction.isAutocomplete()) {
            if (interaction.channelId !== BOT_CHANNEL_ID) {
                await interaction.respond([]);
                return;
            }

            const command = client.commands.get(interaction.commandName) as
                | {
                    autocomplete?: (
                        interaction: AutocompleteInteraction
                    ) => Promise<void>;
                }
                | undefined;

            if (command?.autocomplete) {
                await command.autocomplete(interaction);
            }

            return;
        }

        if (!interaction.isChatInputCommand()) return;

        // Restringir comandos ao canal #bot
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
                content: 'Ocorreu um erro ao executar este comando.',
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
