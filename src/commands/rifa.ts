
import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
import { RIFA_ROLE_IDS } from '../utils/permissions/rifas.js';
import { hasAllowedRole } from '../utils/permissions/common.js';
import {
    loadRifas,
    saveRifas,
    atualizarListaPublica
} from '../utils/stores/rifas-store.js';

const command = {
    data: new SlashCommandBuilder()
        .setName('rifa')
        .setDescription('Registar um bilhete de rifa')
        .addStringOption(option =>
            option.setName('numero')
                .setDescription('Número do bilhete')
                .setRequired(true)
                .setMaxLength(20))
        .addStringOption(option =>
            option.setName('nome')
                .setDescription('Nome do participante')
                .setRequired(true)
                .setMaxLength(100))
        .addStringOption(option =>
            option.setName('contacto')
                .setDescription('Contacto do participante')
                .setRequired(true)
                .setMaxLength(100)),

    async execute(interaction: ChatInputCommandInteraction) {
        if (!hasAllowedRole(interaction, RIFA_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para utilizar este comando.',
                ephemeral: true
            });
            return;
        }

        const numero = interaction.options.getString('numero', true).trim();
        const nome = interaction.options.getString('nome', true).trim();
        const contacto = interaction.options.getString('contacto', true).trim();

        if (!numero || !nome || !contacto) {
            await interaction.reply({
                content: 'Todos os campos são obrigatórios.',
                ephemeral: true
            });
            return;
        }

        try {
            const dados = loadRifas();

            if (dados.rifas.some(rifa => rifa.numero === numero)) {
                await interaction.reply({
                    content: `❌ O bilhete **${numero}** já está registado!`,
                    ephemeral: true
                });
                return;
            }

            dados.rifas.push({
                numero,
                nome,
                contacto,
                data: new Date().toISOString()
            });

            saveRifas(dados);

            let mensagem = '✅ **Rifa registada com sucesso!**';

            try {
                await atualizarListaPublica(interaction.client);
            } catch (error) {
                console.error('Erro ao atualizar a lista pública de rifas:', error);
                mensagem += '\n⚠️ A lista pública não foi atualizada. A rifa ficou guardada.';
            }

            await interaction.reply({
                content:
                    `${mensagem}\n\n` +
                    `**Bilhete:** ${numero}\n` +
                    `**Nome:** ${nome}\n` +
                    `**Contacto:** ${contacto}`,
                ephemeral: true
            });
        } catch (error) {
            console.error('Erro ao registar rifa:', error);

            await interaction.reply({
                content: 'Ocorreu um erro ao guardar a rifa.',
                ephemeral: true
            });
        }
    }
};

export default command;
