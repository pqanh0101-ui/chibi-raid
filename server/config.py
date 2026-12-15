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
        name="Kiếm Sĩ", hero="Mika", role="Cân bằng · Cận chiến",
        hp=130, speed=215, atk=18, crit=0.08, dash_cd=2.2,
        attack=dict(type="melee", name="Chém Vòng Cung", range=80, arc=120, cd=0.34, mult=1.0, knock=70),
        skill=dict(type="whirl", name="Lốc Kiếm", cd=8, dur=2.0, tick=0.2, radius=125, mult=0.85,
                   desc="Xoay tròn 2 giây, chém mọi kẻ địch xung quanh."),
        skill2=dict(type="wave", name="Trảm Sóng", cd=7, count=3, spread=0.45, speed=640, mult=2.2, life=0.9,
                    desc="Phóng 3 luồng kiếm khí xuyên quái về phía trước."),
        desc="Chiến binh toàn diện, dễ chơi, sát thương vùng tốt."),
    "knight": dict(
        name="Hiệp Sĩ", hero="Bun", role="Đỡ đòn · Máu trâu",
        hp=230, speed=180, atk=14, crit=0.05, dash_cd=2.6,
        attack=dict(type="melee", name="Đập Khiên", range=66, arc=100, cd=0.5, mult=1.1, knock=160),
        skill=dict(type="fortress", name="Thành Trì", cd=12, dur=3.5, reduce=0.7, taunt=480, mult=2.0, radius=110,
                   desc="Giảm 70% sát thương nhận 3.5s, khiêu khích quái & boss quanh mình."),
        skill2=dict(type="quake", name="Chấn Động", cd=9, radius=190, stun=2.0, mult=2.8, knock=260,
                    desc="Dậm đất cực mạnh, làm choáng 2s và hất văng quái quanh mình."),
        desc="Lá chắn của đội: hút quái về mình, đẩy lùi mạnh."),
    "archer": dict(
        name="Cung Thủ", hero="Lyn", role="Tầm xa · Nhanh nhẹn",
        hp=95, speed=232, atk=13, crit=0.12, dash_cd=2.0,
        attack=dict(type="proj", proj="arrow", name="Bắn Tên", cd=0.28, mult=1.0, speed=760, life=0.85, radius=8, pierce=1),
        skill=dict(type="rain", name="Mưa Tên", cd=9, dur=1.6, tick=0.15, radius=140, mult=0.55, reach=480,
                   desc="Trút mưa tên xuống vùng chỉ định trong 1.6 giây."),
        skill2=dict(type="volley", name="Loạt Tên", cd=6, count=7, spread=0.85, speed=780, mult=1.35, life=0.85,
                    desc="Bắn quạt 7 mũi tên xuyên thủng đàn quái."),
        desc="Thả diều kẻ địch từ xa, xuyên thủng hàng quái."),
    "mage": dict(
        name="Pháp Sư", hero="Momo", role="Phép thuật · Máu giấy",
        hp=85, speed=198, atk=22, crit=0.07, dash_cd=2.2,
        attack=dict(type="proj", proj="fire", name="Cầu Lửa", cd=0.6, mult=1.0, speed=470, life=1.1, radius=10, pierce=0, splash=62),
        skill=dict(type="meteor", name="Thiên Thạch", cd=10, delay=0.85, radius=170, mult=6.5, reach=460,
                   desc="Gọi thiên thạch nổ cực mạnh sau 0.85 giây."),
        skill2=dict(type="firering", name="Bão Lửa", cd=9, count=10, speed=460, mult=1.7, splash=55, life=1.0,
                    desc="Phóng vòng 10 cầu lửa nổ lan ra xung quanh."),
        desc="Sát thương bùng nổ lớn nhất, nhưng rất mỏng manh."),
    "assassin": dict(
        name="Sát Thủ", hero="Kuro", role="Chí mạng · Siêu tốc",
        hp=100, speed=252, atk=11, crit=0.30, dash_cd=1.5,
        attack=dict(type="melee", name="Đâm Liên Hoàn", range=60, arc=80, cd=0.17, mult=1.0, knock=25),
        skill=dict(type="shadow", name="Ảnh Bộ", cd=6, dist=280, width=46, mult=3.2,
                   desc="Dịch chuyển xuyên qua quái, chí mạng mọi kẻ trên đường."),
        skill2=dict(type="shuriken", name="Phi Tiêu", cd=7, count=8, speed=640, mult=1.9, dur=3.0,
                    desc="Ném 8 phi tiêu chí mạng xung quanh + tăng tốc chạy 3 giây."),
        desc="Đánh cực nhanh, chí mạng cao, lướt hồi chiêu ngắn."),
    "priest": dict(
        name="Mục Sư", hero="Hana", role="Hỗ trợ · Hồi máu",
        hp=115, speed=208, atk=12, crit=0.06, dash_cd=2.2,
        attack=dict(type="proj", proj="orb", name="Hạt Sáng", cd=0.38, mult=1.0, speed=600, life=0.9, radius=9, pierce=0),
        skill=dict(type="holy", name="Ánh Thánh", cd=11, radius=240, heal=0.35, stun=1.6, mult=2.2,
                   desc="Hồi 35% máu đồng đội gần, gây choáng & sát thương quái."),
        skill2=dict(type="aegis", name="Khiên Thánh", cd=13, radius=260, dur=2.2,
                    desc="Ban khiên bất tử 2.2s và tăng tốc cho mình & đồng đội gần."),
        desc="Giữ cả đội sống sót. Điểm hồi máu cũng được tính."),
    "gunner": dict(
        name="Xạ Thủ", hero="Rex", role="Bắn nhanh · Bùng nổ",
        hp=105, speed=220, atk=10, crit=0.15, dash_cd=2.0,
        attack=dict(type="proj", proj="bullet", name="Súng Đôi", cd=0.19, mult=1.0, speed=820, life=0.75, radius=6, pierce=0),
        skill=dict(type="gatling", name="Bão Đạn", cd=8, dur=1.4, tick=0.09, speed=860, mult=1.15,
                   desc="Xả liên thanh mưa đạn về hướng nhắm trong 1.4 giây."),
        skill2=dict(type="mine", name="Bom Hẹn Giờ", cd=9, delay=1.2, radius=155, mult=5.8,
                    desc="Đặt bom nổ lớn tại chỗ, thổi bay đàn quái đuổi theo."),
        desc="Tốc độ bắn cực cao, đặt bom tiêu diệt đám đông."),
    "berserker": dict(
        name="Chiến Binh Rìu", hero="Toro", role="Cận chiến · Cuồng nộ",
        hp=175, speed=202, atk=24, crit=0.12, dash_cd=2.3,
        attack=dict(type="melee", name="Chém Rìu Lớn", range=92, arc=150, cd=0.52, mult=1.15, knock=120),
        skill=dict(type="leap", name="Nhảy Đập Đất", cd=8, dist=240, radius=155, mult=3.4, stun=1.2,
                   desc="Lao tới đập rìu cực mạnh, gây chấn động & choáng quái."),
        skill2=dict(type="rage", name="Cuồng Chiến", cd=12, dur=4.5, heal=0.25,
                    desc="Hồi 25% máu, tăng 55% sát thương & tốc đánh trong 4.5s."),
        desc="Sát thương rìu cực rộng, càng đánh càng hăng."),
    "cryo": dict(
        name="Pháp Sư Băng", hero="Yuki", role="Khống chế · Đóng băng",
        hp=95, speed=206, atk=16, crit=0.10, dash_cd=2.2,
        attack=dict(type="proj", proj="ice_p", name="Thương Băng", cd=0.38, mult=1.0, speed=660, life=0.95, radius=8, pierce=1, slow=1.2),
        skill=dict(type="blizzard", name="Bão Tuyết", cd=9, dur=2.2, tick=0.2, radius=160, mult=0.65, reach=460,
                   desc="Gọi vùng bão tuyết làm chậm và đóng băng dần kẻ địch."),
        skill2=dict(type="freeze", name="Đóng Băng", cd=11, radius=230, stun=2.5, mult=2.6,
                    desc="Đóng băng cứng toàn bộ quái xung quanh trong 2.5 giây."),
        desc="Chuyên khống chế làm chậm và đóng băng cả đàn quái."),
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
MAX_MOBS = 170
SPAWN_BASE = 0.9          # seconds between spawn waves at t=0 (solo)
SPAWN_MIN = 0.16
SPAWN_RAMP = 0.005        # interval shrinks this much per elapsed second
GROUP_GROWTH = 35         # every this many seconds, spawn groups get one monster bigger
GROUP_MAX = 7
SPAWN_PLAYER_FACTOR = 0.4
SPAWN_FIRST_DELAY = 2.5   # quiet seconds at the start of a match
WARMUP_TIME = 45          # spawns ramp from gentle to normal over this many seconds
WARMUP_SLOW = 2.2         # at t=0 the spawn interval is this many times longer
HP_TIME_SCALE = 0.55      # +55% mob hp per minute
HP_PLAYER_SCALE = 0.30    # +30% mob hp per extra player
DMG_TIME_SCALE = 0.30     # +30% mob damage per minute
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
    dict(key="slime",   name="Vua Slime",         diff="Dễ",       color="#51cf66", r=62, speed=70,  dmg=12, hp=2000,
         spawn_at=120, attack_every=2.8, attacks=dict(bounce=3, puddle=2.2, summon=1.5), summon="slime",
         mob_hp=0.75, mob_dmg=0.65, spawn=0.8, reward=(150, 1)),
    dict(key="goblin",  name="Tù Trưởng Goblin",  diff="Thường",   color="#94d82d", r=58, speed=100, dmg=17, hp=4000,
         spawn_at=120, attack_every=2.4, attacks=dict(charge=3, axe=2.8, summon=1.5), summon="goblin",
         mob_hp=1.0, mob_dmg=1.0, spawn=1.0, reward=(250, 1)),
    dict(key="pumpkin", name="Quỷ Vương Bí Ngô",   diff="Khó",      color="#ff922b", r=68, speed=80,  dmg=21, hp=6000,
         spawn_at=120, attack_every=2.2, attacks=dict(bomb=3, ring=2.2, charge=1.6), summon="goblin",
         mob_hp=1.25, mob_dmg=1.15, spawn=1.1, reward=(400, 2)),
    dict(key="dragon",  name="Rồng Băng",         diff="Ác Mộng",  color="#74c0fc", r=72, speed=92,  dmg=25, hp=9000,
         spawn_at=120, attack_every=2.0, attacks=dict(breath=3, barrage=2.5, spiral=1.5), summon="bat",
         mob_hp=1.6, mob_dmg=1.35, spawn=1.2, reward=(650, 3)),
    dict(key="demon",   name="Ma Vương Hỗn Mang",  diff="Địa Ngục", color="#be4bdb", r=74, speed=100, dmg=30, hp=13000,
         spawn_at=120, attack_every=1.8, attacks=dict(laser=3, barrage=2.2, spiral=2.2, summon=1.2), summon="orc",
         mob_hp=2.0, mob_dmg=1.6, spawn=1.3, reward=(1000, 5)),
    # ---- 5 màn Boss Siêu Khó (Cấp 6 -> 10) ----
    dict(key="lava",    name="Cự Thần Dung Nham",  diff="Siêu Khó", color="#ff5d1f", r=78, speed=96,  dmg=38, hp=24000,
         spawn_at=120, attack_every=1.7, attacks=dict(bomb=3, puddle=2.4, bounce=2.4, barrage=2), summon="orc",
         mob_hp=2.8, mob_dmg=2.0, spawn=1.45, reward=(1500, 6)),
    dict(key="thunder", name="Lôi Đế Thiên Lôi",   diff="Tận Thế",  color="#339af0", r=76, speed=118, dmg=46, hp=40000,
         spawn_at=120, attack_every=1.55, attacks=dict(laser=3.2, charge=2.8, ring=2.5, spiral=2), summon="bat",
         mob_hp=3.8, mob_dmg=2.4, spawn=1.55, reward=(2200, 8)),
    dict(key="void",    name="Hư Không Nuốt Chửng", diff="Huyền Thoại", color="#7048e8", r=82, speed=108, dmg=56, hp=65000,
         spawn_at=120, attack_every=1.45, attacks=dict(spiral=3, bomb=2.5, laser=2.5, summon=1.8), summon="orc",
         mob_hp=5.2, mob_dmg=2.9, spawn=1.65, reward=(3200, 10)),
    dict(key="seraph",  name="Thiên Sứ Sa Ngã",    diff="Thần Thoại", color="#ffd43b", r=80, speed=122, dmg=68, hp=100000,
         spawn_at=120, attack_every=1.35, attacks=dict(laser=3.5, barrage=3, ring=2.5, breath=2.2), summon="orc",
         mob_hp=7.0, mob_dmg=3.5, spawn=1.75, reward=(4800, 14)),
    dict(key="cosmos",  name="Chúa Tể Vũ Trụ",     diff="VÔ CỰC",   color="#ff4f8b", r=88, speed=126, dmg=85, hp=160000,
         spawn_at=120, attack_every=1.25, attacks=dict(laser=3.5, spiral=3, barrage=2.8, bomb=2.5, charge=2, summon=1.5), summon="orc",
         mob_hp=9.5, mob_dmg=4.2, spawn=1.85, reward=(8000, 20)),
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
MAX_GEMS = 300            # past this, new XP merges into existing gems
MAGNET_CORE_DROP = 0.012  # chance a monster drops a magnet core (pulls every gem & coin to you)
MAGNET_CORE_PULL = 900    # px/s
XP_FIRST = 6              # XP for level 2
XP_STEP = 6               # each further level needs this much more
LEVEL_HEAL = 0.2          # heal this share of max HP on level up
# kind: stat | skill. max = how many times it can be picked.
UPGRADES = {
    "dmg":    dict(kind="stat",  name="Sức Mạnh",     max=5, color="#ff6b6b", desc="+15% sát thương"),
    "aspd":   dict(kind="stat",  name="Cuồng Nộ",      max=5, color="#ff922b", desc="+15% tốc đánh"),
    "hp":     dict(kind="stat",  name="Thân Thép",     max=5, color="#51cf66", desc="+20% máu tối đa, hồi 30% máu"),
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
START_GOLD = 300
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
    "armor":  dict(name="Giáp",       stat="hp",   statName="Máu",            scale=1.0),
    "helmet": dict(name="Mũ",         stat="hp",   statName="Máu",            scale=0.65),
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
        matchTime=0, arena=[ARENA_W, ARENA_H], dash=DASH,
        mobs=list(MOBS.keys()), bosses=BOSSES, pickTimeout=PICK_TIMEOUT,
        placeRewards=PLACE_REWARDS, respawn=RESPAWN_TIME, upgrades=UPGRADES, orbit=ORBIT,
    )
