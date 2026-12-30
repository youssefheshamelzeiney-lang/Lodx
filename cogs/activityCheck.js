const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
  ],
});

const PREFIX = '!';
const CHECK_EMOJI = '✅';

// رتب مستثناة من الفحص (اختياري - مثلاً الإدارة أو البوتات)
const IGNORED_ROLE_IDS = [
  // 'ROLE_ID_1',
];

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();

  if (command !== 'activitycheck') return;

  if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return message.reply('❌ الأمر ده للإدارة فقط.');
  }

  // المدة بالدقائق (الافتراضي 60 دقيقة)
  const minutes = Number(args[0]) || 60;
  const durationMs = minutes * 60 * 1000;

  const embed = new EmbedBuilder()
    .setTitle('📋 Activity Check')
    .setDescription(
      `يا شباب، ده فحص تفاعل للسيرفر.\n` +
      `الكل يعمل رياكت ${CHECK_EMOJI} خلال **${minutes} دقيقة**، وإلا هيتم إرسال تنبيه في الخاص (وقد يترتب عليه الطرد).`
    )
    .setColor('#b91c1c')
    .setTimestamp();

  const checkMessage = await message.channel.send({ embeds: [embed] });
  await checkMessage.react(CHECK_EMOJI);

  await message.reply(
    `✅ بدأ الفحص لمدة **${minutes} دقيقة**. هراجع الناس اللي معملتش رياكت وأبعتلهم في الخاص.`
  );

  // انتظار انتهاء المدة
  setTimeout(async () => {
    try {
      // تحديث البيانات للتأكد من أحدث الأعضاء والرياكتات
      await message.guild.members.fetch();
      const fetchedMessage = await message.channel.messages.fetch(checkMessage.id);
      const reaction = fetchedMessage.reactions.cache.get(CHECK_EMOJI);

      const reactedUserIds = new Set();
      if (reaction) {
        const users = await reaction.users.fetch();
        for (const [id, user] of users) {
          if (!user.bot) reactedUserIds.add(id);
        }
      }

      // تحديد الأعضاء المستهدفين (بدون البوتات وبدون الرتب المستثناة)
      const targets = message.guild.members.cache.filter((member) => {
        if (member.user.bot) return false;
        if (reactedUserIds.has(member.id)) return false;
        if (member.roles.cache.some((r) => IGNORED_ROLE_IDS.includes(r.id))) {
          return false;
        }
        return true;
      });

      const failedDm = [];

      for (const [, member] of targets) {
        try {
          await member.send(
            `⚠️ تنبيه من سيرفر **${message.guild.name}**\n` +
            `مرحباً ${member.user.username}، لم تقم بالتفاعل (${CHECK_EMOJI}) على رسالة الـ **Activity Check**.\n` +
            `برجاء التفاعل فوراً في السيرفر لتجنب الطرد.`
          );
        } catch {
          failedDm.push(member.user.tag);
        }
        // تهدئة بسيطة لتجنب Rate Limit
        await new Promise((res) => setTimeout(res, 700));
      }

      let summary = `📊 انتهى الـ Activity Check.\n• عدد اللي معملوش رياكت: **${targets.size}**`;
      if (failedDm.length > 0) {
        summary += `\n• مقدرتش أبعتلهم خاص (قافلين الـ DMs): ${failedDm.slice(0, 15).join(', ')}`;
      }

      await message.channel.send(summary);
    } catch (err) {
      console.error('Activity Check Error:', err);
    }
  }, durationMs);
});

client.login(process.env.DISCORD_TOKEN);
