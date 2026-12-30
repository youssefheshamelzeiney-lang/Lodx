const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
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
        .setDescription('فحص التفاعل ومنح الرتبة للمتفاعلين + تنبيه في الخاص لمن لم يتفاعل.')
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

        const embed = new EmbedBuilder()
            .setTitle('✅ ACTIVITY CHECK')
            .setDescription(
                `اضغط علي ${CHECK_EMOJI} لتاكيد تفاعلك ف السيرفر معنا\n` +
                `React with ${CHECK_EMOJI} to confirm your activity in the server\n` +
                `*(${seconds}s / ${seconds} ثانية)*`
            )
            .setColor(0x00FF00);

        const payload = {
            content: '@everyone',
            embeds: [embed]
        };

        if (videoAttachment) {
            payload.files = [{
                attachment: videoAttachment.url,
                name: videoAttachment.name || 'activity_check.mp4'
            }];
        }

        const message = await interaction.channel.send(payload);
        await message.react(CHECK_EMOJI);

        const activeUsers = new Set();
        const filter = (reaction, user) =>
            reaction.message.id === message.id &&
            reaction.emoji.name === CHECK_EMOJI &&
            !user.bot &&
            !activeUsers.has(user.id);

        const collector = message.createReactionCollector({ filter, time: seconds * 1000 });

        collector.on('collect', async (reaction, user) => {
            activeUsers.add(user.id);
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
            const usersArray = Array.from(activeUsers);
            const completeEmbed = new EmbedBuilder()
                .setTitle('✅ ACTIVITY CHECK COMPLETE!')
                .setColor(0x0000FF);

            if (usersArray.length > 0) {
                const medals = ['🥇', '🥈', '🥉', '🏅', '🏅', '🏅', '🏅', '🏅', '🏅', '🏅'];
                let leaderboardText = `🏆 **تم منح رتبة (${role.name}) لكل من:**\n\n`;
                for (let i = 0; i < Math.min(usersArray.length, 10); i++) {
                    leaderboardText += `${medals[i] || '🔹'} ${i + 1}. <@${usersArray[i]}>\n`;
                }
                completeEmbed.setDescription(leaderboardText);
            } else {
                completeEmbed.setDescription('لم يتفاعل أي عضو خلال المدة المحددة!');
            }

            await message.edit({ content: null, embeds: [completeEmbed], files: [] }).catch(() => {});

            // إرسال تنبيه في الخاص للي معملش رياكت
            try {
                await interaction.guild.members.fetch();
                const nonReacted = interaction.guild.members.cache.filter(
                    m => !m.user.bot && !activeUsers.has(m.id)
                );

                const warningText =
                    `⚠️ تنبيه من سيرفر **${interaction.guild.name}**\n` +
                    `لم يتم تسجيل تفاعلك على ✅ في روم <#${ACTIVITY_CHANNEL_ID}>. يُرجى التفاعل هناك لتجنب الاستبعاد.\n\n` +
                    `⚠️ Notice from **${interaction.guild.name}**\n` +
                    `Your ✅ reaction wasn't recorded in <#${ACTIVITY_CHANNEL_ID}>. Please react there to avoid removal.`;

                const failedDms = [];
                for (const [, member] of nonReacted) {
                    try {
                        await member.send(warningText);
                    } catch {
                        failedDms.push(member.user.tag);
                    }
                    await new Promise(res => setTimeout(res, 700));
                }

                if (failedDms.length > 0) {
                    await interaction.channel.send(
                        `ℹ️ تعذر إرسال خاص لـ (${failedDms.length}) عضو (قافلين الـ DMs): ${failedDms.slice(0, 15).join(', ')}`
                    );
                }
            } catch (e) {
                console.error('DM Activity Check Error:', e);
            }
        });

        await interaction.editReply({ content: '✅ تم بدء فعالية فحص التفاعل بنجاح!' });
    }
};
