
import {
    SlashCommandBuilder,
    ChatInputCommandInteraction,
    AutocompleteInteraction,
    ButtonInteraction,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType
} from 'discord.js';

import {
    VENDA_ROLE_IDS,
    VENDAS_PROCESSAR_ROLE_IDS
} from '../utils/permissions/vendas.js';

import { hasAllowedRole } from '../utils/permissions/common.js';

import { VENDEDORES_CANAIS } from '../utils/permissions/vendedores.js';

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

const dataFile = path.join(process.cwd(), 'data', 'vendas.json');

const pagamentosPendentes = new Map<
    string,
    { vendedorId: string; vendaIds: string[] }
>();

function carregarVendas(): Venda[] {
    if (!fs.existsSync(dataFile)) return [];

    return JSON.parse(fs.readFileSync(dataFile, 'utf8')) as Venda[];
}

function guardarVendas(vendas: Venda[]): void {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(vendas, null, 2), 'utf8');
}

function formatarEuro(valor: number): string {
    return valor.toLocaleString('de-DE', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }) + ' €';
}

function calcularComissao(valor: number): number {
    return Math.round(valor * 0.15 * 100) / 100;
}

const command = {
    data: new SlashCommandBuilder()
        .setName('pagamentos')
        .setDescription('Consultar e processar pagamentos')
        .addSubcommand(sub =>
            sub
                .setName('vendedor')
                .setDescription('Consultar vendas pendentes de um funcionário')
                .addStringOption(option =>
                    option
                        .setName('utilizador')
                        .setDescription('Escolhe o funcionário')
                        .setRequired(true)
                        .setAutocomplete(true)
                )
        )
        .addSubcommand(sub =>
            sub
                .setName('pagar')
                .setDescription('Processar o pagamento de um funcionário')
                .addStringOption(option =>
                    option
                        .setName('utilizador')
                        .setDescription('Escolhe o funcionário')
                        .setRequired(true)
                        .setAutocomplete(true)
                )
        ),

    async autocomplete(interaction: AutocompleteInteraction) {
        try {
            const pesquisa = interaction.options.getFocused().toLowerCase();

            if (!interaction.guild) {
                await interaction.respond([]);
                return;
            }

            const membros = await interaction.guild.members.fetch();

            const escolhas = membros
                .filter(member =>
                    VENDA_ROLE_IDS.some(roleId =>
                        member.roles.cache.has(roleId)
                    ) &&
                    (
                        member.displayName.toLowerCase().includes(pesquisa) ||
                        member.user.username.toLowerCase().includes(pesquisa)
                    )
                )
                .map(member => ({
                    name: member.displayName.substring(0, 100),
                    value: member.id
                }))
                .slice(0, 25);

            await interaction.respond(escolhas);

        } catch (error) {
            console.error('Erro no autocomplete de funcionários:', error);

            if (!interaction.responded) {
                await interaction.respond([]).catch(() => {});
            }
        }
    },

    async execute(interaction: ChatInputCommandInteraction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'vendedor') {
            if (!hasAllowedRole(interaction, VENDA_ROLE_IDS)) {
                await interaction.reply({
                    content: '❌ Não tens autorização para consultar pagamentos.',
                    ephemeral: true
                });
                return;
            }
        }

        if (subcommand === 'pagar') {
            if (!hasAllowedRole(interaction, VENDAS_PROCESSAR_ROLE_IDS)) {
                await interaction.reply({
                    content: '❌ Não tens autorização para processar pagamentos.',
                    ephemeral: true
                });
                return;
            }
        }

        const vendedorId = interaction.options.getString('utilizador', true);

        const membro = await interaction.guild!.members.fetch(vendedorId);

        if (!VENDA_ROLE_IDS.some(roleId => membro.roles.cache.has(roleId))) {
            await interaction.reply({
                content: '❌ Este utilizador não é um vendedor autorizado.',
                ephemeral: true
            });
            return;
        }

        const vendas = carregarVendas();

        const vendasVendedor = vendas.filter(
            venda => venda.funcionarioId === vendedorId
        );

        if (vendasVendedor.length === 0) {
            await interaction.reply({
                content: `ℹ️ **${membro.displayName}** não tem vendas pendentes.`,
                ephemeral: true
            });
            return;
        }

        const vendasSujas = vendasVendedor.filter(v => v.tipo === 'sujo');
        const vendasLimpas = vendasVendedor.filter(v => v.tipo === 'limpo');

        const totalSujo = vendasSujas.reduce((soma, v) => soma + v.valor, 0);
        const totalLimpo = vendasLimpas.reduce((soma, v) => soma + v.valor, 0);

        const comissaoSujo = calcularComissao(totalSujo);
        const comissaoLimpo = calcularComissao(totalLimpo);
        const totalComissao = comissaoSujo + comissaoLimpo;

        const embed = new EmbedBuilder()
            .setTitle('💰 Pagamentos — ' + membro.displayName)
            .setDescription(`Vendas pendentes de <@${vendedorId}>`)
            .addFields(
                {
                    name: '💶 Vendas a Sujo',
                    value:
                        `Quantidade: **${vendasSujas.length}**\n` +
                        `Total vendido: **${formatarEuro(totalSujo)}**\n` +
                        `Comissão (15%): **${formatarEuro(comissaoSujo)}**`,
                    inline: false
                },
                {
                    name: '💵 Vendas a Limpo',
                    value:
                        `Quantidade: **${vendasLimpas.length}**\n` +
                        `Total vendido: **${formatarEuro(totalLimpo)}**\n` +
                        `Comissão (15%): **${formatarEuro(comissaoLimpo)}**`,
                    inline: false
                },
                {
                    name: '📈 Resumo',
                    value:
                        `Total de vendas: **${vendasVendedor.length}**\n` +
                        `Total vendido: **${formatarEuro(totalSujo + totalLimpo)}**\n` +
                        `**Total a pagar: ${formatarEuro(totalComissao)}**`,
                    inline: false
                }
            )
            .setTimestamp();

        if (subcommand === 'vendedor') {
            await interaction.reply({
                embeds: [embed],
                ephemeral: true
            });
            return;
        }

        const token = `${Date.now()}-${vendedorId}`;

        pagamentosPendentes.set(token, {
            vendedorId,
            vendaIds: vendasVendedor.map(v => v.id)
        });

        const botoes = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId(`pagamentos_confirmar:${token}`)
                .setLabel('Confirmar pagamento')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`pagamentos_cancelar:${token}`)
                .setLabel('Cancelar')
                .setStyle(ButtonStyle.Secondary)
        );

        await interaction.reply({
            content: `ℹ️ **Confirma o pagamento a ${membro.displayName}?**\nAs vendas apresentadas serão removidas dos pagamentos pendentes depois da confirmação.`,
            embeds: [embed],
            components: [botoes],
            ephemeral: true
        });
    },

    async button(interaction: ButtonInteraction) {
        const [acao, token] = interaction.customId.split(':');

        const pagamento = pagamentosPendentes.get(token);

        if (!pagamento) {
            await interaction.update({
                content: 'ℹ️ Esta confirmação expirou ou já foi utilizada. Executa novamente o comando.',
                embeds: [],
                components: []
            });
            return;
        }

        if (acao === 'pagamentos_cancelar') {
            pagamentosPendentes.delete(token);

            await interaction.update({
                content: '❌ Pagamento cancelado. Nenhuma venda foi removida.',
                embeds: [],
                components: []
            });
            return;
        }

        if (acao !== 'pagamentos_confirmar') return;

        if (!interaction.guild) {
            await interaction.update({
                content: '❌ Não foi possível identificar o servidor.',
                embeds: [],
                components: []
            });
            return;
        }

        const membro = await interaction.guild.members.fetch(interaction.user.id);

        if (!VENDAS_PROCESSAR_ROLE_IDS.some(roleId =>
            membro.roles.cache.has(roleId)
        )) {
            await interaction.reply({
                content: '❌ Não tens autorização para confirmar pagamentos.',
                ephemeral: true
            });
            return;
        }

        const vendas = carregarVendas();

        const idsParaPagar = new Set(pagamento.vendaIds);

        const vendasPagas = vendas.filter(venda =>
            venda.funcionarioId === pagamento.vendedorId &&
            idsParaPagar.has(venda.id)
        );

        if (vendasPagas.length === 0) {
            pagamentosPendentes.delete(token);

            await interaction.update({
                content: 'ℹ️ Estas vendas já não estão pendentes.',
                embeds: [],
                components: []
            });
            return;
        }

        
        const totalSujo = vendasPagas
            .filter(v => v.tipo === 'sujo')
            .reduce((soma, v) => soma + v.valor, 0);

        const totalLimpo = vendasPagas
            .filter(v => v.tipo === 'limpo')
            .reduce((soma, v) => soma + v.valor, 0);

        const comissaoSujo = calcularComissao(totalSujo);
        const comissaoLimpo = calcularComissao(totalLimpo);
        const comissao = comissaoSujo + comissaoLimpo;

        // Procurar o canal associado ao vendedor
        const canalId = VENDEDORES_CANAIS[pagamento.vendedorId];

        if (!canalId) {
            await interaction.reply({
                content: 'ℹ️ Este vendedor não tem um canal de pagamentos configurado.',
                ephemeral: true
            });
            return;
        }

        const canal = await interaction.guild.channels.fetch(canalId);

        if (!canal || canal.type !== ChannelType.GuildText) {
            await interaction.reply({
                content: 'ℹ️ Não foi possível encontrar o canal de pagamentos deste vendedor.',
                ephemeral: true
            });
            return;
        }

        // Criar resumo do pagamento
        const resumo = new EmbedBuilder()
            .setTitle('💰 Pagamento Processado')
            .setDescription(`Pagamento de <@${pagamento.vendedorId}>`)
            .addFields(
                {
                    name: '💶 Vendas a Sujo',
                    value:
                        `Quantidade: **${vendasPagas.filter(v => v.tipo === 'sujo').length}**\n` +
                        `Total vendido: **${formatarEuro(totalSujo)}**\n` +
                        `Comissão (15%): **${formatarEuro(comissaoSujo)}**`,
                    inline: false
                },
                {
                    name: '💵 Vendas a Limpo',
                    value:
                        `Quantidade: **${vendasPagas.filter(v => v.tipo === 'limpo').length}**\n` +
                        `Total vendido: **${formatarEuro(totalLimpo)}**\n` +
                        `Comissão (15%): **${formatarEuro(comissaoLimpo)}**`,
                    inline: false
                },
                {
                    name: '📈 Resumo',
                    value:
                        `Total de vendas: **${vendasPagas.length}**\n` +
                        `Total vendido: **${formatarEuro(totalSujo + totalLimpo)}**\n` +
                        `**Total pago: ${formatarEuro(comissao)}**`,
                    inline: false
                },
                {
                    name: 'Responsável pelo pagamento',
                    value: `<@${interaction.user.id}>`,
                    inline: true
                }
            )
            .setTimestamp();

        // Publicar o resumo no canal do vendedor
        await canal.send({ embeds: [resumo] });

        const restantes = vendas.filter(venda =>
            !(
                venda.funcionarioId === pagamento.vendedorId &&
                idsParaPagar.has(venda.id)
            )
        );

        guardarVendas(restantes);
        pagamentosPendentes.delete(token);

        await interaction.update({
            content:
                `✅ **Pagamento processado com sucesso!**\n` +
                `Vendas processadas: **${vendasPagas.length}**\n` +
                `Comissão paga: **${formatarEuro(comissao)}**\n` +
                `Resumo publicado no canal do vendedor.`,
            embeds: [],
            components: []
        });

    }
};

export default command;
