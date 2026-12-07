const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Show available bot commands'),

    async execute(interaction, client) {
        const commands = client.commands.map(command =>
            `**/${command.data.name}** — ${command.data.description}`
        );

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('Bot Commands')
            .setDescription(commands.join('\n'))
            .setFooter({ text: 'Discord Bot' });

        await interaction.reply({ embeds: [embed] });
    }
};