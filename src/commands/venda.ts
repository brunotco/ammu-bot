
import {
    SlashCommandBuilder,
    ChatInputCommandInteraction,
    AutocompleteInteraction,
    EmbedBuilder,
    ChannelType
} from 'discord.js';

import {
    VENDA_ROLE_IDS,
    VENDA_EXCLUDED_ROLE_IDS,
    VENDAS_CHANNEL_LIMPO_ID,
    VENDAS_CHANNEL_SUJO_ID
} from '../utils/permissions/vendas.js';

import { hasAllowedRole } from '../utils/permissions/common.js';

import fs from 'node:fs';
import path from 'node:path';

interface Venda {
    id: string;
    funcionarioId: string;
    funcionarioNome: string;
    tipo: 'sujo' | 'limpo';
    valor: number;
    clienteId: string;
    clienteNome: string;
    data: string;
}

const dataDirectory = path.join(process.cwd(), 'data');
const dataFile = path.join(dataDirectory, 'vendas.json');

function carregarVendas(): Venda[] {
    if (!fs.existsSync(dataFile)) {
        return [];
    }

    return JSON.parse(fs.readFileSync(dataFile, 'utf8')) as Venda[];
}

function guardarVendas(vendas: Venda[]): void {
    fs.mkdirSync(dataDirectory, { recursive: true });

    fs.writeFileSync(
        dataFile,
        JSON.stringify(vendas, null, 2),
        'utf8'
    );
}

const command = {
    data: new SlashCommandBuilder()
        .setName('venda')
        .setDescription('Registar uma venda')
        .addStringOption(option =>
            option
                .setName('tipo')
                .setDescription('Tipo de venda')
                .setRequired(true)
                .addChoices(
                    { name: 'Sujo', value: 'sujo' },
                    { name: 'Limpo', value: 'limpo' }
                )
        )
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
                .setDescription('Pesquisa o cargo do cliente')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    async autocomplete(interaction: AutocompleteInteraction) {
        try {
            if (!interaction.guild) {
                await interaction.respond([]);
                return;
            }

            const pesquisa = interaction.options.getFocused().toLowerCase();

            const cargos = await interaction.guild.roles.fetch();

            const escolhas = cargos
                .filter(role =>
                    role.id !== interaction.guildId &&
                    !VENDA_EXCLUDED_ROLE_IDS.includes(role.id) &&
                    role.name.toLowerCase().includes(pesquisa)
                )
                .map(role => ({
                    name: role.name.substring(0, 100),
                    value: role.id
                }))
                .slice(0, 25);

            await interaction.respond(escolhas);

        } catch (error) {
            console.error('Erro no autocomplete de clientes:', error);

            if (!interaction.responded) {
                await interaction.respond([]).catch(() => {});
            }
        }
    },

    async execute(interaction: ChatInputCommandInteraction) {
        if (!hasAllowedRole(interaction, VENDA_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para registar vendas.',
                ephemeral: true
            });
            return;
        }

        const tipo = interaction.options.getString('tipo', true) as
            | 'sujo'
            | 'limpo';

        const valor = interaction.options.getNumber('valor', true);
        const clienteId = interaction.options.getString('cliente', true);

        const cliente = await interaction.guild!.roles.fetch(clienteId);

        if (!cliente || VENDA_EXCLUDED_ROLE_IDS.includes(cliente.id)) {
            await interaction.reply({
                content: '❌ O cargo selecionado não é válido como cliente.',
                ephemeral: true
            });
            return;
        }

        await interaction.deferReply({ ephemeral: true });

        try {
            const channelId = tipo === 'sujo'
                ? VENDAS_CHANNEL_SUJO_ID
                : VENDAS_CHANNEL_LIMPO_ID;

            const channel = await interaction.guild!.channels.fetch(channelId);

            if (!channel || channel.type !== ChannelType.GuildText) {
                await interaction.editReply(
                    '❌ Não foi possível encontrar o canal de vendas configurado.'
                );
                return;
            }

            const venda: Venda = {
                id: `${Date.now()}-${interaction.user.id}`,
                funcionarioId: interaction.user.id,
                funcionarioNome: interaction.user.username,
                tipo,
                valor,
                clienteId: cliente.id,
                clienteNome: cliente.name,
                data: new Date().toISOString()
            };

            const vendas = carregarVendas();
            vendas.push(venda);
            guardarVendas(vendas);

            const embed = new EmbedBuilder()
                .setTitle(
                    tipo === 'sujo'
                        ? '🧾 Venda a Sujo'
                        : '🧾 Venda a Limpo'
                )
                .addFields(
                    {
                        name: 'Funcionário',
                        value: `<@${interaction.user.id}>`,
                        inline: true
                    },
                    {
                        name: 'Valor',
                        value: valor.toLocaleString('de-DE', {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 0
                        }) + ' €',
                        inline: true
                    },
                    {
                        name: 'Cliente',
                        value: `<@&${cliente.id}>`,
                        inline: true
                    }
                )
                .setTimestamp();

            await channel.send({ embeds: [embed] });

            await interaction.editReply(
                `✅ Venda ${tipo} de ${valor.toLocaleString('de-DE', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0
                }) + ' €'} registada com sucesso!`
            );

        } catch (error) {
            console.error('Erro ao registar venda:', error);

            await interaction.editReply(
                '❌ Ocorreu um erro ao registar a venda.'
            );
        }
    }
};

export default command;
