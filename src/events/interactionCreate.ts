import {
    Client,
    Interaction,
    MessageFlags
} from 'discord.js';

export default {
    async execute(
        interaction: Interaction,
        client: Client
    ): Promise<void> {
        if (!interaction.isChatInputCommand()) return;

        const command = client.commands.get(
            interaction.commandName
        );

        if (!command) return;

        try {
            await command.execute(interaction, client);
        } catch (error) {
            console.error(
                `Command error: ${interaction.commandName}`,
                error
            );

            const response = {
                content: 'An error occurred while executing this command.',
                flags: MessageFlags.Ephemeral
            };

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(response);
            } else {
                await interaction.reply(response);
            }
        }
    }
};