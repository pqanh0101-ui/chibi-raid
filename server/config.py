"""Every tuning value for Chibi Raid lives here. The server sends the client-relevant
parts (characters, rarities, costs) to each client on login, so this is the single
source of truth."""

PORT = 8080
TICK_HZ = 20

# ---------------- Match flow ----------------
# No time limit: a match ends when the chosen boss dies (win) or when every player is down at once (lose).
COUNTDOWN = 6             # seconds after the first player presses "Vào trận"
RESULTS_TIME = 8          # seconds the results stay before the room resets
PICK_TIMEOUT = 15         # the match pauses while someone picks a level-up card; auto-pick after this
BOSS_SPAWN_RATE = 1.1     # while the boss is alive, normal mobs spawn this many times slower
# Boss down -> a treasure chest drops. Touch it (or wait) to open; results show a few seconds later.
VICTORY_TIME = 9.0        # max seconds between the boss dying and the results screen
CHEST_AUTO_OPEN = 4.0     # the chest opens by itself after this long if nobody touches it
CHEST_AFTER_OPEN = 3.5    # seconds of celebration after the chest opens
CHEST_BONUS = (1.0, 1.6)  # chest gold = boss reward gold x random in this range (per player)
CHEST_JACKPOT = 0.15      # chance of +1 extra gacha ticket in the chest
ARENA_W, ARENA_H = 2400, 1600

RESPAWN_TIME = 5.0
RESPAWN_INVULN = 2.0
DEATH_GOLD_LOSS = 0.20    # share of the gold picked up this match lost on death
PLAYER_RADIUS = 18
PICKUP_RADIUS = 34
MAGNET_RADIUS = 130

DASH = dict(time=0.16, mult=3.4, cd=2.2)

# ---------------- Characters ----------------
# attack.type: melee | proj ; each hero has two active skills: skill (L / Right-click) and skill2 (Q)
CHARACTERS = {
    "sword": dict(
        name="Kiếm Sĩ", hero="Mika", role="Cân bằng · Kiếm vũ",
        hp=120, speed=218, atk=19, crit=0.10, dash_cd=2.1,
        attack=dict(type="melee", name="Chém Vòng Cung", range=84, arc=125, cd=0.33, mult=1.0, knock=70),
        skill=dict(type="whirl", name="Lốc Kiếm", cd=7.5, dur=2.0, tick=0.2, radius=130, mult=0.9,
                   desc="Xoay tròn 2 giây, chém liên tục mọi kẻ địch xung quanh."),
        skill2=dict(type="nova_slash", name="Loạn Trảm Kiếm Vũ", cd=8, hits=6, radius=320, mult=1.45,
                    desc="Chớp nhoáng chém liên hoàn 6 nhát xuyên qua các mục tiêu gần, bất tử thoáng chốc."),
        desc="Chiến binh toàn diện, dễ chơi, kết hợp xoay kiếm và loạn trảm cực mãn nhãn."),
    "knight": dict(
        name="Hiệp Sĩ", hero="Bun", role="Đỡ đòn · Khống chế",
        hp=195, speed=188, atk=19, crit=0.06, dash_cd=2.4,
        attack=dict(type="melee", name="Đập Khiên", range=72, arc=110, cd=0.42, mult=1.1, knock=165),
        skill=dict(type="fortress", name="Thành Trì", cd=11, dur=3.5, reduce=0.55, taunt=480, mult=2.2, radius=120,
                   desc="Giảm 55% sát thương nhận 3.5s, khiêu khích quái & boss quanh mình."),
        skill2=dict(type="quake", name="Chấn Động", cd=8.5, radius=200, stun=2.0, mult=2.8, knock=260,
                    desc="Dậm đất cực mạnh, làm choáng 2s và hất văng quái quanh mình."),
        desc="Lá chắn thép của đội: trâu bò, hút quái và hất văng cực mạnh."),
    "archer": dict(
        name="Cung Thủ", hero="Lyn", role="Tầm xa · Thiên tiễn",
        hp=92, speed=234, atk=15, crit=0.14, dash_cd=1.9,
        attack=dict(type="proj", proj="arrow", name="Bắn Tên", cd=0.28, mult=1.0, speed=780, life=0.88, radius=8, pierce=1),
        skill=dict(type="spear_rain", name="Thiên Tiễn Trận", cd=8.5, count=7, radius=160, reach=480, mult=1.55, stun=0.8,
                   desc="Gọi 7 mũi thần tiễn khổng lồ rơi liên tiếp từ trời xuống vùng chỉ định."),
        skill2=dict(type="volley", name="Loạt Tên", cd=6, count=7, spread=0.85, speed=800, mult=1.35, life=0.85,
                    desc="Bắn quạt 7 mũi tên xuyên thủng đàn quái."),
        desc="Thả diều linh hoạt từ xa, dọn quái diện rộng bằng mưa thần tiễn."),
    "mage": dict(
        name="Pháp Sư", hero="Momo", role="Hố đen · Phép nổ",
        hp=85, speed=202, atk=25, crit=0.10, dash_cd=2.1,
        attack=dict(type="proj", proj="fire", name="Cầu Lửa", cd=0.48, mult=1.0, speed=500, life=1.05, radius=10, pierce=0, splash=72),
        skill=dict(type="vortex", name="Hố Đen Hư Không", cd=9, dur=2.6, tick=0.22, radius=185, pull=260, mult=0.75, reach=460,
                   desc="Tạo hố đen hút toàn bộ quái vào tâm và nghiền nát liên tục trong 2.6s."),
        skill2=dict(type="meteor", name="Thiên Thạch", cd=9.5, delay=0.75, radius=175, mult=5.5, reach=460,
                    desc="Gọi thiên thạch nổ cực mạnh sau 0.75 giây."),
        desc="Gom quái bằng Hố Đen rồi thả Thiên Thạch quét sạch chiến trường."),
    "assassin": dict(
        name="Sát Thủ", hero="Kuro", role="Chí mạng · Thuấn bộ",
        hp=88, speed=250, atk=10, crit=0.28, dash_cd=1.5,
        attack=dict(type="melee", name="Đâm Liên Hoàn", range=64, arc=85, cd=0.19, mult=1.0, knock=25),
        skill=dict(type="shadow", name="Ảnh Bộ", cd=5.5, dist=290, width=48, mult=3.2,
                   desc="Dịch chuyển xuyên qua quái, chí mạng toàn bộ kẻ trên đường."),
        skill2=dict(type="blink_nova", name="Thuấn Bộ Bùng Nổ", cd=7.5, reach=340, radius=145, mult=3.0,
                    desc="Thuấn bộ tới vị trí nhắm, kích nổ ảnh phân thân ở cả điểm đi lẫn điểm đến."),
        desc="Cực kỳ cơ động với 2 chiêu dịch chuyển, chí mạng cao, né đòn siêu đỉnh."),
    "priest": dict(
        name="Mục Sư", hero="Hana", role="Hỗ trợ · Hồi máu",
        hp=110, speed=212, atk=16, crit=0.08, dash_cd=2.1,
        attack=dict(type="proj", proj="orb", name="Hạt Sáng", cd=0.34, mult=1.0, speed=630, life=0.92, radius=9, pierce=0),
        skill=dict(type="holy", name="Ánh Thánh", cd=10, radius=250, heal=0.35, stun=1.6, mult=2.4,
                   desc="Hồi 35% máu đồng đội gần, gây choáng & sát thương quái."),
        skill2=dict(type="aegis", name="Khiên Thánh", cd=12, radius=260, dur=2.4,
                    desc="Ban khiên bất tử 2.4s và tăng tốc cho mình & đồng đội gần."),
        desc="Giữ cả đội sống sót, hồi máu và tạo khiên bất tử cực khỏe."),
    "gunner": dict(
        name="Xạ Thủ", hero="Rex", role="Bắn nhanh · Tháp pháo",
        hp=96, speed=222, atk=11, crit=0.14, dash_cd=2.0,
        attack=dict(type="proj", proj="bullet", name="Súng Đôi", cd=0.20, mult=1.0, speed=840, life=0.78, radius=6, pierce=0),
        skill=dict(type="gatling", name="Bão Đạn", cd=7.5, dur=1.4, tick=0.09, speed=880, mult=1.1,
                   desc="Xả liên thanh mưa đạn về hướng nhắm trong 1.4 giây."),
        skill2=dict(type="turret", name="Tháp Pháo Tự Động", cd=11, dur=8.5, fire_cd=0.35, range=420, mult=1.05,
                    desc="Đặt tháp pháo tự động khóa mục tiêu và bắn quái liên tục trong 8.5s."),
        desc="Tốc độ bắn cực cao, đặt tháp pháo giữ vị trí và xả đạn áp đảo."),
    "berserker": dict(
        name="Chiến Binh Rìu", hero="Toro", role="Cận chiến · Hút huyết",
        hp=155, speed=206, atk=25, crit=0.12, dash_cd=2.2,
        attack=dict(type="melee", name="Chém Rìu Lớn", range=94, arc=150, cd=0.48, mult=1.15, knock=120),
        skill=dict(type="leap", name="Nhảy Đập Đất", cd=7.5, dist=250, radius=160, mult=3.2, stun=1.2,
                   desc="Lao tới đập rìu cực mạnh, gây chấn động & choáng quái."),
        skill2=dict(type="drain", name="Huyết Mạch Cuồng Chiến", cd=10, radius=260, targets=5, mult=2.5, heal_ratio=0.35,
                    desc="Bắn xiềng huyết hút máu tối đa 5 quái xung quanh, hồi máu theo sát thương."),
        desc="Sát thương rìu cực rộng, vừa lao vào giao tranh vừa hút máu trụ cực lâu."),
    "cryo": dict(
        name="Pháp Sư Băng", hero="Yuki", role="Khống chế · Thời gian",
        hp=92, speed=210, atk=18, crit=0.10, dash_cd=2.1,
        attack=dict(type="proj", proj="ice_p", name="Thương Băng", cd=0.34, mult=1.0, speed=680, life=0.95, radius=8, pierce=1, slow=1.2),
        skill=dict(type="blizzard", name="Bão Tuyết", cd=8.5, dur=2.2, tick=0.2, radius=165, mult=0.68, reach=460,
                   desc="Gọi vùng bão tuyết làm chậm và đóng băng dần kẻ địch."),
        skill2=dict(type="chrono", name="Ngưng Đọng Thời Gian", cd=11, dur=3.2, radius=240, mult=2.6,
                    desc="Tạo kết giới ngưng đọng thời gian 3.2s, đóng băng quái bên trong rồi phát nổ."),
        desc="Bậc thầy khống chế: làm chậm, đóng băng và ngưng đọng cả đàn quái."),
}
HEAL_SCORE = 4.0   # score per HP healed on an ally (priest)
BLOCK_SCORE = 3.0  # score per HP blocked by the knight's Fortress

# ---------------- Monsters ----------------
MOBS = {
    "slime":  dict(hp=40,  speed=92,  dmg=8,  r=18, gold=1,  score=10, from_t=0),
    "goblin": dict(hp=72,  speed=128, dmg=12, r=18, gold=2,  score=20, from_t=12),
    "bat":    dict(hp=30,  speed=190, dmg=6,  r=14, gold=2,  score=15, from_t=25),
    "orc":    dict(hp=240, speed=84,  dmg=22, r=27, gold=7,  score=70, from_t=70),
}
MOB_WEIGHTS = {"slime": 5, "goblin": 4, "bat": 3, "orc": 1.4}
MOB_ATTACK_CD = 0.7
MAX_MOBS = 110
SPAWN_BASE = 0.9          # seconds between spawn waves at t=0 (solo)
SPAWN_MIN = 0.16
SPAWN_RAMP = 0.005        # interval shrinks this much per elapsed second
GROUP_GROWTH = 35         # every this many seconds, spawn groups get one monster bigger
GROUP_MAX = 7
SPAWN_PLAYER_FACTOR = 0.4
SPAWN_FIRST_DELAY = 2.5   # quiet seconds at the start of a match
WARMUP_TIME = 45          # spawns ramp from gentle to normal over this many seconds
WARMUP_SLOW = 2.2         # at t=0 the spawn interval is this many times longer
HP_TIME_SCALE = 0.42      # +42% mob hp per minute
HP_PLAYER_SCALE = 0.30    # +30% mob hp per extra player
DMG_TIME_SCALE = 0.22     # +22% mob damage per minute
HEART_DROP = 0.04
HEART_HEAL = 0.25         # share of max hp

# Shared boss attack shapes. Damage values are multipliers of each boss's own `dmg`.
BOSS = dict(
    player_scale=0.75,              # +75% boss HP per extra player
    score=600, kill_bonus=1500,     # everyone gets `score`, the last hit gets `kill_bonus` too
    gold=120, rage_at=0.5,
    slam=dict(radius=140, delay=1.0, dmg=1.8),
    bounce=dict(hops=2, radius=125, delay=0.75, dmg=1.5),
    puddle=dict(count=3, radius=90, dur=6.0, tick=0.45, dmg=0.45),
    charge=dict(len=560, width=96, delay=0.85, time=0.45, dmg=1.6),
    axe=dict(count=5, spread=0.95, speed=360, dmg=0.9, life=2.2),
    bomb=dict(count=4, radius=115, delay=1.05, dmg=1.6, shards=6),
    ring=dict(count=14, speed=300, dmg=0.7, life=3.0),
    breath=dict(time=1.8, every=0.12, spread=0.55, speed=360, dmg=0.6, life=1.8),
    barrage=dict(count=5, radius=110, delay=1.1, dmg=1.5),
    spiral=dict(time=2.2, every=0.07, speed=260, dmg=0.55, arms=3, life=3.2),
    laser=dict(beams=4, len=900, width=54, delay=1.05, dmg=1.9),
    summon=dict(count=6),
)
# The five boss levels. Beat level N to unlock level N+1.
# Each boss has its own distinct attack kit.
BOSSES = [
    dict(key="slime",   name="Vua Slime",         diff="Dễ",       color="#51cf66", r=62, speed=70,  dmg=16, hp=1800,
         spawn_at=120, attack_every=2.8, attacks=dict(bounce=3, puddle=2.2, summon=1.5), summon="slime",
         mob_hp=0.75, mob_dmg=0.70, spawn=0.8, reward=(150, 1)),
    dict(key="goblin",  name="Tù Trưởng Goblin",  diff="Thường",   color="#94d82d", r=58, speed=98,  dmg=22, hp=3400,
         spawn_at=120, attack_every=2.4, attacks=dict(charge=3, axe=2.8, summon=1.5), summon="goblin",
         mob_hp=0.95, mob_dmg=0.90, spawn=1.0, reward=(250, 1)),
    dict(key="pumpkin", name="Quỷ Vương Bí Ngô",   diff="Khó",      color="#ff922b", r=68, speed=80,  dmg=28, hp=5400,
         spawn_at=120, attack_every=2.2, attacks=dict(bomb=3, ring=2.2, charge=1.6), summon="goblin",
         mob_hp=1.20, mob_dmg=1.10, spawn=1.1, reward=(400, 2)),
    dict(key="dragon",  name="Rồng Băng",         diff="Ác Mộng",  color="#74c0fc", r=72, speed=90,  dmg=34, hp=8200,
         spawn_at=120, attack_every=2.0, attacks=dict(breath=3, barrage=2.5, spiral=1.5), summon="bat",
         mob_hp=1.50, mob_dmg=1.30, spawn=1.2, reward=(650, 3)),
    dict(key="demon",   name="Ma Vương Hỗn Mang",  diff="Địa Ngục", color="#be4bdb", r=74, speed=98,  dmg=42, hp=12000,
         spawn_at=120, attack_every=1.85, attacks=dict(laser=3, barrage=2.2, spiral=2.2, summon=1.2), summon="orc",
         mob_hp=1.85, mob_dmg=1.55, spawn=1.3, reward=(1000, 5)),
    # ---- 5 màn Boss Siêu Khó (Cấp 6 -> 10) ----
    dict(key="lava",    name="Cự Thần Dung Nham",  diff="Siêu Khó", color="#ff5d1f", r=78, speed=94,  dmg=50, hp=18000,
         spawn_at=120, attack_every=1.75, attacks=dict(bomb=3, puddle=2.4, bounce=2.4, barrage=2), summon="orc",
         mob_hp=2.30, mob_dmg=1.80, spawn=1.4, reward=(1500, 6)),
    dict(key="thunder", name="Lôi Đế Thiên Lôi",   diff="Tận Thế",  color="#339af0", r=76, speed=112, dmg=58, hp=26000,
         spawn_at=120, attack_every=1.60, attacks=dict(laser=3.2, charge=2.8, ring=2.5, spiral=2), summon="bat",
         mob_hp=2.80, mob_dmg=2.05, spawn=1.5, reward=(2200, 8)),
    dict(key="void",    name="Hư Không Nuốt Chửng", diff="Huyền Thoại", color="#7048e8", r=82, speed=104, dmg=68, hp=38000,
         spawn_at=120, attack_every=1.50, attacks=dict(spiral=3, bomb=2.5, laser=2.5, summon=1.8), summon="orc",
         mob_hp=3.40, mob_dmg=2.30, spawn=1.6, reward=(3200, 10)),
    dict(key="seraph",  name="Thiên Sứ Sa Ngã",    diff="Thần Thoại", color="#ffd43b", r=80, speed=116, dmg=78, hp=54000,
         spawn_at=120, attack_every=1.40, attacks=dict(laser=3.5, barrage=3, ring=2.5, breath=2.2), summon="orc",
         mob_hp=4.10, mob_dmg=2.60, spawn=1.7, reward=(4800, 14)),
    dict(key="cosmos",  name="Chúa Tể Vũ Trụ",     diff="VÔ CỰC",   color="#ff4f8b", r=88, speed=120, dmg=90, hp=78000,
         spawn_at=120, attack_every=1.30, attacks=dict(laser=3.5, spiral=3, barrage=2.8, bomb=2.5, charge=2, summon=1.5), summon="orc",
         mob_hp=5.00, mob_dmg=2.95, spawn=1.8, reward=(8000, 20)),
    # ---- 5 màn Boss Siêu Khó Mới (Cấp 11 -> 15) ----
    dict(key="eclipse", name="Ác Long Nhật Thực",  diff="Siêu Việt", color="#e03131", r=90, speed=124, dmg=105, hp=115000,
         spawn_at=120, attack_every=1.22, attacks=dict(breath=3.2, laser=3.2, spiral=2.8, charge=2.5, summon=1.6), summon="orc",
         mob_hp=6.20, mob_dmg=3.30, spawn=1.9, reward=(11000, 24)),
    dict(key="kronos",  name="Thần Thời Gian",     diff="Vĩnh Hằng", color="#3bc9db", r=86, speed=128, dmg=122, hp=165000,
         spawn_at=120, attack_every=1.15, attacks=dict(laser=3.6, ring=3.0, barrage=3.0, spiral=2.8, summon=1.4), summon="bat",
         mob_hp=7.60, mob_dmg=3.70, spawn=2.0, reward=(15000, 30)),
    dict(key="abyss",   name="Bá Chủ Vực Thẳm",    diff="Tuyệt Diệt", color="#862e9c", r=92, speed=122, dmg=142, hp=235000,
         spawn_at=120, attack_every=1.10, attacks=dict(bomb=3.4, puddle=2.8, spiral=3.2, laser=3.2, summon=1.8), summon="orc",
         mob_hp=9.20, mob_dmg=4.15, spawn=2.1, reward=(20000, 38)),
    dict(key="nemesis", name="Chiến Thần Phán Quyết", diff="Chí Tôn", color="#fcc419", r=88, speed=134, dmg=165, hp=330000,
         spawn_at=120, attack_every=1.05, attacks=dict(charge=3.4, axe=3.2, laser=3.6, barrage=3.2, bounce=2.6), summon="orc",
         mob_hp=11.0, mob_dmg=4.60, spawn=2.2, reward=(28000, 48)),
    dict(key="omega",   name="Thực Thể Omega",     diff="SÁNG THẾ", color="#00f5d4", r=96, speed=138, dmg=195, hp=460000,
         spawn_at=120, attack_every=0.98, attacks=dict(laser=3.8, spiral=3.5, barrage=3.2, bomb=3.0, breath=2.8, charge=2.4, summon=1.8), summon="orc",
         mob_hp=13.5, mob_dmg=5.20, spawn=2.3, reward=(45000, 65)),
    # ---- 5 Màn Boss Siêu Mạnh Tối Thượng (Cấp 16 -> 20) ----
    dict(key="astral",   name="Thần Rồng Tinh Tú",  diff="HỖN NGUYÊN", color="#4dabf7", r=94, speed=140, dmg=235, hp=680000,
         spawn_at=120, attack_every=0.94, attacks=dict(breath=3.6, laser=3.6, spiral=3.4, charge=2.8, summon=1.8), summon="orc",
         mob_hp=16.5, mob_dmg=5.90, spawn=2.4, reward=(60000, 80)),
    dict(key="valkyrie", name="Nữ Thần Hủy Diệt",   diff="THIÊN ĐẾ",   color="#ff6b6b", r=92, speed=146, dmg=280, hp=980000,
         spawn_at=120, attack_every=0.90, attacks=dict(laser=4.0, barrage=3.5, axe=3.2, charge=3.0, ring=2.8), summon="bat",
         mob_hp=20.0, mob_dmg=6.70, spawn=2.5, reward=(80000, 100)),
    dict(key="titan_x",  name="Cự Thần Sáng Thế",   diff="THÁI CỔ",    color="#ffd43b", r=100, speed=132, dmg=335, hp=1400000,
         spawn_at=120, attack_every=0.88, attacks=dict(bomb=3.8, bounce=3.2, puddle=3.0, laser=3.6, barrage=3.2, summon=2.0), summon="orc",
         mob_hp=24.0, mob_dmg=7.60, spawn=2.6, reward=(110000, 125)),
    dict(key="null",     name="Hư Không Tuyệt Đối", diff="VÔ THƯỢNG",  color="#be4bdb", r=98, speed=148, dmg=400, hp=2000000,
         spawn_at=120, attack_every=0.84, attacks=dict(spiral=4.0, laser=4.0, bomb=3.5, ring=3.2, summon=2.0), summon="orc",
         mob_hp=29.0, mob_dmg=8.60, spawn=2.7, reward=(150000, 155)),
    dict(key="eternity", name="Đấng Vĩnh Hằng",     diff="CHÍ CAO",    color="#00f5d4", r=104, speed=152, dmg=480, hp=3000000,
         spawn_at=120, attack_every=0.80, attacks=dict(laser=4.2, spiral=4.0, barrage=3.8, bomb=3.5, breath=3.2, charge=3.0, summon=2.2), summon="orc",
         mob_hp=36.0, mob_dmg=9.80, spawn=2.8, reward=(220000, 200)),
    # ---- 5 Màn Đặc Biệt (Cơ chế chơi riêng — Mở sẵn!) ----
    dict(key="lava",    name="Mưa Thiên Thạch",    diff="★ ĐẶC BIỆT", color="#ff5d1f", r=78, speed=96,  dmg=42, hp=14000,
         spawn_at=75, attack_every=1.8, attacks=dict(bomb=3, barrage=2.5, bounce=2), summon="orc",
         mob_hp=1.6, mob_dmg=1.3, spawn=1.2, reward=(2200, 6), special="meteor",
         specialDesc="☄️ Thiên thạch rơi liên tục khắp bản đồ, nổ gây sát thương cho CẢ bạn lẫn quái & Boss!"),
    dict(key="thunder", name="Siêu Tốc Cuồng Loạn", diff="★ ĐẶC BIỆT", color="#3bc9db", r=76, speed=145, dmg=38, hp=18000,
         spawn_at=60, attack_every=1.2, attacks=dict(charge=3, ring=2.8, laser=2.5), summon="bat",
         mob_hp=1.5, mob_dmg=1.25, spawn=1.8, reward=(2600, 7), special="turbo",
         specialDesc="⚡ Hồi chiêu -50%, tốc chạy +35%, tốc đánh +40% — nhưng quái & Boss cũng siêu tốc!"),
    dict(key="demon",   name="Song Trùm Hủy Diệt", diff="★ ĐẶC BIỆT", color="#be4bdb", r=74, speed=102, dmg=44, hp=11000,
         spawn_at=45, attack_every=1.9, attacks=dict(laser=2.8, spiral=2.5, barrage=2.2), summon="orc",
         mob_hp=1.5, mob_dmg=1.3, spawn=1.25, reward=(3500, 9), special="twin",
         specialDesc="👯 2 Con Boss xuất hiện CÙNG LÚC ở giây 45 — phải hạ gục cả hai mới chiến thắng!"),
    dict(key="seraph",  name="Nhất Kích Tất Sát",  diff="★ ĐẶC BIỆT", color="#ff2d55", r=80, speed=115, dmg=55, hp=24000,
         spawn_at=60, attack_every=1.65, attacks=dict(laser=3.2, breath=2.6, ring=2.4), summon="goblin",
         mob_hp=1.8, mob_dmg=1.6, spawn=1.3, reward=(3800, 10), special="glass",
         specialDesc="💀 Công bạn ×3 nhưng máu chỉ còn 40%, quái & Boss gây ×2 sát thương — né hoặc chết!"),
    dict(key="cosmos",  name="Kho Báu Vô Tận",     diff="★ ĐẶC BIỆT", color="#ffd43b", r=84, speed=100, dmg=34, hp=16000,
         spawn_at=60, attack_every=1.9, attacks=dict(ring=3, bounce=2.5, summon=2.2), summon="slime",
         mob_hp=1.3, mob_dmg=1.1, spawn=1.5, reward=(6000, 8), special="goldrush",
         specialDesc="💰 Vàng rơi ×4, xuất hiện Vòng May Mắn (+50% công & rải xu vàng liên tục)!"),
]

import os as _os
if _os.environ.get("CR_FAST"):          # developer test mode: boss appears at once and dies fast
    for _b in BOSSES:
        _b["spawn_at"], _b["hp"], _b["dmg"] = 2, 150, 1
# ---------------- In-match levels & upgrades ----------------
XP = {"slime": 1, "goblin": 2, "bat": 2, "orc": 6, "boss": 40}
XP_SHARE = 0.25           # (unused since XP drops as gems) kept for tuning experiments
XP_SHARE_RANGE = 600
XP_MAGNET = 75            # XP gems fly to you inside this radius (Nam Châm upgrade widens it)
GEM_LIFE = 90             # seconds an XP gem stays on the ground
MAX_GEMS = 160            # past this, new XP merges into existing gems
MAGNET_CORE_DROP = 0.012  # chance a monster drops a magnet core (pulls every gem & coin to you)
MAGNET_CORE_PULL = 900    # px/s
XP_FIRST = 6              # XP for level 2
XP_STEP = 6               # each further level needs this much more
LEVEL_HEAL = 0.2          # heal this share of max HP on level up
# kind: stat | skill. max = how many times it can be picked.
UPGRADES = {
    "dmg":    dict(kind="stat",  name="Sức Mạnh",     max=5, color="#ff6b6b", desc="+15% sát thương"),
    "aspd":   dict(kind="stat",  name="Cuồng Nộ",      max=5, color="#ff922b", desc="+15% tốc đánh"),
    "hp":     dict(kind="stat",  name="Thân Thép",     max=5, color="#51cf66", desc="+14% máu tối đa, hồi 20% máu"),
    "spd":    dict(kind="stat",  name="Gió Lốc",       max=3, color="#63e6be", desc="+10% tốc chạy"),
    "crit":   dict(kind="stat",  name="Mắt Ưng",       max=4, color="#ffd43b", desc="+8% chí mạng"),
    "cdr":    dict(kind="stat",  name="Thiền Định",    max=3, color="#74c0fc", desc="-12% hồi chiêu & lướt"),
    "regen":  dict(kind="stat",  name="Hồi Phục",      max=3, color="#8ce99a", desc="Hồi 1.5% máu mỗi giây"),
    "steal":  dict(kind="stat",  name="Hút Máu",       max=3, color="#e64980", desc="Hồi máu bằng 3% sát thương gây ra"),
    "magnet": dict(kind="stat",  name="Nam Châm",      max=3, color="#fcc419", desc="+60% phạm vi hút vàng & kinh nghiệm, +15% vàng"),
    "orbit":  dict(kind="skill", name="Cầu Lửa Xoay",  max=3, color="#ff8a3d", desc="Quả cầu lửa xoay quanh người, đốt quái chạm vào (+1 quả mỗi cấp)"),
    "zap":    dict(kind="skill", name="Sấm Sét",       max=3, color="#4dabf7", desc="Tự động giáng sét xuống quái gần (nhanh hơn, nhiều tia hơn mỗi cấp)"),
    "nova":   dict(kind="skill", name="Băng Giá",       max=3, color="#a5d8ff", desc="Mỗi 4 giây nổ băng quanh người, làm chậm quái 50%"),
    "double": dict(kind="skill", name="Đòn Đôi",        max=3, color="#cc5de8", desc="25/40/55% cơ hội đánh thêm một đòn miễn phí"),
    "thorns": dict(kind="skill", name="Gai Nhọn",      max=3, color="#94d82d", desc="Khi bị đánh, phản sát thương lên quái xung quanh"),
    "blade":  dict(kind="skill", name="Kiếm Khí",      max=3, color="#3bc9db", desc="Tự động bắn sóng kiếm xuyên quái (1/2/3 luồng mỗi cấp)"),
    "boom":   dict(kind="skill", name="Phi Tiêu",      max=3, color="#f783ac", desc="Ném phi tiêu xoay bay ra rồi quay về, chém cả hai chiều"),
    "star":   dict(kind="skill", name="Sao Băng",      max=3, color="#ff922b", desc="Định kỳ gọi sao băng nổ vào đám quái gần bạn"),
    "poison": dict(kind="skill", name="Khí Độc",       max=3, color="#40c057", desc="Để lại vệt khí độc sau lưng khi di chuyển, đốt & làm chậm quái"),
    "shield": dict(kind="skill", name="Khiên Ánh Sáng", max=3, color="#ffd43b", desc="Tự tạo khiên chặn 1 đòn hoàn toàn (hồi mỗi 12/9/6 giây)"),
    "revive": dict(kind="skill", name="Phượng Hoàng",   max=1, color="#ffa94d", desc="Khi gục, hồi sinh ngay tại chỗ với 50% máu (1 lần)"),
    "blackhole":  dict(kind="skill", name="Hố Đen Mini",    max=3, color="#7048e8", desc="Định kỳ mở hố đen hút quái gần vào tâm và nghiền nát"),
    "autobeam":   dict(kind="skill", name="Tia Laser",      max=3, color="#be4bdb", desc="Tự động bắn 1/2/3 tia laser xuyên thấu về phía quái gần nhất"),
    "drone":      dict(kind="skill", name="Tinh Tháp",      max=3, color="#3bc9db", desc="Định kỳ triệu hồi tháp pháo tự động xả đạn hỗ trợ chiến đấu"),
    "vamp":       dict(kind="skill", name="Xiềng Huyết",    max=3, color="#e64980", desc="Tự động bắn xiềng hút máu 2/3/4 quái xung quanh và hồi máu"),
    "skyspear":   dict(kind="skill", name="Thiên Thương",   max=3, color="#ffd43b", desc="Định kỳ giáng 2/3/4 cột thần thương từ trời xuống gây choáng"),
    "shockwave":  dict(kind="skill", name="Sóng Xung Kích", max=3, color="#ff6b6b", desc="Định kỳ phát nổ sóng xung kích đẩy lùi & thiêu đốt quái gần"),
    "chain_crit": dict(kind="skill", name="Ảnh Trảm",       max=3, color="#f59f00", desc="Tự động phóng chuỗi kiếm chớp 3/4/5 nhát chí mạng liên hoàn"),
    "timestop":   dict(kind="skill", name="Ngưng Đọng",     max=3, color="#4dabf7", desc="Định kỳ tạo kết giới đóng băng quái quanh bạn rồi phát nổ"),
    "gold":   dict(kind="stat",  name="Túi Vàng",      max=99, color="#fab005", desc="+25 vàng ngay lập tức", filler=True),
}
ORBIT = dict(radius=80, speed=3.2, hit_r=20, mult=0.7, hit_cd=0.45)
ZAP = dict(every=[2.4, 1.9, 1.4], count=[1, 2, 3], range=460, mult=2.6)
NOVA = dict(every=4.0, radius=[150, 185, 220], mult=[1.3, 1.8, 2.3], slow=2.0)
DOUBLE_CHANCE = [0.25, 0.40, 0.55]
THORNS = dict(radius=105, mult=[1.5, 2.5, 3.5], cd=0.3)
BLADE = dict(every=[2.6, 2.1, 1.6], count=[1, 2, 3], speed=620, mult=1.6, life=1.0)
BOOMERANG = dict(every=[2.8, 2.3, 1.8], count=[1, 2, 3], speed=520, mult=1.4, life=1.4)
STAR = dict(every=[3.2, 2.5, 1.9], count=[1, 2, 3], radius=95, delay=0.55, mult=2.4)
POISON = dict(every=0.55, dur=[3.2, 4.0, 4.8], radius=[58, 70, 82], tick=0.4, mult=[0.55, 0.85, 1.2])
SHIELD_CD = [12.0, 9.0, 6.0]
UP_BLACKHOLE = dict(every=[6.5, 5.2, 4.0], dur=[2.0, 2.4, 2.8], radius=[125, 150, 175], pull=210, mult=[0.55, 0.72, 0.90])
UP_AUTOBEAM = dict(every=[4.0, 3.2, 2.4], beams=[1, 2, 3], len=520, width=42, mult=[2.6, 3.0, 3.4])
UP_DRONE = dict(every=[10.0, 8.5, 7.0], dur=[5.5, 6.5, 7.5], fire_cd=[0.42, 0.34, 0.26], range=400, mult=[0.85, 1.0, 1.15])
UP_VAMP = dict(every=[5.0, 4.0, 3.2], radius=240, targets=[2, 3, 4], mult=[1.8, 2.2, 2.6], heal_ratio=0.25)
UP_SKYSPEAR = dict(every=[4.2, 3.4, 2.6], count=[2, 3, 4], radius=145, mult=[1.6, 1.9, 2.2], stun=0.65)
UP_SHOCKWAVE = dict(every=[4.5, 3.6, 2.8], radius=[140, 170, 200], mult=[1.8, 2.3, 2.8], knock=220)
UP_CHAINCRIT = dict(every=[5.5, 4.4, 3.4], hits=[3, 4, 5], radius=300, mult=[1.4, 1.6, 1.85])
UP_TIMESTOP = dict(every=[9.5, 8.0, 6.5], dur=[1.8, 2.2, 2.6], radius=[165, 195, 225], mult=[2.0, 2.5, 3.0])

# Survivor.io-style Skill + Passive -> Red Weapon Evolution (Đột Phá Vũ Khí Đỏ!)
EVO_RECIPES = {
    "orbit":     ("spd",    "Vòng Lửa Phượng Hoàng", "Cầu lửa xoay siêu tốc không ngừng & rộng gấp đôi"),
    "zap":       ("cdr",    "Thiên Lôi Tận Thế",     "Liên tục giáng 6 tia sét chí mạng xuống quái gần"),
    "blade":     ("dmg",    "Vô Cực Kiếm Khí",       "Bắn 5 luồng kiếm khí khổng lồ xuyên thấu toàn bộ"),
    "boom":      ("crit",   "Phi Tiêu Tử Thần",      "Ném 5 phi tiêu chí mạng 100% xoay liên hoàn"),
    "blackhole": ("magnet", "Siêu Hố Đen Vũ Trụ",    "Mở hố đen khổng lồ hút & nghiền nát cả bản đồ"),
    "drone":     ("aspd",   "Pháo Đài Tự Động MK-II","Triệu hồi tháp pháo xả đạn liên thanh cực nhanh"),
    "vamp":      ("steal",  "Huyết Đế Thôn Thiên",   "Hút máu 7 mục tiêu cùng lúc & hồi cực nhiều máu"),
    "nova":      ("hp",     "Kỷ Băng Hà Vĩnh Cửu",   "Nổ băng diện rộng liên tục đóng băng đàn quái"),
}

# ---------------- Battle Pets (8 Thú Cưng Đồng Hành) ----------------
PETS = {
    "dog":     dict(name="Cún Vàng",        icon="🐶", color="#ffd43b", cost=500,   atk=0.8,  cd=2.4, kind="gold",  desc="+25% vàng nhặt được & bắn đạn vàng."),
    "icecat":  dict(name="Mèo Băng",        icon="🐱", color="#74c0fc", cost=1500,  atk=1.1,  cd=2.3, kind="ice",   desc="Bắn mảnh băng làm chậm quái mỗi 2.3s."),
    "firedrg": dict(name="Rồng Lửa Nhí",    icon="🐲", color="#ff6b6b", cost=3000,  atk=1.5,  cd=2.1, kind="fire",  desc="Phun cầu lửa nổ lan vào đám quái mỗi 2.1s."),
    "healbun": dict(name="Thỏ Hồi Máu",     icon="🐰", color="#69db7c", cost=4000,  atk=0.9,  cd=4.0, kind="heal",  desc="Hồi 4% máu tối đa cho bạn mỗi 4 giây."),
    "zapowl":  dict(name="Cú Sấm Sét",      icon="🦉", color="#4dabf7", cost=5000,  atk=2.0,  cd=1.9, kind="zap",   desc="Giáng sét trực tiếp xuống quái gần mỗi 1.9s."),
    "voidfox": dict(name="Cáo Hư Không",    icon="🦊", color="#cc5de8", cost=8000,  atk=1.7,  cd=1.8, kind="homing",desc="+12% chí mạng & phóng đạn tầm nhiệt."),
    "phoenix": dict(name="Phượng Hoàng Nhí",icon="🦅", color="#ff922b", cost=15000, atk=2.2,  cd=1.7, kind="tri",   desc="Bắn 3 cầu lửa nổ lan + hồi 2% máu mỗi đợt."),
    "unicorn": dict(name="Kỳ Lân Vũ Trụ",   icon="🦄", color="#00f5d4", cost=30000, atk=3.0,  cd=1.6, kind="laser", desc="Bắn tia laser xuyên quái + tăng 15% Công & Máu!"),
}

# ---------------- Permanent Talents (Bảng Thiên Phú Vĩnh Viễn) ----------------
TALENTS = {
    "atk":  dict(name="Chiến Lực",  icon="⚔️", max=10, base=400, step=350, val=5,  desc="+5% Sát thương vĩnh viễn / cấp"),
    "hp":   dict(name="Sinh Mệnh",  icon="❤️", max=10, base=400, step=350, val=6,  desc="+6% Máu tối đa vĩnh viễn / cấp"),
    "spd":  dict(name="Thần Tốc",   icon="👟", max=10, base=350, step=300, val=3,  desc="+3% Tốc chạy vĩnh viễn / cấp"),
    "crit": dict(name="Sát Thủ",    icon="💥", max=10, base=450, step=400, val=2,  desc="+2% Chí mạng vĩnh viễn / cấp"),
    "gold": dict(name="Tài Phú",    icon="💰", max=10, base=400, step=350, val=10, desc="+10% Vàng nhặt được vĩnh viễn / cấp"),
    "xp":   dict(name="Học Giả",    icon="📘", max=10, base=450, step=400, val=8,  desc="+8% Kinh nghiệm trong trận / cấp"),
}

# ---------------- Quests & Giftcodes ----------------
QUESTS = [
    dict(id="q_k50",   stat="kills",   goal=50,  name="Diệt 50 quái vật",       gold=1000, tickets=2),
    dict(id="q_k300",  stat="kills",   goal=300, name="Diệt 300 quái vật",      gold=4000, tickets=6),
    dict(id="q_m3",    stat="matches", goal=3,   name="Hoàn thành 3 trận đấu",  gold=2000, tickets=4),
    dict(id="q_b3",    stat="bosses",  goal=3,   name="Hạ gục 3 con Boss",      gold=3500, tickets=5),
    dict(id="q_g10",   stat="pulls",   goal=10,  name="Quay Gacha 10 lần",      gold=2500, tickets=5),
    dict(id="q_lv15",  stat="bestLvl", goal=15,  name="Đạt Cấp 15 trong trận",  gold=3000, tickets=5),
]
GIFTCODES = {
    "CHIBIRAID": (5000,  5,  "Quà chào mừng Chibi Raid!"),
    "VIP2026":   (15000, 10, "Quà VIP 2026 cực khủng!"),
    "THANTUONG": (10000, 10, "Quà Triệu Hồi Thần Tướng!"),
    "SURVIVOR":  (8000,  8,  "Quà Chiến Binh Sinh Tồn!"),
}

# ---------------- Cinematics ----------------
BOSS_INTRO_TIME = 3.2     # the match freezes while the camera shows the boss arriving
BOSS_DOWN_TIME = 1.8      # slow motion after the boss dies
BOSS_DOWN_SLOWMO = 0.3

# ---------------- Rewards & leaderboard ----------------
PLACE_REWARDS = [(300, 2), (200, 1), (120, 1)]   # (gold, tickets) for top 1/2/3, needs >= 2 players
SOLO_REWARD = (80, 0)
SCORE_TO_GOLD = 1 / 250                         # bonus gold per score point
RECORD_TICKET = 1                               # entering the all-time top 10 gives a ticket
LEADERBOARD_SIZE = 10

# ---------------- Gacha ----------------
START_GOLD = 500000
START_TICKETS = 3
GACHA_COST_1 = 100
GACHA_COST_10 = 900
PITY_LEGEND = 60          # a Legendary-or-better is guaranteed within this many pulls
TEN_PULL_MIN_RARITY = 2   # a 10-pull always contains at least one Epic

RARITIES = [
    dict(name="Thường",      color="#a7b1bf", weight=58,  main=(4, 8),     subs=0, salvage=10),
    dict(name="Hiếm",        color="#4fa8ff", weight=27,  main=(12, 20),   subs=0, salvage=30),
    dict(name="Sử Thi",      color="#b46bff", weight=10.5, main=(28, 40),  subs=1, salvage=90),
    dict(name="Huyền Thoại", color="#ffb52e", weight=3.7, main=(55, 75),   subs=2, salvage=300),
    dict(name="Thần Thoại",  color="#ff4f8b", weight=0.8, main=(100, 140), subs=3, salvage=1000),
]
SUBSTATS = {  # (min, max) percent per roll
    "crit": dict(name="Chí mạng", range=(3, 8)),
    "spd":  dict(name="Tốc chạy", range=(3, 7)),
    "cdr":  dict(name="Giảm hồi chiêu", range=(4, 9)),
    "gold": dict(name="Nhặt vàng", range=(8, 20)),
}
GEAR_SLOTS = {
    "weapon": dict(name="Vũ Khí",     stat="atk",  statName="Công",           scale=1.0),
    "armor":  dict(name="Giáp",       stat="hp",   statName="Máu",            scale=0.55),
    "helmet": dict(name="Mũ",         stat="hp",   statName="Máu",            scale=0.40),
    "boots":  dict(name="Giày",       stat="spd",  statName="Tốc chạy",       scale=0.22),
    "ring":   dict(name="Nhẫn",       stat="crit", statName="Chí mạng",       scale=0.22),
    "amulet": dict(name="Dây Chuyền", stat="cdr",  statName="Giảm hồi chiêu", scale=0.18),
}
ITEM_NAMES = {
    "weapon": [
        ["Gậy Gỗ", "Dao Đồng", "Cành Liễu"],
        ["Lưỡi Bạc", "Nanh Sói", "Gió Lam"],
        ["Hồng Ngọc Kiếm", "Ánh Trăng", "Lôi Phong"],
        ["Long Nha", "Phượng Hoàng Hỏa", "Thiên Băng"],
        ["Hỗn Mang Thần Khí", "Tinh Hà Vĩnh Cửu", "Nhật Nguyệt Thần Binh"],
    ],
    "armor": [
        ["Áo Vải", "Áo Bông", "Giáp Da"],
        ["Giáp Xích", "Áo Choàng Lam", "Giáp Gỗ Sồi"],
        ["Giáp Hồng Ngọc", "Áo Choàng Sao", "Giáp Lôi Vân"],
        ["Long Lân Giáp", "Hộ Phù Phượng", "Băng Tâm Giáp"],
        ["Hỗn Mang Thần Giáp", "Áo Choàng Tinh Hà", "Thánh Y Nhật Nguyệt"],
    ],
    "helmet": [
        ["Mũ Rơm", "Khăn Vải", "Mũ Da"],
        ["Mũ Sắt", "Mũ Thợ Săn", "Vòng Bạc"],
        ["Mũ Hồng Ngọc", "Mũ Lôi Điện", "Vương Miện Sao"],
        ["Mũ Long Lân", "Vương Miện Phượng", "Mũ Băng Tinh"],
        ["Thần Miện Hỗn Mang", "Mũ Tinh Hà", "Thánh Miện Thái Dương"],
    ],
    "boots": [
        ["Dép Cỏ", "Giày Vải", "Ủng Da"],
        ["Giày Gió", "Ủng Sắt", "Giày Rừng Xanh"],
        ["Giày Lôi Phong", "Hài Ánh Trăng", "Giày Hồng Ngọc"],
        ["Giày Long Tốc", "Hài Phượng Vũ", "Ủng Băng Phong"],
        ["Thần Hài Tinh Hà", "Giày Hỗn Mang", "Hài Nhật Nguyệt"],
    ],
    "ring": [
        ["Nhẫn Đồng", "Nhẫn Gỗ", "Nhẫn Đá"],
        ["Nhẫn Bạc", "Nhẫn Mắt Mèo", "Nhẫn Sói"],
        ["Nhẫn Hồng Ngọc", "Nhẫn Lôi Quang", "Nhẫn Trăng Non"],
        ["Long Nhẫn", "Nhẫn Phượng Hoàng", "Nhẫn Băng Tâm"],
        ["Thần Nhẫn Hỗn Mang", "Nhẫn Tinh Hà", "Nhẫn Vĩnh Hằng"],
    ],
    "amulet": [
        ["Bùa Gỗ", "Vòng Hạt", "Mặt Đá"],
        ["Mặt Bạc", "Bùa Gió", "Dây Ngọc Lam"],
        ["Dây Hồng Ngọc", "Mặt Lôi Vân", "Ngọc Bội Sao"],
        ["Long Ngọc Bội", "Hộ Mệnh Phượng", "Trái Tim Băng"],
        ["Thần Bội Hỗn Mang", "Dây Chuyền Tinh Hà", "Thánh Ấn Thái Dương"],
    ],
}
MAX_CDR = 0.55
MAX_INVENTORY = 250


def client_config():
    import heroes as H
    return dict(
        characters=CHARACTERS, rarities=RARITIES, substats=SUBSTATS, gearSlots=GEAR_SLOTS,
        gachaCost1=GACHA_COST_1, gachaCost10=GACHA_COST_10, pity=PITY_LEGEND,
        heroes=H.GACHA_HEROES, heroRanks=H.HERO_RANKS,
        heroCost1=H.HERO_GACHA_COST_1, heroCost10=H.HERO_GACHA_COST_10, heroPity=H.HERO_PITY_S,
        vipHeroCost1=H.VIP_HERO_COST_1, vipHeroCost10=H.VIP_HERO_COST_10, vipHeroWeights=H.VIP_HERO_WEIGHTS,
        pets=PETS, talents=TALENTS, quests=QUESTS,
        matchTime=0, arena=[ARENA_W, ARENA_H], dash=DASH,
        mobs=list(MOBS.keys()), bosses=BOSSES, pickTimeout=PICK_TIMEOUT,
        placeRewards=PLACE_REWARDS, respawn=RESPAWN_TIME, upgrades=UPGRADES, orbit=ORBIT,
    )
