
import type { ChatInputCommandInteraction } from 'discord.js';

export const BOT_CHANNEL_ID = '1579541671895638156';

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
