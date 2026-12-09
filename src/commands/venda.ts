
import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';

import type {
    ChatInputCommandInteraction,
    AutocompleteInteraction
} from 'discord.js';

import {
    VENDAS_CHANNEL_ID,
    VENDA_ROLE_IDS,
    VENDA_EXCLUDED_ROLE_IDS
} from '../utils/permissions/vendas.js';

import { hasAllowedRole } from '../utils/permissions/common.js';


const command = {
    data: new SlashCommandBuilder()
        .setName('venda')
        .setDescription('Registar uma venda')
        .addNumberOption(option =>
            option
                .setName('valor')
                .setDescription('Valor da venda em euros')
                .setRequired(true)
                .setMinValue(0.01)
        )
        .addStringOption(option =>
            option
                .setName('cliente')
                .setDescription('Pesquisar o cargo do cliente')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    async autocomplete(interaction: AutocompleteInteraction) {
        if (!interaction.guild) {
            await interaction.respond([]);
            return;
        }

        const pesquisa = interaction.options
            .getFocused()
            .toLowerCase();

        const cargos = interaction.guild.roles.cache
            .filter(role =>
                role.id !== interaction.guild!.id &&
                !VENDA_EXCLUDED_ROLE_IDS.includes(role.id) &&
                role.name.toLowerCase().includes(pesquisa)
            )
            .map(role => ({
                name: role.name.slice(0, 100),
                value: role.id
            }))
            .slice(0, 25);

        await interaction.respond(cargos);
    },

    async execute(interaction: ChatInputCommandInteraction) {
        if (!hasAllowedRole(interaction, VENDA_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para registar vendas.',
                ephemeral: true
            });
            return;
        }

        if (!interaction.guild) {
            await interaction.reply({
                content: 'Este comando só pode ser utilizado no servidor.',
                ephemeral: true
            });
            return;
        }

        const valor = interaction.options.getNumber('valor', true);
        const clienteId = interaction.options.getString('cliente', true);

        // Validar o cargo escolhido
        const cliente = interaction.guild.roles.cache.get(clienteId);

        if (
            !cliente ||
            cliente.id === interaction.guild.id ||
            VENDA_EXCLUDED_ROLE_IDS.includes(cliente.id)
        ) {
            await interaction.reply({
                content: '❌ O cargo selecionado não é válido.',
                ephemeral: true
            });
            return;
        }

        try {
            const canal = await interaction.client.channels.fetch(
                VENDAS_CHANNEL_ID
            );

            if (!canal || !canal.isTextBased() || !('send' in canal)) {
                throw new Error('Canal de vendas inválido.');
            }

            const formatador = new Intl.NumberFormat('pt-PT', {
                style: 'currency',
                currency: 'EUR'
            });

            const embed = new EmbedBuilder()
                .setColor(0x2ecc71)
                .setTitle('🛒 Nova Venda')
                .addFields(
                    {
                        name: '👤 Funcionário',
                        value: `${interaction.user}`,
                        inline: true
                    },
                    {
                        name: '💰 Valor',
                        value: formatador.format(valor),
                        inline: true
                    },
                    {
                        name: '🏷️ Cliente',
                        value: `${cliente}`,
                        inline: true
                    }
                )
                .setTimestamp();

            await canal.send({ embeds: [embed] });

            await interaction.reply({
                content: '✅ Venda registada com sucesso!',
                ephemeral: true
            });

        } catch (error) {
            console.error('Erro ao registar venda:', error);

            await interaction.reply({
                content: '❌ Ocorreu um erro ao registar a venda.',
                ephemeral: true
            });
        }
    }
};

export default command;
