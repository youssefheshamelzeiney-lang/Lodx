const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');

const WELCOME_DATA_FILE = path.join(__dirname, '../welcome_data.json');

function loadWelcomeData() {
    if (fs.existsSync(WELCOME_DATA_FILE)) {
        try {
            const data = fs.readFileSync(WELCOME_DATA_FILE, 'utf8');
            return JSON.parse(data);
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

const welcomeSetupCommand = new SlashCommandBuilder()
    .setName('welcome_setup')
    .setDescription('تعيين روم الترحيب بالأعضاء الجدد لهذا السيرفر')
    .addChannelOption(option =>
        option.setName('channel')
            .setDescription('روم الترحيب النصية')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const welcomeMessageCommand = new SlashCommandBuilder()
    .setName('welcome_message')
    .setDescription('تعديل رسالة الترحيب (استخدم {member} للمنشن)')
    .addStringOption(option =>
        option.setName('message')
            .setDescription('الرسالة الجديدة')
            .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const welcomeImageCommand = new SlashCommandBuilder()
    .setName('welcome_image')
    .setDescription('تعديل رابط صورة الترحيب (أو اكتب none لإلغائها)')
    .addStringOption(option =>
        option.setName('image_url')
            .setDescription('رابط الصورة (https://...) أو none')
            .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const testWelcomeCommand = new SlashCommandBuilder()
    .setName('test_welcome')
    .setDescription('تجربة رسالة الترحيب لنفسك')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const commands = [
    welcomeSetupCommand,
    welcomeMessageCommand,
    welcomeImageCommand,
    testWelcomeCommand
];

module.exports = {
    commands,
    welcomeSetupCommand,
    welcomeMessageCommand,
    welcomeImageCommand,
    testWelcomeCommand,

    async handleWelcomeSetup(interaction) {
        if (!interaction.guildId) return;
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const channel = interaction.options.getChannel('channel');
        if (!channel) {
            await interaction.editReply({ content: '❌ | لم يتم العثور على القناة المحددة.' });
            return;
        }

        const gData = getGuildWelcome(interaction.guildId);
        gData.channel_id = channel.id;
        updateGuildWelcome(interaction.guildId, gData);

        await interaction.editReply({ content: `✅ تم ضبط روم الترحيب بنجاح: <#${channel.id}>` });
    },

    async handleWelcomeMessage(interaction) {
        if (!interaction.guildId) return;
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const messageText = interaction.options.getString('message');
        const gData = getGuildWelcome(interaction.guildId);
        gData.message = messageText;
        updateGuildWelcome(interaction.guildId, gData);

        await interaction.editReply({ content: '✅ تم تحديث رسالة الترحيب بنجاح!' });
    },

    async handleWelcomeImage(interaction) {
        if (!interaction.guildId) return;
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const imageUrl = interaction.options.getString('image_url').trim();
        const gData = getGuildWelcome(interaction.guildId);

        if (imageUrl.toLowerCase() === 'none' || imageUrl === '-') {
            gData.image_url = null;
            updateGuildWelcome(interaction.guildId, gData);
            await interaction.editReply({ content: '✅ تم إزالة صورة الترحيب.' });
            return;
        }

        if (!isValidHttpUrl(imageUrl)) {
            await interaction.editReply({ content: '❌ | الرابط غير صالح. استخدم رابطاً يبدأ بـ http:// أو https://' });
            return;
        }

        gData.image_url = imageUrl;
        updateGuildWelcome(interaction.guildId, gData);

        await interaction.editReply({ content: '✅ تم تحديث صورة الترحيب بنجاح!' });
    },

    async handleTestWelcome(interaction) {
        if (!interaction.guildId) return;
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const gData = getGuildWelcome(interaction.guildId);
        const embed = buildWelcomeEmbed(gData, interaction.user);

        await interaction.editReply({
            content: interaction.user.toString(),
            embeds: [embed]
        });
    },

    async handleMemberJoin(member) {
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
            await channel.send({
                content: member.toString(),
                embeds: [embed]
            });
        } catch (e) {
            console.error('تعذر إرسال رسالة الترحيب:', e);
        }
    }
};
