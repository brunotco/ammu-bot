import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
import { RESET_RIFAS_ROLE_IDS, BOT_CHANNEL_ID, hasAllowedRole } from '../utils/permissions.js';
import fs from 'node:fs';
import path from 'node:path';

const dataDirectory = path.join(process.cwd(), 'data');
const dataFile = path.join(dataDirectory, 'rifas.json');

const command = {
    data: new SlashCommandBuilder()
        .setName('reset-rifas')
        .setDescription('Apagar todos os bilhetes registados')
        .addStringOption(option =>
            option
                .setName('confirmacao')
                .setDescription('Confirma que queres apagar todos os registos')
                .setRequired(true)
                .addChoices(
                    { name: 'Confirmar eliminação', value: 'confirmar' },
                    { name: 'Cancelar', value: 'cancelar' }
                )
        ),

    async execute(interaction: ChatInputCommandInteraction) {
        if (interaction.channelId !== BOT_CHANNEL_ID) {
            await interaction.reply({
                content: '❌ Os comandos do bot só podem ser utilizados no canal <#1579541671895638156>.',
                ephemeral: true
            });
            return;
        }
        if (!hasAllowedRole(interaction, RESET_RIFAS_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Apenas o Patrão pode utilizar este comando.',
                ephemeral: true
            });
            return;
        }
        
        const confirmacao = interaction.options.getString(
            'confirmacao',
            true
        );

        if (confirmacao !== 'confirmar') {
            await interaction.reply({
                content: '❎ Operação cancelada. Nenhum registo foi apagado.',
                ephemeral: true
            });
            return;
        }

        try {
            fs.mkdirSync(dataDirectory, { recursive: true });

            fs.writeFileSync(
                dataFile,
                JSON.stringify([], null, 2),
                'utf-8'
            );

            await interaction.reply({
                content: '🗑️ **Todas as rifas foram apagadas com sucesso!**',
                ephemeral: true
            });

        } catch (error) {
            console.error('Erro ao apagar rifas:', error);

            await interaction.reply({
                content: 'Ocorreu um erro ao apagar os registos.',
                ephemeral: true
            });
        }
    }
};

export default command;
