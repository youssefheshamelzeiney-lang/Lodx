const { Client, GatewayIntentBits, PermissionsBitField, EmbedBuilder } = require('discord.js');

// ============ الإعدادات (عدل دول بس) ============
const TOKEN = 'wg3RwK_3g_aivEqBNrBvknydV72ik7mI';
const PREFIX = '!';
const LOG_CHANNEL_ID = 'LOG_CHANNEL_ID'; // حط ID روم اللوجات أو سيبها فاضية ''
// ================================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildModeration
    ]
});

client.once('clientReady', () => {
    console.log(`✅ البوت شغال باسم: ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const command = args.shift().toLowerCase();

    // ================= أمر الحظر: !ban @user [reason] =================
    if (command === 'ban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ معندكش صلاحية حظر الأعضاء.');
        }

        const botMember = message.guild.members.me;
        if (!botMember.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ أنا معنديش صلاحية Ban Members في السيرفر.');
        }

        const rawTarget = args[0];
        if (!rawTarget) {
            return message.reply(`❌ الاستخدام الصح: \`${PREFIX}ban @member [السبب]\` أو بالـ ID.`);
        }

        const targetId = rawTarget.replace(/[<@!>]/g, '');
        const reason = args.slice(1).join(' ') || 'لم يتم تحديد سبب';

        if (targetId === message.author.id) {
            return message.reply('❌ مينفعش تحظر نفسك.');
        }
        if (targetId === client.user.id) {
            return message.reply('❌ مينفعش تحظرني.');
        }

        const targetMember = await message.guild.members.fetch(targetId).catch(() => null);
        const targetUser = targetMember ? targetMember.user : await client.users.fetch(targetId).catch(() => null);

        if (!targetUser) {
            return message.reply('❌ مش لاقي العضو ده، اتأكد من المنشن أو الـ ID.');
        }

        if (targetMember) {
            if (!targetMember.bannable) {
                return message.reply('❌ مقدرش أحظر العضو ده (رتبته أعلى مني أو مساوية ليا).');
            }
            if (
                message.guild.ownerId !== message.author.id &&
                message.member.roles.highest.position <= targetMember.roles.highest.position
            ) {
                return message.reply('❌ مينفعش تحظر حد رتبته أعلى منك أو مساوية ليك.');
            }
        }

        const dmEmbed = new EmbedBuilder()
            .setColor('#ff0000')
            .setTitle(`تم حظرك من سيرفر: ${message.guild.name}`)
            .addFields(
                { name: 'السبب', value: reason },
                { name: 'بواسطة', value: message.author.tag }
            )
            .setTimestamp();

        await targetUser.send({ embeds: [dmEmbed] }).catch(() => {});

        try {
            await message.guild.members.ban(targetId, {
                reason: `${reason} | بواسطة: ${message.author.tag}`
            });

            const banEmbed = new EmbedBuilder()
                .setColor('#990000')
                .setTitle('🔨 تم تنفيذ الحظر')
                .addFields(
                    { name: 'العضو', value: `${targetUser.tag} (\`${targetUser.id}\`)`, inline: true },
                    { name: 'الأدمن', value: message.author.tag, inline: true },
                    { name: 'السبب', value: reason }
                )
                .setThumbnail(targetUser.displayAvatarURL())
                .setTimestamp();

            await message.reply({ embeds: [banEmbed] });

            if (LOG_CHANNEL_ID) {
                const logChannel = message.guild.channels.cache.get(LOG_CHANNEL_ID);
                if (logChannel) logChannel.send({ embeds: [banEmbed] }).catch(() => {});
            }
        } catch (err) {
            console.error(err);
            return message.reply('❌ حصل خطأ أثناء تنفيذ الحظر.');
        }
    }

    // ================= أمر فك الحظر: !unban <userID> [reason] =================
    if (command === 'unban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ معندكش صلاحية فك الحظر.');
        }

        const userId = args[0];
        if (!userId) {
            return message.reply(`❌ الاستخدام الصح: \`${PREFIX}unban <ID> [السبب]\``);
        }

        const reason = args.slice(1).join(' ') || 'لم يتم تحديد سبب';

        try {
            const bans = await message.guild.bans.fetch();
            const bannedEntry = bans.get(userId);

            if (!bannedEntry) {
                return message.reply('❌ الـ ID ده مش موجود في قايمة المحظورين.');
            }

            await message.guild.members.unban(userId, `${reason} | بواسطة: ${message.author.tag}`);

            const unbanEmbed = new EmbedBuilder()
                .setColor('#00ff00')
                .setTitle('✅ تم فك الحظر')
                .addFields(
                    { name: 'العضو', value: `${bannedEntry.user.tag} (\`${userId}\`)`, inline: true },
                    { name: 'الأدمن', value: message.author.tag, inline: true },
                    { name: 'السبب', value: reason }
                )
                .setTimestamp();

            await message.reply({ embeds: [unbanEmbed] });

            if (LOG_CHANNEL_ID) {
                const logChannel = message.guild.channels.cache.get(LOG_CHANNEL_ID);
                if (logChannel) logChannel.send({ embeds: [unbanEmbed] }).catch(() => {});
            }
        } catch (err) {
            console.error(err);
            return message.reply('❌ حصل خطأ أثناء فك الحظر، اتأكد من الـ ID.');
        }
    }
});

client.login(TOKEN);
