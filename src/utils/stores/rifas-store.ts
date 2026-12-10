
import {
    Client,
    EmbedBuilder,
    TextChannel
} from 'discord.js';
import fs from 'node:fs';
import path from 'node:path';

export interface Rifa {
    nome: string;
    contacto: string;
    numero: string;
    data: string;
}

interface RifasData {
    nomeLista: string;
    messageIds: string[];
    rifas: Rifa[];
}

const dataFile = path.join(process.cwd(), 'data', 'rifas.json');

const CANAL_RIFAS_ID = '1579524736776540330';

export function loadRifas(): RifasData {
    if (!fs.existsSync(dataFile)) {
        return {
            nomeLista: 'Rifas',
            rifas: [],
            messageIds: []
        };
    }

    const dados = JSON.parse(
        fs.readFileSync(dataFile, 'utf-8')
    );

    if (Array.isArray(dados)) {
        return {
            nomeLista: 'Rifas',
            rifas: dados as Rifa[],
            messageIds: []
        };
    }

    return {
        nomeLista: dados.nomeLista || 'Rifas',
        rifas: Array.isArray(dados.rifas) ? dados.rifas : [],
        messageIds: Array.isArray(dados.messageIds)
            ? dados.messageIds
            : []
    };
}

export function saveRifas(dados: RifasData): void {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });

    fs.writeFileSync(
        dataFile,
        JSON.stringify(dados, null, 2),
        'utf-8'
    );
}

export function criarEmbedsRifas(dados: RifasData): EmbedBuilder[] {
    const linhas = [...dados.rifas]
        .sort((a, b) => Number(a.numero) - Number(b.numero))
        .map(rifa =>
            `🎟️ **${rifa.numero}** — ${rifa.nome} | ${rifa.contacto}`
        );

    if (linhas.length === 0) {
        return [
            new EmbedBuilder()
                .setTitle(`📋 ${dados.nomeLista}`)
                .setDescription('Ainda não existem rifas registadas.')
                .setFooter({ text: 'Total: 0 bilhetes' })
        ];
    }

    const embeds: EmbedBuilder[] = [];

    for (let i = 0; i < linhas.length; i += 15) {
        embeds.push(
            new EmbedBuilder()
                .setTitle(`📋 ${dados.nomeLista}`)
                .setDescription(linhas.slice(i, i + 15).join('\n'))
                .setFooter({
                    text:
                        `Total: ${dados.rifas.length} bilhetes | ` +
                        `Página ${Math.floor(i / 15) + 1}`
                })
        );
    }

    return embeds;
}

export async function atualizarListaPublica(client: Client): Promise<void> {
    const channel = await client.channels.fetch(CANAL_RIFAS_ID);

    if (!channel || !channel.isTextBased() || !('messages' in channel)) {
        throw new Error('O canal configurado para as rifas não é válido.');
    }

    const textChannel = channel as TextChannel;
    const dados = loadRifas();
    const embeds = criarEmbedsRifas(dados);
    const mensagensGuardadas = dados.messageIds;
    const novosIds: string[] = [];

    for (let i = 0; i < embeds.length; i++) {
        const messageId = mensagensGuardadas[i];

        let mensagem = null;

        if (messageId) {
            mensagem = await textChannel.messages
                .fetch(messageId)
                .catch(() => null);
        }

        if (mensagem) {
            try {
                mensagem = await mensagem.edit({
                    embeds: [embeds[i]]
                });
            } catch (error: any) {
                // Se a mensagem foi apagada, cria uma nova.
                if (error.code === 10008) {
                    mensagem = await textChannel.send({
                        embeds: [embeds[i]]
                    });
                } else {
                    throw error;
                }
            }
        } else {
            mensagem = await textChannel.send({
                embeds: [embeds[i]]
            });
        }

        novosIds.push(mensagem.id);
    }

    // Apaga mensagens antigas que já não sejam necessárias.
    for (
        let i = embeds.length;
        i < mensagensGuardadas.length;
        i++
    ) {
        const mensagemAntiga = await textChannel.messages
            .fetch(mensagensGuardadas[i])
            .catch(() => null);

        if (mensagemAntiga) {
            await mensagemAntiga.delete().catch(() => null);
        }
    }

    dados.messageIds = novosIds;
    saveRifas(dados);
}
