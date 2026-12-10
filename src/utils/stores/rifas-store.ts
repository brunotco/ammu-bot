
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
    rifas: Rifa[];
}

const dataFile = path.join(process.cwd(), 'data', 'rifas.json');
const messageFile = path.join(process.cwd(), 'data', 'rifas-message.json');

const CANAL_RIFAS_ID = '1579524736776540330';

export function loadRifas(): RifasData {
    if (!fs.existsSync(dataFile)) {
        return {
            nomeLista: 'Rifas',
            rifas: []
        };
    }

    const dados = JSON.parse(
        fs.readFileSync(dataFile, 'utf-8')
    );

    // Compatibilidade com o formato antigo, que era apenas um array.
    if (Array.isArray(dados)) {
        return {
            nomeLista: 'Rifas',
            rifas: dados as Rifa[]
        };
    }

    return {
        nomeLista: dados.nomeLista || 'Rifas',
        rifas: Array.isArray(dados.rifas) ? dados.rifas : []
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

interface RifasMessageData {
    messageIds: string[];
}

function carregarMensagens(): RifasMessageData {
    if (!fs.existsSync(messageFile)) {
        return { messageIds: [] };
    }

    return JSON.parse(
        fs.readFileSync(messageFile, 'utf-8')
    ) as RifasMessageData;
}

function guardarMensagens(dados: RifasMessageData): void {
    fs.mkdirSync(path.dirname(messageFile), { recursive: true });

    fs.writeFileSync(
        messageFile,
        JSON.stringify(dados, null, 2),
        'utf-8'
    );
}

export async function atualizarListaPublica(client: Client): Promise<void> {
    const channel = await client.channels.fetch(CANAL_RIFAS_ID);

    if (!channel || !channel.isTextBased() || !('messages' in channel)) {
        throw new Error('O canal configurado para as rifas não é válido.');
    }

    const textChannel = channel as TextChannel;
    const dados = loadRifas();
    const embeds = criarEmbedsRifas(dados);
    const mensagensGuardadas = carregarMensagens();
    const novosIds: string[] = [];

    for (let i = 0; i < embeds.length; i++) {
        const messageId = mensagensGuardadas.messageIds[i];

        let mensagem = messageId
            ? await textChannel.messages.fetch(messageId).catch(() => null)
            : null;

        if (mensagem) {
            mensagem = await mensagem.edit({ embeds: [embeds[i]] });
        } else {
            mensagem = await textChannel.send({ embeds: [embeds[i]] });
        }

        novosIds.push(mensagem.id);
    }

    // Apaga mensagens antigas que já não sejam necessárias.
    for (
        let i = embeds.length;
        i < mensagensGuardadas.messageIds.length;
        i++
    ) {
        const mensagemAntiga = await textChannel.messages
            .fetch(mensagensGuardadas.messageIds[i])
            .catch(() => null);

        if (mensagemAntiga) {
            await mensagemAntiga.delete().catch(() => null);
        }
    }

    guardarMensagens({ messageIds: novosIds });
}
