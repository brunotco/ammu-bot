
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

const pagamentosPendentes = new Map<
    string,
    {
        vendedorId: string;
        vendaIds: string[];
        semanaId: string;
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
                .addStringOption(option =>
                    option
                        .setName('semana')
                        .setDescription('Escolhe a semana a consultar (por defeito, a atual)')
                        .setRequired(false)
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
                .addStringOption(option =>
                    option
                        .setName('semana')
                        .setDescription('Escolhe a semana a pagar (por defeito, a atual)')
                        .setRequired(false)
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
            const pesquisa = String(foco.value).toLowerCase();

            // Autocomplete das semanas
            if (foco.name === 'semana') {
                const vendas = carregarVendas();

                const semanas = new Set(
                    vendas.map(venda => venda.semanaId)
                );

                // Incluir sempre a semana atual
                semanas.add(getWeekId());

                const escolhas = Array.from(semanas)
                    .sort((a, b) => b.localeCompare(a))
                    .filter(semana =>
                        semana.includes(pesquisa) ||
                        formatWeek(semana).toLowerCase().includes(pesquisa)
                    )
                    .map(semana => ({
                        name: formatWeek(semana),
                        value: semana
                    }))
                    .slice(0, 25);

                await interaction.respond(escolhas);
                return;
            }

            // Autocomplete dos vendedores
            if (foco.name === 'utilizador') {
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
            }

        } catch (error) {
            console.error('Erro no autocomplete de pagamentos:', error);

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

        // Se não for escolhida uma semana, utiliza a semana atual
        const semanaId =
            interaction.options.getString('semana') ?? getWeekId();

        const semanaAtual = getWeekId();

        // Apenas bloquear o processamento de pagamentos da semana atual ou futura
        if (subcommand === 'pagar' && semanaId >= semanaAtual) {
            await interaction.reply({
                content:
                    '❌ Não podes processar pagamentos desta semana.\n' +
                    'Só podes pagar uma semana depois de terminar o domingo, ' +
                    'a partir de segunda-feira às 00:00 (hora de Lisboa).',
                ephemeral: true
            });
            return;
        }

        const membro = await interaction.guild!.members.fetch(vendedorId);

        if (!VENDA_ROLE_IDS.some(roleId =>
            membro.roles.cache.has(roleId)
        )) {
            await interaction.reply({
                content: '❌ Este utilizador não é um vendedor autorizado.',
                ephemeral: true
            });
            return;
        }

        // Consultar apenas vendas pendentes do vendedor e da semana escolhida
        const vendas = carregarVendas();

        const vendasVendedor = vendas.filter(venda =>
            venda.funcionarioId === vendedorId &&
            venda.semanaId === semanaId &&
            venda.estadoPagamento === 'pendente'
        );

        if (vendasVendedor.length === 0) {
            await interaction.reply({
                content:
                    `ℹ️ **${membro.displayName}** não tem vendas pendentes na semana ` +
                    `**${formatWeek(semanaId)}**.`,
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
            .setDescription(
                `Vendas pendentes de <@${vendedorId}>\n` +
                `📅 Semana: **${formatWeek(semanaId)}**`
            )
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
            semanaId,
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
            content:
                `ℹ️ **Confirma o pagamento a ${membro.displayName}?**\n` +
                `📅 Semana: **${formatWeek(semanaId)}**\n` +
                'As vendas serão marcadas como pagas, mas permanecerão no histórico.',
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
                content:
                    'ℹ️ Esta confirmação expirou ou já foi utilizada. Executa novamente o comando.',
                embeds: [],
                components: []
            });
            return;
        }

        if (acao === 'pagamentos_cancelar') {
            pagamentosPendentes.delete(token);

            await interaction.update({
                content: '❌ Pagamento cancelado. Nenhuma venda foi alterada.',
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

        // Confirmar que as vendas continuam pendentes
        const vendasPagas = vendas.filter(venda =>
            venda.funcionarioId === pagamento.vendedorId &&
            venda.semanaId === pagamento.semanaId &&
            venda.estadoPagamento === 'pendente' &&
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
            .setDescription(
                `Pagamento de <@${pagamento.vendedorId}>\n` +
                `📅 Semana: **${formatWeek(pagamento.semanaId)}**`
            )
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

        // Marcar as vendas como pagas, sem apagar os registos
        const dataPagamento = new Date().toISOString();

        const vendasAtualizadas = vendas.map(venda => {
            if (
                venda.funcionarioId === pagamento.vendedorId &&
                venda.semanaId === pagamento.semanaId &&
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
        pagamentosPendentes.delete(token);

        await interaction.update({
            content:
                `✅ **Pagamento processado com sucesso!**\n` +
                `Semana: **${formatWeek(pagamento.semanaId)}**\n` +
                `Vendas processadas: **${vendasPagas.length}**\n` +
                `Comissão paga: **${formatarEuro(comissao)}**\n` +
                'As vendas continuam guardadas no histórico.',
            embeds: [],
            components: []
        });
    }
};

export default command;
