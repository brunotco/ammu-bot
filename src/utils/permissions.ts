
import type { ChatInputCommandInteraction } from 'discord.js';

export const BOT_CHANNEL_ID = '1579541671895638156';

export const VENDAS_CHANNEL_ID = '1503062061322735777';

export const VENDA_EXCLUDED_ROLE_IDS = [
    // Cargos que não podem ser selecionados como clientes
    '1507071026566008893',
    '1559540835698081893',
    '1503059305354494054',
    '1547998765649240114',
    '1542149887033081897',
    '1503051973191143504',
    '1542138113206395000',
    '1503051656378585088',
    '1503051874872463533',
    '1503051539827130378',
    '1503052180976832752',
    '1579540903364919522'
];

export const RIFA_ROLE_IDS = [
    '1503051973191143504', // Funcionário
    '1503051656378585088', // Supervisor
    '1503051874872463533', // Gerente
    '1503051539827130378'  // Patrão
];

export const RESET_RIFAS_ROLE_IDS = [
    '1503051539827130378', // Patrão
    '1503051874872463533'  // Gerente
];

export function hasAllowedRole(
    interaction: ChatInputCommandInteraction,
    allowedRoles: string[]
): boolean {
    if (!interaction.inGuild()) return false;

    const member = interaction.member;

    if (!member || !('roles' in member)) return false;

    return allowedRoles.some(roleId =>
        Array.isArray(member.roles)
            ? member.roles.includes(roleId)
            : member.roles.cache.has(roleId)
    );
}
