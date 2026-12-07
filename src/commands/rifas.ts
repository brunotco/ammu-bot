import { SlashCommandBuilder, EmbedBuilder, ChatInputCommandInteraction } from 'discord.js';
import { RIFA_ROLE_IDS, BOT_CHANNEL_ID, hasAllowedRole } from '../utils/permissions.js';
import fs from 'node:fs';
import path from 'node:path';

interface Rifa {
    nome: string;
    contacto: string;
    numero: string;
    data: string;
}

const dataFile = path.join(process.cwd(), 'data', 'rifas.json');

function loadRifas(): Rifa[] {
    if (!fs.existsSync(dataFile)) return [];
    return JSON.parse(fs.readFileSync(dataFile, 'utf-8')) as Rifa[];
}

const command = {
    data: new SlashCommandBuilder()
        .setName('rifas')
        .setDescription('Ver todas as rifas registadas'),

    async execute(interaction: ChatInputCommandInteraction) {
        if (interaction.channelId !== BOT_CHANNEL_ID) {
            await interaction.reply({
                content: '❌ Os comandos do bot só podem ser utilizados no canal <#1579541671895638156>.',
                ephemeral: true
            });
            return;
        }
        if (!hasAllowedRole(interaction, RIFA_ROLE_IDS)) {
            await interaction.reply({
                content: '❌ Não tens autorização para utilizar este comando.',
                ephemeral: true
            });
            return;
        }
        
        try {
            const rifas = loadRifas();

            if (rifas.length === 0) {
                await interaction.reply({
                    content: 'Ainda não existem rifas registadas.',
                    ephemeral: true
                });
                return;
            }

            const linhas = rifas.map(rifa =>
                `🎟️ **${rifa.numero}** — ${rifa.nome} | ${rifa.contacto}`
            );

            const embeds: EmbedBuilder[] = [];

            for (let i = 0; i < linhas.length; i += 15) {
                embeds.push(
                    new EmbedBuilder()
                        .setTitle('📋 Rifas Registadas')
                        .setDescription(linhas.slice(i, i + 15).join('\n'))
                        .setFooter({
                            text: `Total: ${rifas.length} bilhetes | Página ${Math.floor(i / 15) + 1}`
                        })
                );
            }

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
