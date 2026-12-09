import {
    Client,
    Interaction,
    AutocompleteInteraction,
    ButtonInteraction
} from 'discord.js';

import { BOT_CHANNEL_ID } from '../utils/permissions/common.js';

export default {
    async execute(interaction: Interaction, client: Client): Promise<void> {
        
        // Tratar autocomplete
        if (interaction.isAutocomplete()) {
            const command = client.commands.get(interaction.commandName) as
                | {
                    autocomplete?: (
                        interaction: AutocompleteInteraction
                    ) => Promise<void>;
                }
                | undefined;

            if (command?.autocomplete) {
                try {
                    await command.autocomplete(interaction);
                } catch (error) {
                    console.error(
                        `Erro no autocomplete de ${interaction.commandName}:`,
                        error
                    );

                    await interaction.respond([]).catch(() => {});
                }
            }

            return;
        }

        // Tratar botões do comando pagamentos
        if (interaction.isButton()) {
            const command = client.commands.get('pagamentos') as
                | {
                    button?: (
                        interaction: ButtonInteraction
                    ) => Promise<void>;
                }
                | undefined;

            if (command?.button) {
                try {
                    await command.button(interaction);
                } catch (error) {
                    console.error('Erro ao processar botão:', error);

                    if (interaction.replied || interaction.deferred) {
                        await interaction.followUp({
                            content: '❌ Ocorreu um erro ao processar esta ação.',
                            ephemeral: true
                        });
                    } else {
                        await interaction.reply({
                            content: '❌ Ocorreu um erro ao processar esta ação.',
                            ephemeral: true
                        });
                    }
                }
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
                content: '❌ Ocorreu um erro ao executar este comando.',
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
