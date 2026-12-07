import {
    SlashCommandBuilder,
    EmbedBuilder,
    ChatInputCommandInteraction
} from 'discord.js';

import type { BotCommand } from '../types/index.js';

import fs from 'node:fs';
import path from 'node:path';

interface Rifa {
    nome: string;
    contacto: string;
    numero: string;
    data: string;
}

const dataDirectory = path.join(process.cwd(), 'data');
const dataFile = path.join(dataDirectory, 'rifas.json');

function loadRifas(): Rifa[] {
    if (!fs.existsSync(dataFile)) {
        return [];
    }

    return JSON.parse(
        fs.readFileSync(dataFile, 'utf-8')
    ) as Rifa[];
}

function saveRifas(rifas: Rifa[]): void {
    fs.mkdirSync(dataDirectory, { recursive: true });

    fs.writeFileSync(
        dataFile,
        JSON.stringify(rifas, null, 2),
        'utf-8'
    );
}

// /rifa - Register a ticket
export const rifaCommand = {
    data: new SlashCommandBuilder()
        .setName('rifa')
        .setDescription('Registar um bilhete de rifa')
        .addStringOption(option =>
            option.setName('numero')
                .setDescription('Número do bilhete')
                .setRequired(true)
                .setMaxLength(20)
        )
        .addStringOption(option =>
            option.setName('nome')
                .setDescription('Nome do participante')
                .setRequired(true)
                .setMaxLength(100)
        )
        .addStringOption(option =>
            option.setName('contacto')
                .setDescription('Contacto do participante')
                .setRequired(true)
                .setMaxLength(100)
        ),


    async execute(interaction: ChatInputCommandInteraction) {
        const nome = interaction.options.getString('nome', true).trim();
        const contacto = interaction.options.getString('contacto', true).trim();
        const numero = interaction.options.getString('numero', true).trim();

        if (!nome || !contacto || !numero) {
            await interaction.reply({
                content: 'Todos os campos são obrigatórios.',
                ephemeral: true
            });
            return;
        }

        try {
            const rifas = loadRifas();

            if (rifas.some(rifa => rifa.numero === numero)) {
                await interaction.reply({
                    content: `❌ O bilhete **${numero}** já está registado!`,
                    ephemeral: true
                });
                return;
            }

            rifas.push({
                nome,
                contacto,
                numero,
                data: new Date().toISOString()
            });

            saveRifas(rifas);

            await interaction.reply({
                content:
                    `✅ **Rifa registada com sucesso!**\n\n` +
                    `**Nome:** ${nome}\n` +
                    `**Contacto:** ${contacto}\n` +
                    `**Bilhete:** ${numero}`,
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

// /rifas - List registered tickets
const rifasCommand: BotCommand = {
    data: new SlashCommandBuilder()
        .setName('rifas')
        .setDescription('Ver todas as rifas registadas'),

    async execute(interaction) {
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

export default rifasCommand;
