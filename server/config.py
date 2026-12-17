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
MAX_MOBS = 65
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
    # ==================== MỨC 1: ẢI THƯỜNG (10 MÀN — MỖI BOSS 1 BỘ 3 KỸ NĂNG ĐỘC QUYỀN, 0 TRÙNG LẶP) ====================
    dict(key="slime",   tier="normal", stage=1,  name="Vua Slime Đầm Lầy",      diff="Thường 1",  color="#51cf66", r=64, speed=74,  dmg=16, hp=1800,
         spawn_at=90,  attack_every=2.55, attacks=dict(slime_bounce=3.2, acid_puddle=2.8, slime_split=2.0), summon="slime",
         mob_hp=0.75, mob_dmg=0.70, spawn=0.85, reward=(180, 1)),
    dict(key="goblin",  tier="normal", stage=2,  name="Tù Trưởng Goblin",       diff="Thường 2",  color="#94d82d", r=60, speed=98,  dmg=22, hp=3200,
         spawn_at=90,  attack_every=2.35, attacks=dict(warlord_charge=3.2, axe_fan=3.0, war_stomp=2.2), summon="goblin",
         mob_hp=0.95, mob_dmg=0.88, spawn=0.95, reward=(260, 1)),
    dict(key="pumpkin", tier="normal", stage=3,  name="Quỷ Bí Ngô Hắc Ám",      diff="Thường 3",  color="#ff922b", r=68, speed=84,  dmg=28, hp=5000,
         spawn_at=95,  attack_every=2.18, attacks=dict(pumpkin_bomb=3.2, cursed_blink=2.6, lantern_wisp=2.4), summon="goblin",
         mob_hp=1.15, mob_dmg=1.05, spawn=1.05, reward=(380, 2)),
    dict(key="dragon",  tier="normal", stage=4,  name="Băng Long Cổ Đại",       diff="Thường 4",  color="#74c0fc", r=74, speed=92,  dmg=34, hp=7600,
         spawn_at=95,  attack_every=2.02, attacks=dict(frost_breath=3.2, glacier_prison=2.8, ice_shatter=2.4), summon="bat",
         mob_hp=1.35, mob_dmg=1.20, spawn=1.15, reward=(550, 2)),
    dict(key="demon",   tier="normal", stage=5,  name="Ác Ma Vực Sâu",          diff="Thường 5",  color="#be4bdb", r=74, speed=98,  dmg=42, hp=11000,
         spawn_at=100, attack_every=1.88, attacks=dict(abyss_laser=3.2, hell_chains=2.8, demon_legion=2.0), summon="orc",
         mob_hp=1.60, mob_dmg=1.40, spawn=1.25, reward=(850, 3)),
    dict(key="lava",    tier="normal", stage=6,  name="Cự Thú Dung Nham",       diff="Thường 6",  color="#ff5d1f", r=78, speed=92,  dmg=50, hp=16000,
         spawn_at=100, attack_every=1.78, attacks=dict(meteor_rain=3.2, magma_eruption=2.8, lava_wave=2.4), summon="orc",
         mob_hp=1.95, mob_dmg=1.60, spawn=1.35, reward=(1200, 4)),
    dict(key="thunder", tier="normal", stage=7,  name="Lôi Thú Bão Tố",         diff="Thường 7",  color="#339af0", r=76, speed=114, dmg=58, hp=22000,
         spawn_at=105, attack_every=1.66, attacks=dict(lightning_storm=3.4, thunder_dash=2.8, electro_orb=2.4), summon="bat",
         mob_hp=2.35, mob_dmg=1.85, spawn=1.45, reward=(1700, 5)),
    dict(key="void",    tier="normal", stage=8,  name="Quái Vật Hư Không",      diff="Thường 8",  color="#7048e8", r=80, speed=106, dmg=68, hp=31000,
         spawn_at=105, attack_every=1.56, attacks=dict(vortex_pull=3.4, void_rift=2.8, astral_barrage=2.6), summon="orc",
         mob_hp=2.85, mob_dmg=2.10, spawn=1.55, reward=(2400, 6)),
    dict(key="seraph",  tier="normal", stage=9,  name="Ác Thần Sa Ngã",         diff="Thường 9",  color="#ffd43b", r=82, speed=116, dmg=78, hp=44000,
         spawn_at=110, attack_every=1.46, attacks=dict(cross_grid=3.4, heaven_spears=3.0, judgment_pillar=2.6), summon="orc",
         mob_hp=3.45, mob_dmg=2.40, spawn=1.65, reward=(3500, 8)),
    dict(key="cosmos",  tier="normal", stage=10, name="Quái Thú Tinh Vân",      diff="Thường 10", color="#ff4f8b", r=88, speed=120, dmg=90, hp=64000,
         spawn_at=115, attack_every=1.36, attacks=dict(galaxy_spiral=3.2, supernova_nova=3.0, star_collapse=2.8), summon="orc",
         mob_hp=4.20, mob_dmg=2.75, spawn=1.75, reward=(5500, 12)),

    # ==================== MỨC 2: ẢI KHÓ (10 MÀN — BỘ CHIÊU ĐỘC QUYỀN CƯỜNG HÓA + HÀO QUANG HOÀNG KIM) ====================
    dict(key="slime",   tier="hard",   stage=1,  name="Độc Vương Slime Đột Biến", diff="Khó 1",   color="#40c057", r=70, speed=92,  dmg=105, hp=92000,
         spawn_at=100, attack_every=1.45, attacks=dict(slime_bounce=3.4, acid_puddle=3.2, slime_split=2.4), summon="slime",
         mob_hp=5.0,  mob_dmg=3.1,  spawn=1.8, reward=(7200, 14)),
    dict(key="goblin",  tier="hard",   stage=2,  name="Huyết Tù Trưởng Bạo Chúa", diff="Khó 2",   color="#82c91e", r=68, speed=118, dmg=122, hp=130000,
         spawn_at=100, attack_every=1.38, attacks=dict(warlord_charge=3.4, axe_fan=3.4, war_stomp=2.8), summon="goblin",
         mob_hp=6.0,  mob_dmg=3.5,  spawn=1.9, reward=(9500, 16)),
    dict(key="pumpkin", tier="hard",   stage=3,  name="Ma Vương Bí Ngô Địa Ngục", diff="Khó 3",   color="#fd7e14", r=76, speed=106, dmg=142, hp=185000,
         spawn_at=105, attack_every=1.32, attacks=dict(pumpkin_bomb=3.4, cursed_blink=3.0, lantern_wisp=2.8), summon="goblin",
         mob_hp=7.2,  mob_dmg=3.9,  spawn=2.0, reward=(12500, 20)),
    dict(key="dragon",  tier="hard",   stage=4,  name="Huyết Long Băng Giá",      diff="Khó 4",   color="#339af0", r=82, speed=114, dmg=165, hp=260000,
         spawn_at=105, attack_every=1.26, attacks=dict(frost_breath=3.4, glacier_prison=3.2, ice_shatter=2.8), summon="bat",
         mob_hp=8.6,  mob_dmg=4.4,  spawn=2.1, reward=(16500, 24)),
    dict(key="demon",   tier="hard",   stage=5,  name="Chúa Quỷ Vực Thẳm",        diff="Khó 5",   color="#ae3ec9", r=82, speed=120, dmg=192, hp=365000,
         spawn_at=110, attack_every=1.20, attacks=dict(abyss_laser=3.4, hell_chains=3.2, demon_legion=2.2), summon="orc",
         mob_hp=10.2, mob_dmg=4.9,  spawn=2.2, reward=(22000, 28)),
    dict(key="lava",    tier="hard",   stage=6,  name="Hỏa Ngục Cự Thú",          diff="Khó 6",   color="#f76707", r=86, speed=112, dmg=225, hp=510000,
         spawn_at=110, attack_every=1.15, attacks=dict(meteor_rain=3.6, magma_eruption=3.2, lava_wave=2.8), summon="orc",
         mob_hp=12.0, mob_dmg=5.5,  spawn=2.3, reward=(29000, 34)),
    dict(key="thunder", tier="hard",   stage=7,  name="Thiên Lôi Cự Quái",        diff="Khó 7",   color="#228be6", r=84, speed=134, dmg=260, hp=710000,
         spawn_at=110, attack_every=1.10, attacks=dict(lightning_storm=3.8, thunder_dash=3.2, electro_orb=2.8), summon="bat",
         mob_hp=14.2, mob_dmg=6.2,  spawn=2.4, reward=(38000, 42)),
    dict(key="void",    tier="hard",   stage=8,  name="Thực Thể Hư Không Cổ",     diff="Khó 8",   color="#6741d9", r=88, speed=126, dmg=305, hp=980000,
         spawn_at=115, attack_every=1.05, attacks=dict(vortex_pull=3.8, void_rift=3.4, astral_barrage=3.0), summon="orc",
         mob_hp=16.8, mob_dmg=7.0,  spawn=2.5, reward=(50000, 52)),
    dict(key="seraph",  tier="hard",   stage=9,  name="Đọa Thiên Ma Thần",        diff="Khó 9",   color="#fab005", r=88, speed=136, dmg=355, hp=1350000,
         spawn_at=115, attack_every=1.00, attacks=dict(cross_grid=3.8, heaven_spears=3.4, judgment_pillar=3.0), summon="orc",
         mob_hp=20.0, mob_dmg=7.9,  spawn=2.6, reward=(66000, 64)),
    dict(key="cosmos",  tier="hard",   stage=10, name="Bá Chủ Hỗn Nguyên",        diff="Khó 10",  color="#e64980", r=94, speed=140, dmg=415, hp=1850000,
         spawn_at=120, attack_every=0.95, attacks=dict(galaxy_spiral=3.6, supernova_nova=3.4, star_collapse=3.2), summon="orc",
         mob_hp=24.0, mob_dmg=9.0,  spawn=2.7, reward=(90000, 80)),

    # ==================== MỨC 3: ẢI ĐỊA NGỤC (10 MÀN — BỘ CHIÊU ĐỘC QUYỀN TỐI THƯỢNG + HÀO QUANG ĐỊA NGỤC) ====================
    dict(key="slime",   tier="hell",   stage=1,  name="Quái Độc Địa Ngục",        diff="Địa Ngục 1",  color="#2b8a3e", r=76, speed=114, dmg=490,  hp=2500000,
         spawn_at=105, attack_every=0.94, attacks=dict(slime_bounce=3.6, acid_puddle=3.6, slime_split=2.8), summon="slime",
         mob_hp=28.0, mob_dmg=10.2, spawn=2.8, reward=(110000, 95)),
    dict(key="goblin",  tier="hell",   stage=2,  name="Ma Tướng Huyết Rìu",       diff="Địa Ngục 2",  color="#5c940d", r=74, speed=136, dmg=570,  hp=3400000,
         spawn_at=105, attack_every=0.92, attacks=dict(warlord_charge=3.8, axe_fan=3.6, war_stomp=3.2), summon="goblin",
         mob_hp=33.0, mob_dmg=11.6, spawn=2.9, reward=(135000, 110)),
    dict(key="pumpkin", tier="hell",   stage=3,  name="Ác Quỷ Bí Ngô Tận Thế",    diff="Địa Ngục 3",  color="#d9480f", r=82, speed=126, dmg=670,  hp=4600000,
         spawn_at=110, attack_every=0.90, attacks=dict(pumpkin_bomb=3.8, cursed_blink=3.4, lantern_wisp=3.2), summon="goblin",
         mob_hp=39.0, mob_dmg=13.2, spawn=3.0, reward=(165000, 130)),
    dict(key="dragon",  tier="hell",   stage=4,  name="Tử Long Vĩnh Đông",        diff="Địa Ngục 4",  color="#1971c2", r=88, speed=134, dmg=780,  hp=6200000,
         spawn_at=110, attack_every=0.88, attacks=dict(frost_breath=3.8, glacier_prison=3.6, ice_shatter=3.2), summon="bat",
         mob_hp=46.0, mob_dmg=15.0, spawn=3.1, reward=(205000, 155)),
    dict(key="demon",   tier="hell",   stage=5,  name="Đại Ma Vương A-Tu-La",     diff="Địa Ngục 5",  color="#862e9c", r=88, speed=140, dmg=920,  hp=8400000,
         spawn_at=110, attack_every=0.86, attacks=dict(abyss_laser=4.0, hell_chains=3.6, demon_legion=2.4), summon="orc",
         mob_hp=54.0, mob_dmg=17.0, spawn=3.2, reward=(255000, 185)),
    dict(key="lava",    tier="hell",   stage=6,  name="Cổ Thần Dung Nham Hủy Diệt", diff="Địa Ngục 6", color="#c92a2a", r=92, speed=132, dmg=1080, hp=11200000,
         spawn_at=115, attack_every=0.84, attacks=dict(meteor_rain=4.2, magma_eruption=3.8, lava_wave=3.4), summon="orc",
         mob_hp=64.0, mob_dmg=19.5, spawn=3.3, reward=(320000, 220)),
    dict(key="thunder", tier="hell",   stage=7,  name="Lôi Ngục Hung Thần",       diff="Địa Ngục 7",  color="#1864ab", r=90, speed=152, dmg=1260, hp=15000000,
         spawn_at=115, attack_every=0.82, attacks=dict(lightning_storm=4.4, thunder_dash=3.8, electro_orb=3.4), summon="bat",
         mob_hp=76.0, mob_dmg=22.5, spawn=3.4, reward=(400000, 260)),
    dict(key="void",    tier="hell",   stage=8,  name="Hư Không Thôn Phệ Giả",    diff="Địa Ngục 8",  color="#5f3dc4", r=96, speed=144, dmg=1480, hp=20000000,
         spawn_at=115, attack_every=0.80, attacks=dict(vortex_pull=4.4, void_rift=4.0, astral_barrage=3.6), summon="orc",
         mob_hp=90.0, mob_dmg=26.0, spawn=3.5, reward=(500000, 310)),
    dict(key="seraph",  tier="hell",   stage=9,  name="Huyết Thần Phán Quyết",    diff="Địa Ngục 9",  color="#f08c00", r=96, speed=154, dmg=1750, hp=27000000,
         spawn_at=120, attack_every=0.78, attacks=dict(cross_grid=4.4, heaven_spears=4.0, judgment_pillar=3.6), summon="orc",
         mob_hp=108.0, mob_dmg=30.0, spawn=3.6, reward=(650000, 380)),
    dict(key="cosmos",  tier="hell",   stage=10, name="Chúa Tể Địa Ngục Vô Cực",  diff="Địa Ngục 10", color="#ff2d55", r=104, speed=158, dmg=2100, hp=38000000,
         spawn_at=120, attack_every=0.74, attacks=dict(galaxy_spiral=4.2, supernova_nova=4.0, star_collapse=3.8), summon="orc",
         mob_hp=130.0, mob_dmg=35.0, spawn=3.8, reward=(900000, 500)),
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
MAGNET_CORE_DROP = 0.0025  # chance a monster drops a magnet core (pulls every gem & coin to you)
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
    # ---- Kỹ Năng Dung Hợp (Mix từ 4 kỹ năng đã Max -> Cấp 1 siêu mạnh, nâng được lên Cấp 3!) ----
    "mix_supernova":    dict(kind="fusion", name="🌌 Siêu Tân Tinh (MIX)",   max=3, color="#00f5d4", desc="Dung hợp 2 kỹ năng Max → Cấp 1 siêu mạnh! Nổ sóng Sáng Thế + 4 Thương Trời (420%→850% công)"),
    "mix_abyss_storm":  dict(kind="fusion", name="🌀 Bão Lôi Hư Không (MIX)", max=3, color="#cc5de8", desc="Dung hợp 2 kỹ năng Max → Cấp 1 siêu mạnh! Hố đen hút quái + giật sét hàng loạt (360%→740% công)"),
    "mix_blade_tempest":dict(kind="fusion", name="⚔️ Vạn Kiếm Quy Tông (MIX)",max=3, color="#ffd43b", desc="Dung hợp 2 kỹ năng Max → Cấp 1 siêu mạnh! Bắn vòng kiếm khí 360° + liên trảm chớp (340%→720% công)"),
    "mix_blood_eclipse":dict(kind="fusion", name="🩸 Nhật Thực Huyết (MIX)",  max=3, color="#ff2d55", desc="Dung hợp 2 kỹ năng Max → Cấp 1 siêu mạnh! Hút máu diện rộng + hồi 12%→22% máu tối đa (380%→800% công)"),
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

# ---------------- Battle Pets (18 Thú Cưng Đồng Hành) ----------------
PETS = {
    "dog":         dict(name="Cún Vàng",          icon="🐶", color="#ffd43b", cost=500,   atk=0.8,  cd=2.4, kind="gold",  desc="+25% vàng nhặt được & bắn đạn vàng."),
    "icecat":      dict(name="Mèo Băng",          icon="🐱", color="#74c0fc", cost=1500,  atk=1.1,  cd=2.3, kind="ice",   desc="Bắn mảnh băng làm chậm quái mỗi 2.3s."),
    "firedrg":     dict(name="Rồng Lửa Nhí",      icon="🐲", color="#ff6b6b", cost=3000,  atk=1.5,  cd=2.1, kind="fire",  desc="Phun cầu lửa nổ lan vào đám quái mỗi 2.1s."),
    "healbun":     dict(name="Thỏ Hồi Máu",       icon="🐰", color="#69db7c", cost=4000,  atk=0.9,  cd=4.0, kind="heal",  desc="Hồi 4% máu tối đa cho bạn mỗi 4 giây."),
    "zapowl":      dict(name="Cú Sấm Sét",        icon="🦉", color="#4dabf7", cost=5000,  atk=2.0,  cd=1.9, kind="zap",   desc="Giáng sét trực tiếp xuống quái gần mỗi 1.9s."),
    "voidfox":     dict(name="Cáo Hư Không",      icon="🦊", color="#cc5de8", cost=8000,  atk=1.7,  cd=1.8, kind="homing",desc="+12% chí mạng & phóng đạn tầm nhiệt."),
    "phoenix":     dict(name="Phượng Hoàng Nhí",  icon="🦅", color="#ff922b", cost=15000, atk=2.2,  cd=1.7, kind="tri",   desc="Bắn 3 cầu lửa nổ lan + hồi 2% máu mỗi đợt."),
    "unicorn":     dict(name="Kỳ Lân Vũ Trụ",     icon="🦄", color="#00f5d4", cost=30000, atk=3.0,  cd=1.6, kind="laser", desc="Bắn tia laser xuyên quái + tăng 15% Công & Máu!"),
    "pandamk":     dict(name="Gấu Trúc Võ Sư",    icon="🐼", color="#51cf66", cost=4500,  atk=1.6,  cd=2.2, kind="quake", desc="Dậm sóng khí công gây choáng & sát thương diện rộng!"),
    "shiba":       dict(name="Shiba Thần Kiếm",   icon="🐕", color="#fab005", cost=6500,  atk=1.9,  cd=1.9, kind="slash", desc="Chém kiếm khí vàng xuyên hàng quái mỗi 1.9s!"),
    "slimepet":    dict(name="Slime Thủy Tinh",   icon="💧", color="#3bc9db", cost=2500,  atk=1.3,  cd=2.0, kind="ice",   desc="Phun bóng thủy tinh làm chậm & +10% Tốc chạy!"),
    "batvamp":     dict(name="Dơi Ma Cà Rồng",    icon="🦇", color="#e64980", cost=7500,  atk=1.8,  cd=2.1, kind="drain", desc="Hút sinh lực quái gần nhất & hồi 3% máu cho bạn!"),
    "mechbot":     dict(name="Robot Mini MK-9",   icon="🤖", color="#4dabf7", cost=9500,  atk=2.1,  cd=1.8, kind="tri",   desc="Bắn loạt 3 tên lửa plasma nổ lan chính xác!"),
    "sakuradeer":  dict(name="Hươu Anh Đào",      icon="🦌", color="#ff8fab", cost=8500,  atk=1.2,  cd=3.4, kind="heal",  desc="Rải cánh hoa hồi 5% máu & +10% tốc đánh!"),
    "thunderwolf": dict(name="Sói Lôi Điện",      icon="🐺", color="#339af0", cost=12000, atk=2.4,  cd=1.7, kind="zap",   desc="Giáng 2 tia sét liên hoàn xuống quái gần!"),
    "abysskrak":   dict(name="Bạch Tuộc Vực Sâu", icon="🐙", color="#845ef7", cost=14000, atk=2.3,  cd=1.8, kind="homing",desc="Phóng cầu hư không tầm nhiệt & +15% chí mạng!"),
    "celestlion":  dict(name="Sư Tử Hoàng Kim",   icon="🦁", color="#ffd43b", cost=22000, atk=2.8,  cd=1.7, kind="laser", desc="Gầm tia ánh sáng hoàng kim xuyên thấu & +12% Công!"),
    "stardragon":  dict(name="Long Thần Tinh Tú", icon="🐉", color="#00f5d4", cost=38000, atk=3.4,  cd=1.6, kind="nova",  desc="Tinh vân bùng nổ diện rộng + +18% Công & +15% Máu!"),
    "slotking":    dict(name="Thần Tài Hoàng Kim",icon="👑", color="#ffd43b", cost=0,     atk=4.6,  cd=1.45, kind="jackpot", exclusive="slotbound",
                        desc="[ĐỘC QUYỀN PHÁ ĐẢO SLOTBOUND] Bắn tia Jackpot Hoàng Kim + 3 cầu sao tầm nhiệt + hồi 3% máu + +35% Vàng, +25% Công & +20% Máu!"),
}

# ---------------- Permanent Talents (Bảng Thiên Phú Vĩnh Viễn) ----------------
TALENTS = {
    "atk":  dict(name="Chiến Lực",  icon="⚔️", max=10, base=8000,  step=6000, val=5,  desc="+5% Sát thương vĩnh viễn / cấp"),
    "hp":   dict(name="Sinh Mệnh",  icon="❤️", max=10, base=8000,  step=6000, val=6,  desc="+6% Máu tối đa vĩnh viễn / cấp"),
    "spd":  dict(name="Thần Tốc",   icon="👟", max=10, base=7000,  step=5500, val=3,  desc="+3% Tốc chạy vĩnh viễn / cấp"),
    "crit": dict(name="Sát Thủ",    icon="💥", max=10, base=10000, step=7500, val=2,  desc="+2% Chí mạng vĩnh viễn / cấp"),
    "gold": dict(name="Tài Phú",    icon="💰", max=10, base=9000,  step=6500, val=10, desc="+10% Vàng nhặt được vĩnh viễn / cấp"),
    "xp":   dict(name="Học Giả",    icon="📘", max=10, base=9000,  step=6500, val=8,  desc="+8% Kinh nghiệm trong trận / cấp"),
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
    "CHIBIRAID": (5000,   5,  "Quà chào mừng Chibi Raid!"),
    "VIP2026":   (15000,  10, "Quà VIP 2026 cực khủng!"),
    "THANTUONG": (10000,  10, "Quà Triệu Hồi Thần Tướng!"),
    "SURVIVOR":  (8000,   8,  "Quà Chiến Binh Sinh Tồn!"),
    "TUAN BEO":  (200000, 0,  "Quà đặc biệt toàn server TUAN BEO!"),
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
