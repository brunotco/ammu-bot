
import fs from 'node:fs';
import path from 'node:path';

export type EstadoPagamento = 'pendente' | 'pago';

export interface Venda {
    id: string;
    funcionarioId: string;
    funcionarioNome: string;
    tipo: 'sujo' | 'limpo';
    valor: number;
    clienteId: string;
    clienteNome: string;
    data: string;

    // Semana em que a venda foi registada (segunda-feira)
    semanaId: string;

    // Estado do pagamento
    estadoPagamento: EstadoPagamento;

    // Data em que o pagamento foi confirmado
    dataPagamento?: string;
}

const dataDirectory = path.join(process.cwd(), 'data');
const vendasFile = path.join(dataDirectory, 'vendas.json');

/**
 * Devolve a data local de Lisboa no formato YYYY-MM-DD.
 */
function getLisbonDate(date: Date): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Lisbon',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(date);

    const year = parts.find(part => part.type === 'year')!.value;
    const month = parts.find(part => part.type === 'month')!.value;
    const day = parts.find(part => part.type === 'day')!.value;

    return `${year}-${month}-${day}`;
}

/**
 * Calcula o identificador da semana.
 * A semana começa à segunda-feira e termina ao domingo.
 */
export function getWeekId(date: Date = new Date()): string {
    const localDate = getLisbonDate(date);
    const [year, month, day] = localDate.split('-').map(Number);

    const monday = new Date(Date.UTC(year, month - 1, day));

    const weekday = monday.getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;

    monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);

    return monday.toISOString().slice(0, 10);
}

/**
 * Devolve o domingo correspondente a uma semana.
 */
export function getWeekEnd(weekId: string): string {
    const date = new Date(`${weekId}T00:00:00.000Z`);

    date.setUTCDate(date.getUTCDate() + 6);

    return date.toISOString().slice(0, 10);
}

/**
 * Formata uma semana para apresentação.
 */
export function formatWeek(weekId: string): string {
    const inicio = new Date(`${weekId}T00:00:00.000Z`);
    const fim = new Date(`${getWeekEnd(weekId)}T00:00:00.000Z`);

    const formatar = (date: Date) =>
        date.toLocaleDateString('pt-PT', {
            timeZone: 'UTC',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });

    return `${formatar(inicio)} a ${formatar(fim)}`;
}

/**
 * Garante que a pasta data existe.
 */
function garantirPasta(): void {
    fs.mkdirSync(dataDirectory, { recursive: true });
}

/**
 * Carrega todas as vendas.
 */
export function carregarVendas(): Venda[] {
    garantirPasta();

    if (!fs.existsSync(vendasFile)) {
        return [];
    }

    try {
        const conteudo = fs.readFileSync(vendasFile, 'utf-8');

        if (!conteudo.trim()) {
            return [];
        }

        return JSON.parse(conteudo) as Venda[];
    } catch (error) {
        console.error('Erro ao carregar vendas:', error);
        throw new Error('Não foi possível ler o ficheiro vendas.json.');
    }
}

/**
 * Guarda todas as vendas.
 */
export function guardarVendas(vendas: Venda[]): void {
    garantirPasta();

    fs.writeFileSync(
        vendasFile,
        JSON.stringify(vendas, null, 4),
        'utf-8'
    );
}
