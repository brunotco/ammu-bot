import { Collection } from 'discord.js';
import type { BotCommand } from './index.js';

declare module 'discord.js' {
    interface Client {
        commands: Collection<string, BotCommand>;
    }
}