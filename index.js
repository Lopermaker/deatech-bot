require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, SlashCommandBuilder, REST, Routes } = require('discord.js');
const axios = require('axios');
const Database = require('better-sqlite3');
const logger = require('pino')({ transport: { target: 'pino-pretty' } });
const words = require('./words');

const db = new Database('data.db');
db.exec('CREATE TABLE IF NOT EXISTS pending (userId TEXT PRIMARY KEY, code TEXT, robloxId INTEGER, username TEXT, timestamp INTEGER)');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
    logger.info(`Logged in as ${client.user.tag}`);
    logger.info(`Bot is in ${client.guilds.cache.size} guilds: ${client.guilds.cache.map(g => `${g.name} (${g.id})`).join(', ')}`);
    const commands = [
        new SlashCommandBuilder()
            .setName('verify')
            .setDescription('Link your Roblox account')
            .addStringOption(opt => opt.setName('username').setDescription('Your Roblox username').setRequired(true))
    ];
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    try {
        await rest.put(Routes.applicationGuildCommands(client.user.id, process.env.GUILD_ID), { body: commands });
        logger.info('Guild-specific slash commands registered.');
    } catch (e) { logger.error(e, 'Failed to register commands'); }
});

client.on('interactionCreate', async (interaction) => {
    if (interaction.isChatInputCommand()) {
        if (interaction.commandName === 'verify') {
            const username = interaction.options.getString('username');
            try {
                const res = await axios.post(`https://users.roblox.com/v1/usernames/users`, {
                    usernames: [username],
                    excludeBannedUsers: true
                });
                
                if (!res.data.data || !res.data.data.length) return interaction.reply({ content: 'Roblox user not found. Make sure you typed the exact username.', ephemeral: true });
                
                const roblox = res.data.data[0];
                const code = Array.from({ length: 5 }, () => words[Math.floor(Math.random() * words.length)]).join(' ');
                
                db.prepare('INSERT OR REPLACE INTO pending (userId, code, robloxId, username, timestamp) VALUES (?, ?, ?, ?, ?)')
                  .run(interaction.user.id, code, roblox.id, roblox.name, Date.now());

                const embed = new EmbedBuilder()
                    .setTitle('Deatech Verification')
                    .setDescription(`Linking account : **${roblox.name}**\n**Code** : \`${code}\``)
                    .setColor(0x5865F2)
                    .addFields({ 
                        name: 'Verification Steps', 
                        value: '1. Go to your Roblox profile.\n2. Paste the code above into your **About** section.\n3. Save your profile.\n4. Click the **Verify** button below.' 
                    })
                    .setTimestamp();

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('verify_btn').setLabel('Verify').setStyle(ButtonStyle.Success)
                );

                await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
            } catch (e) { 
                logger.error(e, 'Error in verify command');
                interaction.reply({ content: 'Error connecting to Roblox services. Try again later.', ephemeral: true }); 
            }
        }
    } else if (interaction.isButton()) {
        if (interaction.customId === 'verify_btn') {
            const data = db.prepare('SELECT * FROM pending WHERE userId = ?').get(interaction.user.id);
            if (!data) return interaction.reply({ content: 'No pending verification found. Please use /verify first.', ephemeral: true });

            try {
                const res = await axios.get(`https://users.roblox.com/v1/users/${data.robloxId}`);
                const description = res.data.description || '';
                
                if (description.includes(data.code)) {
                    const member = interaction.member;
                    const role = interaction.guild.roles.cache.get(process.env.VERIFIED_ROLE_ID);
                    
                    if (role) await member.roles.add(role).catch(e => logger.warn(`Failed to add role: ${e.message}`));
                    
                    // Format: DiscordName [@RobloxName]
                    const baseName = member.user.globalName || member.user.username;
                    let newNick = `${baseName} [@${data.username}]`;
                    
                    if (newNick.length > 32) {
                        newNick = `[@${data.username}]`.slice(0, 32);
                    }
                    
                    let nickChanged = true;
                    try {
                        await member.setNickname(newNick);
                    } catch (e) {
                        nickChanged = false;
                        logger.warn(`Failed to set nickname for ${member.user.tag}: ${e.message}`);
                    }
                    
                    db.prepare('DELETE FROM pending WHERE userId = ?').run(interaction.user.id);
                    
                    let responseMsg = '✅ Successfully verified! Your role has been assigned.';
                    if (!nickChanged) {
                        responseMsg += '\n⚠️ **Note**: I couldn\'t change your nickname. This happens if you are the Server Owner or if my role is below yours in the role list.';
                    }
                    
                    await interaction.update({ content: responseMsg, embeds: [], components: [] });

                    // Public welcome message
                    await interaction.channel.send(`Welcome <@${interaction.user.id}>! Thank you for verifying with **DEATECH**.`);
                } else {
                    await interaction.reply({ content: '❌ Code not found on your profile description. Ensure you saved it correctly!', ephemeral: true });
                }
            } catch (e) { 
                logger.error(e, 'Error checking Roblox profile');
                interaction.reply({ content: 'Error checking your Roblox profile. Please try again.', ephemeral: true }); 
            }
        }
    }
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error(reason, 'Unhandled Rejection');
});

process.on('uncaughtException', (error) => {
    logger.error(error, 'Uncaught Exception');
    process.exit(1);
});

client.login(process.env.DISCORD_TOKEN);
