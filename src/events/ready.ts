import {
    Client,
    ActivityType
} from 'discord.js';

export default {
    execute(client: Client): void {
        console.log('---------------------------');
        console.log(`Logged in as ${client.user?.tag}`);
        console.log(`Servers: ${client.guilds.cache.size}`);
        console.log('---------------------------');

        client.user?.setActivity('your server', {
            type: ActivityType.Watching
        });
    }
};