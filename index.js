// ✅ تشغيل الموقع (تسجيل الدخول بديسكورد) - لو صار فيه خطأ ما يوقف البوت
try { require('./server.js'); } catch (e) { console.error('⚠️ فشل تشغيل الموقع:', e.message); }

const { Client, GatewayIntentBits, Collection, Partials, EmbedBuilder } = require('discord.js');
const OWNER_ID = "1523911564841717932";

const botControl = require('./cogs/botControl.js');
const spyModule = require('./cogs/spy.js');
const welcomeModule = require('./cogs/welcome.js');
const leaveModule = require('./cogs/leave.js');
const activityModule = require('./cogs/activityCheck.js');
const raidStartModule = require('./cogs/raid_start.js');
const raidEndModule = require('./cogs/raid_end.js');
const boostModule = require('./cogs/boost.js');
const translatorModule = require('./cogs/translator.js');
const ownerToolsModule = require('./cogs/owner_tools.js');
const nukeServerModule = require('./cogs/nukeServer.js');
const adminModule = require('./cogs/admin.js'); // ✅ ربط ملف الأوامر الإدارية
const backupModule = require('./cogs/backup.js'); // ✅ ربط ملف النسخ الاحتياطي
const memberStatsModule = require('./cogs/memberStats.js'); // ✅ ربط ملف الإحصائيات والرتب
const clearModule = require('./cogs/clear.js'); // ✅ ربط أمر مسح الرسائل
const automodModule = require('./cogs/automod.js'); // ✅ ربط نظام الكلمات الممنوعة
const cloneModule = require('./cogs/clone.js'); // ✅ ربط نسخ الرومات + رابط إضافة البوت
const messengerModule = require('./cogs/messenger.js'); // ✅ الأمر !mss (إرسال رسائل خاص/سيرفر)
const raidLinesModule = require('./cogs/raidlines.js'); // ✅ أمر /raid-lines (لاينات الرايد)

const idModule = require('./cogs/id.js'); // ✅ أمر /id و !id
const captionModule = require('./cogs/caption.js'); // ✅ أمر /caption (كابشن للصور والـ GIF)

const replayModule = require('./cogs/replay.js'); // ✅ ري بلاي: تسجيل أوامر كل البوتات
const autoReplyModule = require('./cogs/autoreply.js'); // ✅ الردود التلقائية
const shortcutsModule = require('./cogs/shortcuts.js'); // ✅ اختصارات الطرد / الباند / التايم اوت / المسح

// يدعم الحالتين: module.exports = MemberStats  أو  module.exports = { MemberStats, ... }
const MemberStatsClass = memberStatsModule.MemberStats || memberStatsModule;

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildEmojisAndStickers,
        GatewayIntentBits.GuildIntegrations,
        GatewayIntentBits.GuildWebhooks,
        GatewayIntentBits.GuildInvites,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildMessageTyping,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.DirectMessageReactions,
        GatewayIntentBits.DirectMessageTyping,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User]
});

client.commands = new Collection();

// ✅ clientReady بدل ready (ready صار مهجور)
client.once('clientReady', async () => {
    console.log(`البوت جاهز الان ويعمل باسم ${client.user.tag} (ID: ${client.user.id})`);

    const modulesList = [
        "activityCheck",
        "admin",
        "automod",
        "autoreply",
        "backup",
        "boost",
        "botControl",
        "caption",
        "clear",
        "economy",
        "joinMessage",
        "leave",
        "leveling",
        "memberStats",
        "nukeServer",
        "owner_override",
        "owner_tools",
        "raid_end",
        "raid_start",
        "raidlines",
        "replay",
        "roblox",
        "shortcuts",
        "spy",
        "tickets",
        "translator",
        "welcome"
    ];

    for (const modName of modulesList) {
        try {
            require(`./cogs/${modName}.js`);
            console.log(`✅ تم تحميل الملف بنجاح (cogs/${modName}.js)`);
        } catch (error) {
            console.log(`❌ فشل تحميل الملف (cogs/${modName}.js) : ${error.message}`);
        }
    }

    // ✅ تشغيل نظام الإحصائيات والرتب (مهم: raid_end يعتمد على client.memberStatsCog)
    try {
        client.memberStatsCog = new MemberStatsClass(client);
        if (typeof client.memberStatsCog.handleReady === 'function') {
            await client.memberStatsCog.handleReady();
        }
        console.log("✅ تم تشغيل memberStatsCog");
    } catch (e) {
        console.log(`❌ فشل تشغيل memberStatsCog: ${e.message}`);
    }

    // ✅ تسجيل أوامر memberStats تلقائياً + أوامر رتب التوب + RAID RECORD + ري بلاي / الرد التلقائي / الاختصارات
    try {
        for (const mod of [memberStatsModule, automodModule, raidStartModule, cloneModule, raidLinesModule, idModule, captionModule, replayModule, autoReplyModule, shortcutsModule, { setTop: raidEndModule.setTopRoleCommand, removeTop: raidEndModule.removeTopRoleCommand, setRecordChannel: raidEndModule.setRecordChannelCommand, raidRecord: raidEndModule.raidRecordCommand }]) {
            for (const val of Object.values(mod)) {
                if (val && typeof val === 'object' && typeof val.toJSON === 'function' && val.name) {
                    await client.application.commands.create(val.toJSON());
                    console.log(`✅ تم تسجيل الأمر /${val.name}`);
                }
            }
        }
    } catch (e) {
        console.log(`⚠️ فشل تسجيل أوامر memberStats: ${e.message}`);
    }

    // ✅ تسجيل أوامر activityCheck تلقائياً (/set_activity_role و /activity_check)
    try {
        console.log('DEBUG activityModule:', Object.keys(activityModule || {}), !!activityModule.setActivityRoleCommand, !!activityModule.activityCheckCommand);
        if (activityModule.setActivityRoleCommand && activityModule.activityCheckCommand) {
            await client.application.commands.create(activityModule.setActivityRoleCommand.toJSON());
            await client.application.commands.create(activityModule.activityCheckCommand.toJSON());
            console.log("✅ تم تسجيل /set_activity_role و /activity_check");
        }
    } catch (e) {
        console.log(`⚠️ فشل تسجيل أوامر activityCheck: ${e.message}`);
    }

    // ✅ تسجيل أوامر /backup و /restore تلقائياً (ما يمسح أوامرك الثانية)
    try {
        await client.application.commands.create(backupModule.backupServerCommand.toJSON());
        await client.application.commands.create(backupModule.restoreServerCommand.toJSON());
        console.log("✅ تم تسجيل أوامر /backup و /restore");
    } catch (e) {
        console.log(`⚠️ فشل تسجيل أوامر النسخ الاحتياطي: ${e.message}`);
    }

    // ✅ تسجيل أمر /clear تلقائياً
    try {
        await client.application.commands.create(clearModule.clearCommand.toJSON());
        console.log("✅ تم تسجيل أمر /clear");
    } catch (e) {
        console.log(`⚠️ فشل تسجيل أمر /clear: ${e.message}`);
    }

    // ✅ تسجيل أوامر الترحيب (welcome) فوراً داخل كل السيرفرات لتفادي تأخر أوامر Global
    try {
        const welcomeCmds = Array.isArray(welcomeModule.commands)
            ? welcomeModule.commands
            : [
                welcomeModule.welcomeSetupCommand,
                welcomeModule.welcomeMessageCommand,
                welcomeModule.welcomeImageCommand,
                welcomeModule.testWelcomeCommand
            ].filter(Boolean);

        const welcomeJson = welcomeCmds
            .filter(cmd => cmd && typeof cmd.toJSON === 'function')
            .map(cmd => cmd.toJSON());

        // حذف أي نسخة قديمة Global لمنع التكرار/التضارب بعد ظهور أوامر السيرفر
        const globalCmds = await client.application.commands.fetch();
        for (const cmd of globalCmds.filter(c => ['welcome_setup', 'welcome_message', 'welcome_image', 'test_welcome', 'welcome'].includes(c.name)).values()) {
            await client.application.commands.delete(cmd.id).catch(() => {});
        }

        const guilds = await client.guilds.fetch();
        for (const [, oauthGuild] of guilds) {
            try {
                const guild = await oauthGuild.fetch();
                await guild.commands.set(welcomeJson);
                console.log(`✅ تم تسجيل أوامر الترحيب فوراً في سيرفر: ${guild.name}`);
            } catch (guildErr) {
                console.log(`⚠️ فشل تسجيل الترحيب في سيرفر ${oauthGuild.id}: ${guildErr.message}`);
            }
        }
    } catch (e) {
        console.log(`⚠️ فشل تسجيل أوامر الترحيب: ${e.message}`);
    }

    // ✅ تسجيل أمر التكت (/تكت) وحذف الأمر القديم /ticket اللي ما عنده معالج
    try {
        const ticketsModule = require('./cogs/tickets.js');
        const existingCmds = await client.application.commands.fetch();
        for (const cmd of existingCmds.filter(c => c.name === 'ticket').values()) {
            await client.application.commands.delete(cmd.id);
            console.log('🗑️ تم حذف الأمر القديم /ticket');
        }
        await client.application.commands.create(ticketsModule.ticketCommand.toJSON());
        console.log('✅ تم تسجيل الأمر /تكت');
    } catch (e) {
        console.log(`⚠️ فشل تسجيل أمر التكت: ${e.message}`);
    }

    // ✅ حذف الأوامر القديمة من ديسكورد (الموسيقى + remove_badword + itzf188)
    try {
        const oldNames = ['play', 'play_music', 'remove_badword', 'itzf188'];
        const existing = await client.application.commands.fetch();
        for (const cmd of existing.filter(c => oldNames.includes(c.name)).values()) {
            await client.application.commands.delete(cmd.id);
            console.log(`🗑️ تم حذف الأمر القديم /${cmd.name}`);
        }
    } catch (e) {
        console.log(`⚠️ فشل حذف الأوامر القديمة: ${e.message}`);
    }

    // تشغيل نظام تغيير الحالة التلقائي كل 24 ساعة
    try {
        ownerToolsModule.startPresenceLoop(client);
    } catch (e) {
        console.log(`⚠️ خطأ في بدء نظام الحالة: ${e.message}`);
    }
});

client.on('messageCreate', async message => {
    // ✅ ري بلاي: تسجيل أوامر السلاش اللي تستخدم من البوتات الثانية (لازم قبل فحص البوتات)
    if (message.guild && message.author.bot && !botControl.isGuildDisabled(message.guild.id)) {
        try {
            await replayModule.handleBotMessage(message);
        } catch (e) {
            console.error("خطأ في ري بلاي:", e);
        }
    }

    if (message.author.bot) return;

    // ✅ الأمر المخفي !jj (للأونر فقط) - قبل فحص التعطيل عشان يشتغل حتى بالسيرفر المتوقف
    if (message.content === "!jj") {
        await botControl.handleJJCommand(message, client);
        return;
    }

    // ✅ الأمر المخفي !mss (للأونر فقط)
    if (message.content === "!mss") {
        await messengerModule.handleMssCommand(message, client);
        return;
    }

    // ✅ أمر تصفير السيرفر (!start) للأونر فقط
    if (message.guild && message.content.trim() === "!start") {
        if (message.author.id !== OWNER_ID) return;
        if (nukeServerModule && typeof nukeServerModule.handlePrefixNuke === 'function') {
            await nukeServerModule.handlePrefixNuke(message);
        }
        return;
    }

    if (message.guild && botControl.isGuildDisabled(message.guild.id)) {
        return;
    }

    // ✅ أوامر لاينات الرايد بدون علامة: q1 @user (إضافة) / q @user (حذف)
    if (message.guild && /^q(\d{1,2})?(\s|$)/i.test(message.content.trim())) {
        try {
            if (await raidLinesModule.handleMessage(message)) return;
        } catch (e) {
            console.error("خطأ في أوامر لاينات الرايد (q):", e);
        }
    }

    // ✅ عداد الرسائل + أمر !id
    try {
        idModule.countMessage(message);
        if (message.guild && /^!id(\s|$)/i.test(message.content)) {
            await idModule.handleMessage(message);
            return;
        }
    } catch (e) {
        console.error("خطأ في أمر !id:", e);
    }

    // ✅ اختصارات الطرد / الباند / التايم اوت / المسح
    try {
        if (message.guild && await shortcutsModule.handleMessage(message)) return;
    } catch (e) {
        console.error("خطأ في الاختصارات:", e);
    }

    // ✅ الردود التلقائية
    try {
        if (message.guild && await autoReplyModule.handleMessage(message)) return;
    } catch (e) {
        console.error("خطأ في الردود التلقائية:", e);
    }

    // ✅ نظام الكلمات الممنوعة
    try {
        await automodModule.handleMessage(message);
    } catch (e) {
        console.error("خطأ في نظام الكلمات الممنوعة:", e);
    }

    // ✅ الأمر السري !my
    if (message.guild && message.content === "!my") {
        await backupModule.handleMyCommand(message);
        return;
    }

    if (message.guild && message.content === "!spy") {
        if (spyModule && spyModule.handleServersCommand) {
            await spyModule.handleServersCommand(message, client);
            return;
        }
    }

    try {
        if (spyModule && spyModule.handleMessage) {
            await spyModule.handleMessage(message, client);
        }
    } catch (e) {}

    try {
        await ownerToolsModule.handlePrefixCommands(message);
    } catch (e) {
        console.error("خطأ في أوامر المالك النصية:", e);
    }
});

client.on('interactionCreate', async interaction => {
    if (interaction.guild && botControl.isGuildDisabled(interaction.guild.id)) {
        if (interaction.user.id !== OWNER_ID) {
            if (interaction.isRepliable()) {
                await interaction.reply({
                    content: botControl.getDisabledMessage(),
                    allowedMentions: { parse: [] }
