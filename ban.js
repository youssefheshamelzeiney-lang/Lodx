const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('حظر عضو من السيرفر')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption(option =>
            option.setName('target')
                .setDescription('العضو اللي عايز تحظره')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('سبب الحظر')
                .setRequired(false))
        .addIntegerOption(option =>
            option.setName('days')
                .setDescription('مسح رسايل العضو في آخر كام يوم (0 إلى 7)')
                .setMinValue(0)
                .setMaxValue(7)
                .setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') || 'لم يتم تحديد سبب';
        const deleteMessageDays = interaction.options.getInteger('days') || 0;
        const member = await interaction.guild.members.fetch(target.id).catch(() => null);

        // التأكد إن المستخدم مش بيحظر نفسه أو البوت
        if (target.id === interaction.user.id) {
            return interaction.reply({ content: '❌ مينفعش تحظر نفسك!', ephemeral: true });
        }
        if (target.id === interaction.client.user.id) {
            return interaction.reply({ content: '❌ مينفعش تحظرني!', ephemeral: true });
        }

        // التأكد من ترتيب الرتب (Hierarchy) لو العضو موجود في السيرفر
        if (member) {
            if (!member.bannable) {
                return interaction.reply({ content: '❌ مقدرش أحظر العضو ده، رتبته أعلى مني أو مساوية ليا.', ephemeral: true });
            }
            if (interaction.member.roles.highest.position <= member.roles.highest.position && interaction.guild.ownerId !== interaction.user.id) {
                return interaction.reply({ content: '❌ مينفعش تحظر عضو رتبته أعلى منك أو مساوية ليك!', ephemeral: true });
            }
        }

        // محاولة إرسال رسالة للعضو في الخاص قبل الحظر
        const dmEmbed = new EmbedBuilder()
            .setColor('#ff0000')
            .setTitle(`تم حظرك من سيرفر: ${interaction.guild.name}`)
            .addFields(
                { name: 'السبب', value: reason },
                { name: 'بواسطة', value: `${interaction.user.tag}` }
            )
            .setTimestamp();

        await target.send({ embeds: [dmEmbed] }).catch(() => {
            // لو الخاص مقفول يكمل عادي من غير ما يعمل كراش
        });

        // تنفيذ الحظر
        try {
            await interaction.guild.members.ban(target.id, {
                deleteMessageSeconds: deleteMessageDays * 86400, // تحويل الأيام لثواني
                reason: `${reason} | بواسطة: ${interaction.user.tag}`
            });

            const banEmbed = new EmbedBuilder()
                .setColor('#990000')
                .setTitle('🔨 تم تنفيذ الحظر')
                .addFields(
                    { name: 'العضو', value: `${target.tag} (\`${target.id}\`)`, inline: true },
                    { name: 'الأدمن', value: `${interaction.user.tag}`, inline: true },
                    { name: 'السبب', value: reason }
                )
                .setThumbnail(target.displayAvatarURL())
                .setTimestamp();

            await interaction.reply({ embeds: [banEmbed] });

            // إرسال لوج في روم مخصصة (حط ID روم اللوجات هنا)
            const logChannelId = 'LOG_CHANNEL_ID';
            const logChannel = interaction.guild.channels.cache.get(logChannelId);
            if (logChannel) {
                logChannel.send({ embeds: [banEmbed] });
            }

        } catch (error) {
            console.error(error);
            return interaction.reply({ content: '❌ حصل خطأ وأنا بحاول أحظر العضو.', ephemeral: true });
        }
    }
};
