import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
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

function saveRifas(rifas: Rifa[]): void {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(rifas, null, 2), 'utf-8');
}

const command = {
    data: new SlashCommandBuilder()
        .setName('rifa')
        .setDescription('Registar um bilhete de rifa')
        .addStringOption(option =>
            option.setName('numero')
                .setDescription('Número do bilhete')
                .setRequired(true)
                .setMaxLength(20))
        .addStringOption(option =>
            option.setName('nome')
                .setDescription('Nome do participante')
                .setRequired(true)
                .setMaxLength(100))
        .addStringOption(option =>
            option.setName('contacto')
                .setDescription('Contacto do participante')
                .setRequired(true)
                .setMaxLength(100)),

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
        
        const numero = interaction.options.getString('numero', true).trim();
        const nome = interaction.options.getString('nome', true).trim();
        const contacto = interaction.options.getString('contacto', true).trim();

        if (!numero || !nome || !contacto) {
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
                numero,
                nome,
                contacto,
                data: new Date().toISOString()
            });

            saveRifas(rifas);

            await interaction.reply({
                content:
                    `✅ **Rifa registada com sucesso!**\n\n` +
                    `**Bilhete:** ${numero}\n` +
                    `**Nome:** ${nome}\n` +
                    `**Contacto:** ${contacto}`,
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

export default command;
