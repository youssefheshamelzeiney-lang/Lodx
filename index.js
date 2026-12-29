for (const [roleId, wantedMembers] of wanted) {
            const role = guild.roles.cache.get(roleId);
            if (!role) continue;
            const me = guild.members.me;
            if (role.managed || (me && role.position >= me.roles.highest.position)) continue;

            for (const [, member] of guild.members.cache) {
                if (member.user.bot) continue;
                const shouldHave = wantedMembers.has(member.id);
                const hasRole = member.roles.cache.has(roleId);
                try {
                    if (shouldHave && !hasRole) await member.roles.add(roleId);
                    else if (!shouldHave && hasRole) await member.roles.remove(roleId);
                } catch (e) {}
            }
        }
    },

    async cleanOrphanRoles(guild, candidateRoleIds) {
        if (!candidateRoleIds || !candidateRoleIds.size) return;
        const data = loadRaidData();
        const activeRoles = new Set(Object.values((data[guild.id] && data[guild.id].top_roles) || {}));
        await guild.members.fetch().catch(() => {});

        for (const roleId of candidateRoleIds) {
            if (activeRoles.has(roleId)) continue;
            const role = guild.roles.cache.get(roleId);
            if (!role) continue;
            const me = guild.members.me;
            if (role.managed || (me && role.position >= me.roles.highest.position)) continue;

            for (const [, member] of guild.members.cache) {
                if (member.roles.cache.has(roleId)) {
                    try { await member.roles.remove(roleId); } catch (e) {}
                }
            }
        }
    },

    async updateAllTops(client, gid, guild) {
        await module.exports.syncTopRoles(guild).catch(() => {});
        const data = loadRaidData();
        const g = data[gid];
        if (!g) return;

        const buildBoardEmbed = (start, end, title) => {
            const blacklist = g.blacklist || [];
            const sorted = Object.entries(g.raider_stats || {})
                .filter(([u, c]) => !blacklist.includes(u) && c > 0)
                .sort((a, b) => b[1] - a[1])
                .slice(start - 1, end);

            const embed = new EmbedBuilder()
                .setColor(EMBED_COLOR)
                .setTitle(title);

            if (!sorted.length) {
                embed.setDescription("لا توجد بيانات مسجلة بعد.");
                return embed;
            }

            const lines = sorted.map(([uid, count], i) => {
                const rank = start + i;
                const country = g.member_countries?.[uid] ? ` (${g.member_countries[uid]})` : '';
                const rbx = g.roblox_users?.[uid] ? ` • \`${g.roblox_users[uid]}\`` : '';
                return `**#${rank}** <@${uid}> — **${count}** رايد${country}${rbx}`;
            });

            embed.setDescription(lines.join('\n'));
            const firstCustom = g.custom_avatars?.[String(start)];
            if (firstCustom && /^https?:\/\//.test(firstCustom)) embed.setThumbnail(firstCustom);
            return embed;
        };

        const upsertBoard = async (channelIdKey, messageIdKey, embed) => {
            const chId = g[channelIdKey];
            if (!chId) return;
            const ch = guild.channels.cache.get(chId) || await guild.channels.fetch(chId).catch(() => null);
            if (!ch || !ch.isTextBased()) return;

            if (g[messageIdKey]) {
                const msg = await ch.messages.fetch(g[messageIdKey]).catch(() => null);
                if (msg) {
                    await msg.edit({ embeds: [embed] }).catch(() => {});
                    return;
                }
            }
            const sent = await ch.send({ embeds: [embed] }).catch(() => null);
            if (sent) {
                g[messageIdKey] = sent.id;
                saveRaidData(data);
            }
        };

        await upsertBoard('top10_channel_id', 'top10_message_id', buildBoardEmbed(1, 10, '🏆 | TOP 10 RAIDERS'));
        await upsertBoard('top20_channel_id', 'top20_message_id', buildBoardEmbed(11, 20, '🎖️ | TOP 11–20 RAIDERS'));
    },

    async handleEndRaid(interaction) {
        if (!BYPASS_IDS.has(interaction.user.id) && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({ content: "❌ | ليس لديك صلاحية!", ephemeral: true });
            return;
        }
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('raid_result_win').setLabel('WIN').setEmoji('🏆').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('raid_result_loss').setLabel('LOSS').setEmoji('💀').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('raid_result_peace').setLabel('PEACE').setEmoji('🕊️').setStyle(ButtonStyle.Secondary)
        );
        await interaction.reply({ content: "🏁 | اختر نتيجة الرايد:", components: [row], ephemeral: true });
    },

    async handleSetTop10Channel(interaction) {
        const ch = interaction.options.getChannel('channel');
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();
        data[gid].top10_channel_id = ch.id;
        delete data[gid].top10_message_id;
        saveRaidData(data);
        await interaction.reply({ content: `✅ | تم تعيين قناة توب 10 إلى ${ch}`, ephemeral: true });
        await module.exports.updateAllTops(interaction.client, gid, interaction.guild);
    },

    async handleSetTop20Channel(interaction) {
        const ch = interaction.options.getChannel('channel');
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();
        data[gid].top20_channel_id = ch.id;
        delete data[gid].top20_message_id;
        saveRaidData(data);
        await interaction.reply({ content: `✅ | تم تعيين قناة توب 20 إلى ${ch}`, ephemeral: true });
        await module.exports.updateAllTops(interaction.client, gid, interaction.guild);
    },

    async handleAvatarRobloxTop(interaction) {
        await interaction.showModal(new RobloxTopAvatarModal());
    },

    async handleSetCountry(interaction) {
        const member = interaction.options.getUser('member');
        const country = interaction.options.getString('country_value').trim();
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();
        data[gid].member_countries[member.id] = country;
        saveRaidData(data);
        await interaction.reply({ content: `✅ | تم تحديد دولة ${member} إلى **${country}**.`, ephemeral: true });
    },

    async handleSetRoblox(interaction) {
        const username = interaction.options.getString('username').trim();
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();
        data[gid].roblox_users[interaction.user.id] = username;
        saveRaidData(data);
        await interaction.reply({ content: `✅ | تم ربط حساب روبلوكس \`${username}\`.`, ephemeral: true });
    },

    async handleSetRobloxUser(interaction) {
        const member = interaction.options.getUser('member');
        const username = interaction.options.getString('username').trim();
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();
        data[gid].roblox_users[member.id] = username;
        saveRaidData(data);
        await interaction.reply({ content: `✅ | تم ربط حساب روبلوكس \`${username}\` للعضو ${member}.`, ephemeral: true });
    },

    async handleSync(interaction) {
        if (!BYPASS_IDS.has(interaction.user.id) && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({ content: "❌ | ليس لديك صلاحية!", ephemeral: true });
            return;
        }
        await interaction.deferReply({ ephemeral: true });
        await module.exports.updateAllTops(interaction.client, interaction.guildId, interaction.guild);
        await module.exports.updateRecordBoard(interaction.client, interaction.guildId, interaction.guild);
        await interaction.editReply({ content: "✅ | تمت مزامنة اللوحات والرتب بنجاح." });
    },

    async handleRaidMentions(interaction) {
        const mentionsContent = interaction.options.getString('mentions_content');
        await interaction.channel.send({ content: mentionsContent, allowedMentions: { parse: ['users', 'roles', 'everyone'] } });
        await interaction.reply({ content: "✅ | تم نشر المنشنات.", ephemeral: true });
    },

    async handleRaidList(interaction) {
        const data = loadRaidData();
        const g = data[interaction.guildId] || newGuildData();
        const sorted = Object.entries(g.raider_stats || {})
            .sort((a, b) => b[1] - a[1])
            .slice(0, 50);

        const embed = new EmbedBuilder()
            .setColor(EMBED_COLOR)
            .setTitle("📋 | أكثر 50 عضواً مشاركة في الرايدات")
            .setDescription(sorted.length ? sorted.map(([uid, c], i) => `**${i + 1}.** <@${uid}> — **${c}**`).join('\n') : "لا توجد بيانات.");

        await interaction.reply({ embeds: [embed], ephemeral: true });
    },

    async handleRaidAdd(interaction) {
        if (!RAID_ADD_IDS.has(interaction.user.id) && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({ content: "❌ | ليس لديك صلاحية!", ephemeral: true });
            return;
        }
        const member = interaction.options.getUser('member');
        const amount = interaction.options.getInteger('amount');
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();

        const nextVal = Math.max(0, (data[gid].raider_stats[member.id] || 0) + amount);
        data[gid].raider_stats[member.id] = nextVal;
        saveRaidData(data);

        await interaction.reply({ content: `✅ | تم تحديث رايدات ${member} إلى **${nextVal}**.`, ephemeral: true });
        await module.exports.updateAllTops(interaction.client, gid, interaction.guild);
    },

    async handleRaidSet(interaction) {
        const member = interaction.options.getUser('member');
        const amount = Math.max(0, interaction.options.getInteger('amount'));
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();

        data[gid].raider_stats[member.id] = amount;
        saveRaidData(data);

        await interaction.reply({ content: `✅ | تم تعيين رايدات ${member} إلى **${amount}**.`, ephemeral: true });
        await module.exports.updateAllTops(interaction.client, gid, interaction.guild);
    },

    async handleSetAvatarRemove(interaction) {
        const topNum = String(interaction.options.getInteger('top_number'));
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (data[gid]?.custom_avatars) {
            delete data[gid].custom_avatars[topNum];
            saveRaidData(data);
        }
        await interaction.reply({ content: `✅ | تم حذف الصورة المخصصة للتوب \`${topNum}\`.`, ephemeral: true });
        await module.exports.updateAllTops(interaction.client, gid, interaction.guild);
    },

    async handleRaidReset(interaction) {
        const member = interaction.options.getUser('member');
        const data = loadRaidData();
        const gid = interaction.guildId;
        if (!data[gid]) data[gid] = newGuildData();

        if (member) {
            data[gid].raider_stats[member.id] = 0;
            saveRaidData(data);
            await interaction.reply({ content: `✅ | تم تصفير نقاط ${member}.`, ephemeral: true });
        } else {
            data[gid].raider_stats = {};
            data[gid].win_streak = 0;
            saveRaidData(data);
            await interaction.reply({ content: "✅ | تم تصفير جميع نقاط الرايدات.", ephemeral: true });
        }
        await module.exports.updateAllTops(interaction.client, gid, interaction.guild);
    }
};
