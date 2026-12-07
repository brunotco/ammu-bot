const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('info')
        .setDescription('Show bot information'),

    async execute(interaction, client) {
        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('Bot Information')
            .addFields(
                {
                    name: 'Bot Name',
                    value: client.user.username,
                    inline: true
                },
                {
                    name: 'Servers',
                    value: `${client.guilds.cache.size}`,
                    inline: true
                },
                {
                    name: 'Ping',
                    value: `${client.ws.ping}ms`,
                    inline: true
                }
            )
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};