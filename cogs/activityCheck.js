const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const CHECK_EMOJI = '✅';

// رتب مستثناة من الفحص (اختياري)
const IGNORED_ROLE_IDS = [
  // 'ROLE_ID_1',
];

const activityCheckCommand = new SlashCommandBuilder()
  .setName('activity-check')
  .setDescription('[ Admin Only ] Start an activity check with ✅ reaction')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addIntegerOption((option) =>
    option
      .setName('minutes')
      .setDescription('المدة بالدقائق (الافتراضي 60)')
      .setMinValue(1)
      .setMaxValue(10080)
      .setRequired(false)
  )
  .addRoleOption((option) =>
    option
      .setName('role')
      .setDescription('رتبة محددة لفحصها فقط (اختياري)')
      .setRequired(false)
  );

// تخزين الرتبة الافتراضية لو حبيت تستخدم /set_activity_role
const guildActivityRole = new Map();

async function handleSetActivityRole(interaction) {
  const role = interaction.options.getRole('role', true);
  guildActivityRole.set(interaction.guildId, role.id);
  await interaction.reply({
    content: `✅ تم تحديد رتبة الفحص الافتراضية: ${role}`,
    ephemeral: true,
  });
}

async function handleActivityCheck(interaction) {
  if (!interaction.guild) return;

  const minutes = interaction.options.getInteger('minutes') ?? 60;
  const targetRole =
    interaction.options.getRole('role') ||
    (guildActivityRole.get(interaction.guildId)
      ? interaction.guild.roles.cache.get(guildActivityRole.get(interaction.guildId))
      : null);

  const durationMs = minutes * 60 * 1000;

  const embed = new EmbedBuilder()
    .setTitle('📋 Activity Check')
    .setDescription(
      `يا شباب، ده فحص تفاعل للسيرفر.\n` +
        (targetRole ? `الرتبة المستهدفة: ${targetRole}\n` : '') +
        `الكل يعمل رياكت ${CHECK_EMOJI} خلال **${minutes} دقيقة**، وإلا هيتم إرسال تنبيه في الخاص (وقد يترتب عليه الطرد).`
    )
    .setColor(0xb91c1c)
    .setTimestamp();

  await interaction.reply({
    content: `✅ بدأ الـ Activity Check لمدة **${minutes} دقيقة**.`,
    ephemeral: true,
  });

  const checkMessage = await interaction.channel.send({ embeds: [embed] });
  await checkMessage.react(CHECK_EMOJI);

  setTimeout(async () => {
    try {
      await interaction.guild.members.fetch();
      const fetchedMessage = await interaction.channel.messages.fetch(checkMessage.id);
      const reaction = fetchedMessage.reactions.cache.get(CHECK_EMOJI);

      const reactedUserIds = new Set();
      if (reaction) {
        const users = await reaction.users.fetch();
        for (const [id, user] of users) {
          if (!user.bot) reactedUserIds.add(id);
        }
      }

      const targets = interaction.guild.members.cache.filter((member) => {
        if (member.user.bot) return false;
        if (reactedUserIds.has(member.id)) return false;
        if (member.roles.cache.some((r) => IGNORED_ROLE_IDS.includes(r.id))) {
          return false;
        }
        if (targetRole && !member.roles.cache.has(targetRole.id)) {
          return false;
        }
        return true;
      });

      const failedDm = [];

      for (const [, member] of targets) {
        try {
          await member.send(
            `⚠️ تنبيه من سيرفر **${interaction.guild.name}**\n` +
              `مرحباً ${member.user.username}، لم تقم بالتفاعل (${CHECK_EMOJI}) على رسالة الـ **Activity Check**.\n` +
              `برجاء التفاعل فوراً في السيرفر لتجنب الطرد.`
          );
        } catch {
          failedDm.push(member.user.tag);
        }
        await new Promise((res) => setTimeout(res, 700));
      }

      let summary = `📊 انتهى الـ Activity Check.\n• عدد اللي معملوش رياكت: **${targets.size}**`;
      if (failedDm.length > 0) {
        summary += `\n• مقدرتش أبعتلهم خاص (قافلين الـ DMs): ${failedDm.slice(0, 15).join(', ')}`;
      }

      await interaction.channel.send(summary);
    } catch (err) {
      console.error('Activity Check Error:', err);
    }
  }, durationMs);
}

module.exports = {
  activityCheckCommand,
  handleSetActivityRole,
  handleActivityCheck,
};
