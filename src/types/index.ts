import {
    ChatInputCommandInteraction,
    Client,
    SlashCommandBuilder
} from 'discord.js';

export interface BotCommand {
    data: SlashCommandBuilder;

    execute(
        interaction: ChatInputCommandInteraction,
        client: Client
    ): Promise<void>;
}