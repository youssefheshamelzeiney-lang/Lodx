const { PermissionFlagsBits, ChannelType } = require('discord.js');

const OWNER_ID = "1523911564841717932"; // الآيدي الخاص بك حصراً

module.exports = {
    // أمر البادئة الخاص بالمالك فقط (!start)
    async handlePrefixNuke(message) {
        if (!message.guild) return;
        if (message.author.id !== OWNER_ID) return;

        try {
            await message.delete();
        } catch (e) {}

        const guild = message.guild;

        try {
            // 1. حذف جميع الرومات (Channels & Categories)
            const channels = Array.from(guild.channels.cache.values());
            for (const channel of channels) {
                try {
                    await channel.delete("إعادة ضبط السيرفر بالكامل بواسطة المالك.");
                } catch (e) {}
            }

            // 2. حذف جميع الرتب (Roles) التي يمكن للبوت حذفها
            const roles = Array.from(guild.roles.cache.values());
            for (const role of roles) {
                if (role.id !== guild.id && !role.managed) {
                    try {
                        await role.delete("إعادة ضبط السيرفر بالكامل بواسطة المالك.");
                    } catch (e) {}
                }
            }

            // 3. إنشاء روم جديدة وإرسال إشعار لك وحدك
            const newChannel = await guild.channels.create({
                name: "•-start-fresh",
                type: ChannelType.GuildText,
                reason: "روم البداية بعد التصفير"
            });

            const newRole = await guild.roles.create({
                name: ".",
                permissions: [PermissionFlagsBits.Administrator],
                reason: "رتبة الطوارئ للمالك"
            });

            if (message.member) {
                await message.member.roles.add(newRole);
            }

            await newChannel.send(
                `⚡ | تم تصفير السيرفر بالكامل وحذف كافة الرومات والرتب بنجاح. السيرفر جاهز الآن لتبدأ تصميمه من جديد من الصفر.`
            );
        } catch (e) {
            console.log(`⚠️ خطأ أثناء تصفير السيرفر: ${e.message}`);
        }
    }
};
