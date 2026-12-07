
import type { ChatInputCommandInteraction } from 'discord.js';

export const BOT_CHANNEL_ID = '1579541671895638156';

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
