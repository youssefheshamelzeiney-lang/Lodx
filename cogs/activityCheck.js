const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');

const CONFIG_FILE = path.join(__dirname, '../activity_config.json');
const CHECK_EMOJI = '✅';
const ACTIVITY_CHANNEL_ID = '1586029441270943785';

function loadConfig() {
    if (fs.existsSync(CONFIG_FILE)) {
        try {
            return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        } catch (error) {
            console.error('خطأ في قراءة ملف الإعدادات:', error);
        }
    }
    return {};
}

function saveConfig(data) {
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 4), 'utf8');
    } catch (error) {
        console.error('خطأ في حفظ ملف الإعدادات:', error);
    }
}

function isVideoAttachment(attachment) {
    if (!attachment) return false;
    if (attachment.contentType && attachment.contentType.startsWith('video/')) {
        return true;
    }
    return /\.(mp4|mov|webm|mkv|avi|m4v)(\?|$)/i.test(attachment.url || attachment.name || '');
}

function splitMentionsIntoChunks(mentions, prefix, maxLen = 1900) {
    const chunks = [];
    let current = prefix;

    for (const mention of mentions) {
        const addition = (current === prefix ? '' : ' ') + mention;
        if ((current + addition).length > maxLen) {
            chunks.push(current);
            current = mention;
        } else {
            current += addition;
        }
    }

    if (current.length > 0) {
        chunks.push(current);
    }
    return chunks;
}

module.exports = {
    setActivityRoleCommand: new SlashCommandBuilder()
        .setName('set_activity_role')
        .setDescription('تحديد وحفظ الرتبة التلقائية التي سيتم منحها في فعاليات فحص التفاعل.')
        .addRoleOption(option =>
            option.setName('role')
                .setDescription('اختر الرتبة التي تريد حفظها للفعاليات')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    activityCheckCommand: new SlashCommandBuilder()
        .setName('activity_check')
        .setDescription('فحص التفاعل ومنح الرتبة للمتفاعلين + منشن في الروم لمن لم يتفاعل.')
        .addIntegerOption(option =>
            option.setName('seconds')
                .setDescription('مدة الفحص بالثواني (الافتراضي 5)')
                .setMinValue(5)
                .setMaxValue(86400)
                .setRequired(false))
        .addAttachmentOption(option =>
            option.setName('video')
                .setDescription('فيديو اختياري يتم إرفاقه مع رسالة الـ Activity Check')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async handleSetActivityRole(interaction) {
        const guildId = interaction.guild.id;
        const role = interaction.options.getRole('role');
        const config = loadConfig();

        config[guildId] = role.id;
        saveConfig(config);

        await interaction.reply({
            content: `✅ **تم حفظ رتبة الفعالية بنجاح!**\nالرتبة المعتمدة حالياً: ${role}`,
            ephemeral: true
        });
    },

    async handleActivityCheck(interaction) {
        const guildId = interaction.guild.id;
        const config = loadConfig();
        const roleId = config[guildId];

        if (!roleId) {
            return interaction.reply({
                content: '❌ عذراً، لم تقم بتحديد رتبة الفعالية بعد!\nيرجى استخدام الأمر `/set_activity_role` أولاً.',
                ephemeral: true
            });
        }

        const role = interaction.guild.roles.cache.get(roleId);
        if (!role) {
            return interaction.reply({
                content: '❌ الرتبة المحفوظة لم تعد موجودة! أعد تحديدها بـ `/set_activity_role`.',
                ephemeral: true
            });
        }

        if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return interaction.reply({ content: '❌ لا أملك صلاحية (Manage Roles).', ephemeral: true });
        }

        if (role.position >= interaction.guild.members.me.roles.highest.position) {
            return interaction.reply({ content: `❌ رتبة (${role.name}) أعلى من رتبتي أو تساويها.`, ephemeral: true });
        }

        const seconds = interaction.options.getInteger('seconds') ?? 5;
        const videoAttachment = interaction.options.getAttachment('video');

        if (videoAttachment && !isVideoAttachment(videoAttachment)) {
            return interaction.reply({
                content: '❌ الملف المرفق لازم يكون فيديو (مثل MP4 أو MOV أو WEBM).',
                ephemeral: true
            });
        }

        await interaction.deferReply({ ephemeral: true });

        const startText =
            `@everyone\n` +
            `✅ **ACTIVITY CHECK**\n` +
            `اضغط علي ${CHECK_EMOJI} لتاكيد تفاعلك ف السيرفر معنا\n` +
            `React with ${CHECK_EMOJI} to confirm your activity in the server\n` +
            `*(${seconds}s / ${seconds} ثانية)*`;

        const payload = {
            content: startText,
            embeds: []
        };

        if (videoAttachment) {
            payload.files = [{
                attachment: videoAttachment.url,
                name: videoAttachment.name || 'activity_check.mp4'
            }];
        }

        const message = await interaction.channel.send(payload);
        await message.react(CHECK_EMOJI);

        const activeUsers = [];
        const activeSet = new Set();

        const filter = (reaction, user) =>
            reaction.message.id === message.id &&
            reaction.emoji.name === CHECK_EMOJI &&
            !user.bot &&
            !activeSet.has(user.id);

        const collector = message.createReactionCollector({ filter, time: seconds * 1000 });

        collector.on('collect', async (reaction, user) => {
            activeSet.add(user.id);
            activeUsers.push(user.id);
            try {
                const member = await interaction.guild.members.fetch(user.id);
                if (member && !member.roles.cache.has(role.id)) {
                    await member.roles.add(role, 'التفاعل في فعالية Activity Check');
                }
            } catch (e) {
                console.log(`⚠️ لم أستطع إعطاء الرتبة لـ ${user.username}: ${e.message}`);
            }
        });

        collector.on('end', async () => {
            const medals = ['🥇', '🥈', '🥉', '🏅', '🏅'];
            let completeText =
                `✅ **ACTIVITY CHECK COMPLETE!**\n` +
                `هؤلاء هم أكثر أشخاص متفاعلين في السيرفر\n` +
                `These are the most active members in the server\n\n`;

            if (activeUsers.length > 0) {
                const topFive = activeUsers.slice(0, 5);
                for (let i = 0; i < topFive.length; i++) {
                    const userId = topFive[i];
                    let displayName = `<@${userId}>`;
                    try {
                        const member = await interaction.guild.members.fetch(userId);
                        displayName = member?.displayName || member?.user?.username || `<@${userId}>`;
                    } catch (_) {}
                    completeText += `${medals[i] || '🔹'} ${i + 1}. ${displayName} (<@${userId}>)\n`;
                }
            } else {
                completeText += `لم يتفاعل أي عضو خلال المدة المحددة!\nNo members reacted during the specified time!`;
            }

            await message.edit({ content: completeText, embeds: [] }).catch(() => {});

            // منشن في الروم للي ما تفاعل (بدون إرسال رسائل خاص لتفادي Rate Limit)
            try {
                await interaction.guild.members.fetch();
                const nonReactedMentions = interaction.guild.members.cache
                    .filter(m => !m.user.bot && !activeSet.has(m.id))
                    .map(m => `<@${m.id}>`);

                if (nonReactedMentions.length > 0) {
                    const prefix =
                        `⚠️ **تنبيه عدم التفاعل**\n` +
                        `لم يتم تسجيل تفاعلكم على ${CHECK_EMOJI} في <#${ACTIVITY_CHANNEL_ID}>:\n`;

                    const chunks = splitMentionsIntoChunks(nonReactedMentions, prefix);
                    for (const chunk of chunks) {
                        await interaction.channel.send({
                            content: chunk,
                            allowedMentions: { parse: ['users'] }
                        }).catch(() => {});
                    }
                } else {
                    await interaction.channel.send(`🎉 جميع الأعضاء تفاعلوا على ${CHECK_EMOJI}!`);
                }
            } catch (e) {
                console.error('Activity Check Mention Error:', e);
            }
        });

        await interaction.editReply({ content: '✅ تم بدء فعالية فحص التفاعل بنجاح!' });
    }
};
