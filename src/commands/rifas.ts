
import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
import { RIFA_ROLE_IDS } from '../utils/permissions/rifas.js';
import { hasAllowedRole } from '../utils/permissions/common.js';
import {
    loadRifas,
    criarEmbedsRifas
} from '../utils/stores/rifas-store.js';

const command = {
    data: new SlashCommandBuilder()
        .setName('rifas')
        .setDescription('Ver todas as rifas registadas'),

    async execute(interaction: ChatInputCommandInteraction) {
        if (!hasAllowedRole(interaction, RIFA_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para utilizar este comando.',
                ephemeral: true
            });
            return;
        }

        try {
            const dados = loadRifas();
            const embeds = criarEmbedsRifas(dados);

            await interaction.reply({
                embeds: embeds.slice(0, 10),
                ephemeral: true
            });
        } catch (error) {
            console.error('Erro ao consultar rifas:', error);

            await interaction.reply({
                content: 'Ocorreu um erro ao consultar as rifas.',
                ephemeral: true
            });
        }
    }
};

export default command;
