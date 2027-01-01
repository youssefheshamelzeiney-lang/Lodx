const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');

const WELCOME_DATA_FILE = path.join(__dirname, '../welcome_data.json');

function loadWelcomeData() {
    if (fs.existsSync(WELCOME_DATA_FILE)) {
        try {
            return JSON.parse(fs.readFileSync(WELCOME_DATA_FILE, 'utf8'));
        } catch (error) {
            console.error('خطأ في قراءة بيانات الترحيب:', error);
            return {};
        }
    }
    return {};
}

function saveWelcomeData(data) {
    try {
        fs.mkdirSync(path.dirname(WELCOME_DATA_FILE), { recursive: true });
        fs.writeFileSync(WELCOME_DATA_FILE, JSON.stringify(data, null, 4), 'utf8');
    } catch (error) {
        console.error('خطأ في حفظ بيانات الترحيب:', error);
    }
}

function getGuildWelcome(guildId) {
    const data = loadWelcomeData();
    if (!data[guildId]) {
        return {
            channel_id: null,
            message: 'منورنا يا {member}, نتمنى لك أوقات ممتعة معنا.',
            image_url: null
        };
    }
    return {
        channel_id: data[guildId].channel_id ?? null,
        message: data[guildId].message ?? 'منورنا يا {member}, نتمنى لك أوقات ممتعة معنا.',
        image_url: data[guildId].image_url ?? null
    };
}

function updateGuildWelcome(guildId, guildData) {
    const data = loadWelcomeData();
    data[guildId] = guildData;
    saveWelcomeData(data);
}

function isValidHttpUrl(urlString) {
    try {
        const parsed = new URL(urlString);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

function buildWelcomeEmbed(gData, memberOrUser) {
    const formattedMsg = gData.message.replace(/\{member\}/g, memberOrUser.toString());
    const embed = new EmbedBuilder()
        .setDescription(formattedMsg)
        .setColor(0x00FF00);

    if (gData.image_url && isValidHttpUrl(gData.image_url)) {
        embed.setImage(gData.image_url);
    }
    return embed;
}

const data = new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('إعدادات نظام الترحيب بالأعضاء الجدد')
    .addSubcommand(sub =>
        sub.setName('setup')
            .setDescription('تعيين روم الترحيب')
            .addChannelOption(opt =>
                opt.setName('channel')
                    .setDescription('روم الترحيب النصية')
                    .addChannelTypes(ChannelType.GuildText)
                    .setRequired(true)))
    .addSubcommand(sub =>
        sub.setName('message')
            .setDescription('تعديل رسالة الترحيب (استخدم {member} للمنشن)')
            .addStringOption(opt =>
                opt.setName('message')
                    .setDescription('الرسالة الجديدة')
                    .setRequired(true)))
    .addSubcommand(sub =>
        sub.setName('image')
            .setDescription('تعديل صورة الترحيب أو كتابة none لإلغائها')
            .addStringOption(opt =>
                opt.setName('image_url')
                    .setDescription('رابط الصورة (https://...) أو none')
                    .setRequired(true)))
    .addSubcommand(sub =>
        sub.setName('test')
            .setDescription('تجربة رسالة الترحيب لنفسك'));

async function execute(interaction) {
    if (!interaction.guildId) return;

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({
            content: '❌ | هذا الأمر متاح للإداريين (Administrator) فقط.',
            flags: MessageFlags.Ephemeral
        });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const sub = interaction.options.getSubcommand();
    const gData = getGuildWelcome(interaction.guildId);

    if (sub === 'setup') {
        const channel = interaction.options.getChannel('channel');
        gData.channel_id = channel.id;
        updateGuildWelcome(interaction.guildId, gData);
        return interaction.editReply({ content: `✅ تم ضبط روم الترحيب بنجاح: <#${channel.id}>` });
    }

    if (sub === 'message') {
        gData.message = interaction.options.getString('message');
        updateGuildWelcome(interaction.guildId, gData);
        return interaction.editReply({ content: '✅ تم تحديث رسالة الترحيب بنجاح!' });
    }

    if (sub === 'image') {
        const imageUrl = interaction.options.getString('image_url').trim();
        if (imageUrl.toLowerCase() === 'none' || imageUrl === '-') {
            gData.image_url = null;
            updateGuildWelcome(interaction.guildId, gData);
            return interaction.editReply({ content: '✅ تم إزالة صورة الترحيب.' });
        }
        if (!isValidHttpUrl(imageUrl)) {
            return interaction.editReply({ content: '❌ | الرابط غير صالح. استخدم رابطاً يبدأ بـ http:// أو https://' });
        }
        gData.image_url = imageUrl;
        updateGuildWelcome(interaction.guildId, gData);
        return interaction.editReply({ content: '✅ تم تحديث صورة الترحيب بنجاح!' });
    }

    if (sub === 'test') {
        const embed = buildWelcomeEmbed(gData, interaction.user);
        return interaction.editReply({
            content: interaction.user.toString(),
            embeds: [embed]
        });
    }
}

async function handleMemberJoin(member) {
    const gData = getGuildWelcome(member.guild.id);
    if (!gData.channel_id) return;

    let channel = member.guild.channels.cache.get(gData.channel_id);
    if (!channel) {
        try {
            channel = await member.guild.channels.fetch(gData.channel_id);
        } catch (e) {
            console.error('تعذر جلب روم الترحيب:', e);
            return;
        }
    }

    if (!channel || !channel.isTextBased()) return;

    const embed = buildWelcomeEmbed(gData, member);
    try {
        await channel.send({ content: member.toString(), embeds: [embed] });
    } catch (e) {
        console.error('تعذر إرسال رسالة الترحيب:', e);
    }
}

module.exports = {
    data,
    execute,
    handleMemberJoin
};
