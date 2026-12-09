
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

import {
    carregarVendas,
    guardarVendas,
    getWeekId,
    formatWeek
} from '../utils/vendas-store.js';

import type { Venda } from '../utils/vendas-store.js';

const vendasPendentes = new Map<
    string,
    {
        vendedorId: string;
        vendaIds: string[];
    }
>();

function formatarEuro(valor: number): string {
    return valor.toLocaleString('de-DE', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }) + ' €';
}

function calcularComissao(valor: number): number {
    return Math.round(valor * 0.15 * 100) / 100;
}

function calcularTotalComissao(vendas: Venda[]): number {
    const sujo = vendas
        .filter(v => v.tipo === 'sujo')
        .reduce((soma, v) => soma + v.valor, 0);

    const limpo = vendas
        .filter(v => v.tipo === 'limpo')
        .reduce((soma, v) => soma + v.valor, 0);

    return calcularComissao(sujo) + calcularComissao(limpo);
}

function agruparPorSemana(vendas: Venda[]): Map<string, Venda[]> {
    const semanas = new Map<string, Venda[]>();

    for (const venda of vendas) {
        const lista = semanas.get(venda.semanaId) ?? [];
        lista.push(venda);
        semanas.set(venda.semanaId, lista);
    }

    return new Map(
        [...semanas.entries()].sort((a, b) =>
            b[0].localeCompare(a[0])
        )
    );
}

function criarResumoPagamento(vendas: Venda[]): EmbedBuilder {
    const totalSujo = vendas
        .filter(v => v.tipo === 'sujo')
        .reduce((soma, v) => soma + v.valor, 0);

    const totalLimpo = vendas
        .filter(v => v.tipo === 'limpo')
        .reduce((soma, v) => soma + v.valor, 0);

    const comissaoTotal = calcularTotalComissao(vendas);

    const embed = new EmbedBuilder()
        .setTitle('💰 Resumo das vendas')
        .addFields(
            {
                name: '💷 Sujo',
                value: `**${formatarEuro(totalSujo)}**`,
                inline: true
            },
            {
                name: '💵 Limpo',
                value: `**${formatarEuro(totalLimpo)}**`,
                inline: true
            },
            {
                name: '💼 Comissão',
                value: `**${formatarEuro(comissaoTotal)}**`,
                inline: false
            }
        );

    return embed.setTimestamp();
}

function criarResumoPagamentoPorSemana(vendas: Venda[]): EmbedBuilder {
    const semanas = agruparPorSemana(vendas);

    const embed = new EmbedBuilder()
        .setTitle('💰 Resumo das vendas');

    for (const [semanaId, vendasSemana] of semanas) {
        const totalSujo = vendasSemana
            .filter(v => v.tipo === 'sujo')
            .reduce((soma, v) => soma + v.valor, 0);

        const totalLimpo = vendasSemana
            .filter(v => v.tipo === 'limpo')
            .reduce((soma, v) => soma + v.valor, 0);

        const comissao = calcularTotalComissao(vendasSemana);

        embed.addFields(
            {
                name: `📅 ${formatWeek(semanaId)}`,
                value: '\u200B',
                inline: false
            },
            {
                name: '💷 Sujo',
                value: `**${formatarEuro(totalSujo)}**`,
                inline: true
            },
            {
                name: '💵 Limpo',
                value: `**${formatarEuro(totalLimpo)}**`,
                inline: true
            },
            {
                name: '💼 Comissão',
                value: `**${formatarEuro(comissao)}**`,
                inline: true
            }
        );
    }

    embed.addFields({
        name: '💼 Comissão total',
        value: `**${formatarEuro(calcularTotalComissao(vendas))}**`,
        inline: false
    });

    return embed.setTimestamp();
}

let membrosCarregados = false;

const command = {
    data: new SlashCommandBuilder()
        .setName('vendas')
        .setDescription('Consultar e processar vendas')

        .addSubcommand(sub =>
            sub
                .setName('historico')
                .setDescription('Consultar o histórico e todos os pagamentos pendentes')
        )

        .addSubcommand(sub =>
            sub
                .setName('atual')
                .setDescription('Consultar vendas pendentes da semana atual')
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
                .setName('pendentes')
                .setDescription('Pagar todas as semanas anteriores de um vendedor')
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
            if (!interaction.guild) {
                await interaction.respond([]);
                return;
            }

            const foco = interaction.options.getFocused(true);

            if (foco.name !== 'utilizador') {
                await interaction.respond([]);
                return;
            }

            // Carregar os membros apenas uma vez
            if (!membrosCarregados) {
                await interaction.guild.members.fetch();
                membrosCarregados = true;
            }

            const pesquisa = String(foco.value).toLowerCase();

            // Consultar os membros já carregados em memória
            const escolhas = interaction.guild.members.cache
                .filter(member =>
                    !member.user.bot &&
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
            console.error('Erro no autocomplete de pagamentos:', error);

            if (!interaction.responded) {
                await interaction.respond([]).catch(() => {});
            }
        }
    },

    async execute(interaction: ChatInputCommandInteraction) {
        const subcommand = interaction.options.getSubcommand();

        if (!interaction.guild) {
            await interaction.reply({
                content: '❌ Este comando só pode ser utilizado num servidor.',
                ephemeral: true
            });
            return;
        }

        // Histórico geral
        if (subcommand === 'historico') {
            if (!hasAllowedRole(interaction, VENDA_ROLE_IDS)) {
                await interaction.reply({
                    content: '❌ Não tens autorização para consultar pagamentos.',
                    ephemeral: true
                });
                return;
            }

            const vendas = carregarVendas();
            const semanas = agruparPorSemana(vendas);
            const pendentes = vendas.filter(v =>
                v.estadoPagamento === 'pendente'
            );

            if (vendas.length === 0) {
                await interaction.reply({
                    content: 'ℹ️ Ainda não existem vendas registadas.',
                    ephemeral: true
                });
                return;
            }

            const embeds: EmbedBuilder[] = [];

            const historico = new EmbedBuilder()
                .setTitle('📚 Histórico de pagamentos')
                .setDescription(
                    'Estado dos pagamentos por semana.\n' +
                    'Uma semana só fica paga quando todas as suas vendas estiverem pagas.'
                );

            let contador = 0;

            for (const [semanaId, vendasSemana] of semanas) {
                const pendentesSemana = vendasSemana.filter(v =>
                    v.estadoPagamento === 'pendente'
                );

                const totalPendente = calcularTotalComissao(pendentesSemana);

                historico.addFields({
                    name: `📅 ${formatWeek(semanaId)}`,
                    value: pendentesSemana.length > 0
                        ? `🟡 **Pendente**\n` +
                          `Vendas por pagar: **${pendentesSemana.length}**\n` +
                          `Valor pendente: **${formatarEuro(totalPendente)}**`
                        : `🟢 **Pago**`,
                    inline: false
                });

                contador++;

                // O Discord permite no máximo 25 campos por embed.
                if (contador === 25) {
                    embeds.push(historico);
                    contador = 0;
                    break;
                }
            }

            if (contador > 0) {
                embeds.push(historico);
            }

            // Resumo global, separado por vendedor.
            const porVendedor = new Map<string, Venda[]>();

            for (const venda of pendentes) {
                const lista = porVendedor.get(venda.funcionarioId) ?? [];
                lista.push(venda);
                porVendedor.set(venda.funcionarioId, lista);
            }

            const resumo = new EmbedBuilder()
                .setTitle('💰 Resumo geral dos valores pendentes')
                .setDescription(
                    `Vendas pendentes: **${pendentes.length}**\n` +
                    `Vendedores com valores pendentes: **${porVendedor.size}**\n` +
                    `**Total por pagar: ${formatarEuro(calcularTotalComissao(pendentes))}**`
                );

            for (const [vendedorId, vendasVendedor] of porVendedor) {
                resumo.addFields({
                    name: `👤 <@${vendedorId}>`,
                    value:
                        `Semanas pendentes: **${agruparPorSemana(vendasVendedor).size}**\n` +
                        `Total a pagar: **${formatarEuro(calcularTotalComissao(vendasVendedor))}**`,
                    inline: true
                });

                if (resumo.data.fields && resumo.data.fields.length >= 24) {
                    break;
                }
            }

            embeds.push(resumo.setTimestamp());

            // Enviar os embeds em grupos de, no máximo, 10.
            await interaction.reply({
                embeds: embeds.slice(0, 10),
                ephemeral: true
            });

            return;
        }

        if (subcommand === 'atual' &&
            !hasAllowedRole(interaction, VENDA_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para consultar pagamentos.',
                ephemeral: true
            });
            return;
        }

        if (subcommand === 'pendentes' &&
            !hasAllowedRole(interaction, VENDAS_PROCESSAR_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para processar pagamentos.',
                ephemeral: true
            });
            return;
        }

        const vendedorId = interaction.options.getString('utilizador', true);

        const membro = await interaction.guild.members.fetch(vendedorId);

        if (!VENDA_ROLE_IDS.some(roleId =>
            membro.roles.cache.has(roleId)
        )) {
            await interaction.reply({
                content: '❌ Este utilizador não é um vendedor autorizado.',
                ephemeral: true
            });
            return;
        }

        const semanaAtual = getWeekId();
        const vendas = carregarVendas();

        // Consulta apenas a semana atual.
        if (subcommand === 'atual') {
            const vendasVendedor = vendas.filter(venda =>
                venda.funcionarioId === vendedorId &&
                venda.semanaId === semanaAtual &&
                venda.estadoPagamento === 'pendente'
            );

            if (vendasVendedor.length === 0) {
                await interaction.reply({
                    content:
                        `ℹ️ **${membro.displayName}** não tem vendas pendentes nesta semana.`,
                    ephemeral: true
                });
                return;
            }

            const embed = criarResumoPagamento(vendasVendedor)
                .setTitle(`💰 Vendas — ${membro.displayName}`)
                .setDescription(`📅 ${formatWeek(semanaAtual)}`);

            await interaction.reply({
                embeds: [embed],
                ephemeral: true
            });

            return;
        }

        // Pagar todas as semanas anteriores à semana atual.
        const vendasVendedor = vendas.filter(venda =>
            venda.funcionarioId === vendedorId &&
            venda.semanaId < semanaAtual &&
            venda.estadoPagamento === 'pendente'
        );

        if (vendasVendedor.length === 0) {
            await interaction.reply({
                content:
                    `ℹ️ **${membro.displayName}** não tem pagamentos pendentes de semanas anteriores.\n` +
                    `A semana atual (${formatWeek(semanaAtual)}) não pode ser processada.`,
                ephemeral: true
            });
            return;
        }

        const token = `${Date.now()}-${vendedorId}`;

        vendasPendentes.set(token, {
            vendedorId,
            vendaIds: vendasVendedor.map(v => v.id)
        });

        const embed = criarResumoPagamentoPorSemana(vendasVendedor)
            .setTitle(`💰 Pagamento — ${membro.displayName}`)
            .setDescription(
                `Resumo de todas as semanas anteriores com valores pendentes.\n` +
                `Vendedor: <@${vendedorId}>\n` +
                `A semana atual não está incluída.`
            );

        const botoes = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId(`vendas_confirmar:${token}`)
                .setLabel('Confirmar pagamento')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`vendas_cancelar:${token}`)
                .setLabel('Cancelar')
                .setStyle(ButtonStyle.Secondary)
        );

        await interaction.reply({
            content: `Confirma o pagamento de **${membro.displayName}**?`,
            embeds: [embed],
            components: [botoes],
            ephemeral: true
        });
    },

    async button(interaction: ButtonInteraction) {
        const [acao, token] = interaction.customId.split(':');
        const pagamento = vendasPendentes.get(token);

        if (!pagamento) {
            await interaction.update({
                content:
                    'ℹ️ Esta confirmação expirou ou já foi utilizada. Executa novamente o comando.',
                embeds: [],
                components: []
            });
            return;
        }

        if (acao === 'vendas_cancelar') {
            vendasPendentes.delete(token);

            await interaction.update({
                content: '❌ Pagamento cancelado. Nenhuma venda foi alterada.',
                embeds: [],
                components: []
            });
            return;
        }

        if (acao !== 'vendas_confirmar') return;

        if (!interaction.guild) {
            await interaction.update({
                content: '❌ Não foi possível identificar o servidor.',
                embeds: [],
                components: []
            });
            return;
        }

        const membroResponsavel = await interaction.guild.members.fetch(
            interaction.user.id
        );

        if (!VENDAS_PROCESSAR_ROLE_IDS.some(roleId =>
            membroResponsavel.roles.cache.has(roleId)
        )) {
            await interaction.reply({
                content: '❌ Não tens autorização para confirmar pagamentos.',
                ephemeral: true
            });
            return;
        }

        const semanaAtual = getWeekId();
        const vendas = carregarVendas();
        const idsParaPagar = new Set(pagamento.vendaIds);

        // Voltar a validar as vendas e excluir a semana atual e futuras.
        const vendasPagas = vendas.filter(venda =>
            venda.funcionarioId === pagamento.vendedorId &&
            venda.semanaId < semanaAtual &&
            venda.estadoPagamento === 'pendente' &&
            idsParaPagar.has(venda.id)
        );

        if (vendasPagas.length === 0) {
            vendasPendentes.delete(token);

            await interaction.update({
                content: 'ℹ️ Estas vendas já não estão pendentes ou já não podem ser processadas.',
                embeds: [],
                components: []
            });
            return;
        }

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

        const resumo = criarResumoPagamentoPorSemana(vendasPagas)
            .setTitle('💰 Pagamento Processado')
            .setDescription(
                `Pagamento de <@${pagamento.vendedorId}>\n` +
                `Semanas anteriores à atual.`
            )
            .addFields({
                name: 'Responsável pelo pagamento',
                value: `<@${interaction.user.id}>`,
                inline: false
            });

        // Publicar o resumo no canal do vendedor.
        await canal.send({ embeds: [resumo] });

        const dataPagamento = new Date().toISOString();

        // Marcar todas as vendas selecionadas como pagas, sem apagar registos.
        const vendasAtualizadas = vendas.map(venda => {
            if (
                venda.funcionarioId === pagamento.vendedorId &&
                venda.semanaId < semanaAtual &&
                idsParaPagar.has(venda.id) &&
                venda.estadoPagamento === 'pendente'
            ) {
                return {
                    ...venda,
                    estadoPagamento: 'pago' as const,
                    dataPagamento
                };
            }

            return venda;
        });

        guardarVendas(vendasAtualizadas);
        vendasPendentes.delete(token);

        await interaction.update({
            content:
                `✅ **Pagamento processado com sucesso!**\n` +
                `Vendedor: <@${pagamento.vendedorId}>\n` +
                `Semanas processadas: **${agruparPorSemana(vendasPagas).size}**\n` +
                `Vendas processadas: **${vendasPagas.length}**\n` +
                `**Total pago: ${formatarEuro(calcularTotalComissao(vendasPagas))}**\n` +
                'As vendas continuam guardadas no histórico.',
            embeds: [],
            components: []
        });
    }
};

export default command;
