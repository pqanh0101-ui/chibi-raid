"""Every tuning value for Chibi Raid lives here. The server sends the client-relevant
parts (characters, rarities, costs) to each client on login, so this is the single
source of truth."""

PORT = 8080
TICK_HZ = 20

# ---------------- Match flow ----------------
MATCH_TIME = 180          # seconds per match
COUNTDOWN = 6             # seconds after the first player presses "Vào trận"
RESULTS_TIME = 8          # seconds the results stay before the room resets
LATE_JOIN_MIN_LEFT = 20   # cannot join a match with fewer seconds left than this
ARENA_W, ARENA_H = 2400, 1600

RESPAWN_TIME = 5.0
RESPAWN_INVULN = 2.0
DEATH_GOLD_LOSS = 0.20    # share of the gold picked up this match lost on death
PLAYER_RADIUS = 18
PICKUP_RADIUS = 34
MAGNET_RADIUS = 130

DASH = dict(time=0.16, mult=3.4, cd=2.2)

# ---------------- Characters ----------------
# attack.type: melee | proj ; skill.type: whirl | fortress | rain | meteor | shadow | holy
CHARACTERS = {
    "sword": dict(
        name="Kiếm Sĩ", hero="Mika", role="Cân bằng · Cận chiến",
        hp=130, speed=215, atk=18, crit=0.08, dash_cd=2.2,
        attack=dict(type="melee", name="Chém Vòng Cung", range=80, arc=120, cd=0.34, mult=1.0, knock=70),
        skill=dict(type="whirl", name="Lốc Kiếm", cd=8, dur=2.0, tick=0.2, radius=125, mult=0.85,
                   desc="Xoay tròn 2 giây, chém mọi kẻ địch xung quanh."),
        desc="Chiến binh toàn diện, dễ chơi, sát thương vùng tốt."),
    "knight": dict(
        name="Hiệp Sĩ", hero="Bun", role="Đỡ đòn · Máu trâu",
        hp=230, speed=180, atk=14, crit=0.05, dash_cd=2.6,
        attack=dict(type="melee", name="Đập Khiên", range=66, arc=100, cd=0.5, mult=1.1, knock=160),
        skill=dict(type="fortress", name="Thành Trì", cd=12, dur=3.5, reduce=0.7, taunt=480, mult=2.0, radius=110,
                   desc="Giảm 70% sát thương nhận 3.5s, khiêu khích quái & boss quanh mình."),
        desc="Lá chắn của đội: hút quái về mình, đẩy lùi mạnh."),
    "archer": dict(
        name="Cung Thủ", hero="Lyn", role="Tầm xa · Nhanh nhẹn",
        hp=95, speed=232, atk=13, crit=0.12, dash_cd=2.0,
        attack=dict(type="proj", proj="arrow", name="Bắn Tên", cd=0.28, mult=1.0, speed=760, life=0.85, radius=8, pierce=1),
        skill=dict(type="rain", name="Mưa Tên", cd=9, dur=1.6, tick=0.15, radius=140, mult=0.55, reach=480,
                   desc="Trút mưa tên xuống vùng chỉ định trong 1.6 giây."),
        desc="Thả diều kẻ địch từ xa, xuyên thủng hàng quái."),
    "mage": dict(
        name="Pháp Sư", hero="Momo", role="Phép thuật · Máu giấy",
        hp=85, speed=198, atk=22, crit=0.07, dash_cd=2.2,
        attack=dict(type="proj", proj="fire", name="Cầu Lửa", cd=0.6, mult=1.0, speed=470, life=1.1, radius=10, pierce=0, splash=62),
        skill=dict(type="meteor", name="Thiên Thạch", cd=10, delay=0.85, radius=170, mult=6.5, reach=460,
                   desc="Gọi thiên thạch nổ cực mạnh sau 0.85 giây."),
        desc="Sát thương bùng nổ lớn nhất, nhưng rất mỏng manh."),
    "assassin": dict(
        name="Sát Thủ", hero="Kuro", role="Chí mạng · Siêu tốc",
        hp=100, speed=252, atk=11, crit=0.30, dash_cd=1.5,
        attack=dict(type="melee", name="Đâm Liên Hoàn", range=60, arc=80, cd=0.17, mult=1.0, knock=25),
        skill=dict(type="shadow", name="Ảnh Bộ", cd=6, dist=280, width=46, mult=3.2,
                   desc="Dịch chuyển xuyên qua quái, chí mạng mọi kẻ trên đường."),
        desc="Đánh cực nhanh, chí mạng cao, lướt hồi chiêu ngắn."),
    "priest": dict(
        name="Mục Sư", hero="Hana", role="Hỗ trợ · Hồi máu",
        hp=115, speed=208, atk=12, crit=0.06, dash_cd=2.2,
        attack=dict(type="proj", proj="orb", name="Hạt Sáng", cd=0.38, mult=1.0, speed=600, life=0.9, radius=9, pierce=0),
        skill=dict(type="holy", name="Ánh Thánh", cd=11, radius=240, heal=0.35, stun=1.6, mult=2.2,
                   desc="Hồi 35% máu đồng đội gần, gây choáng & sát thương quái."),
        desc="Giữ cả đội sống sót. Điểm hồi máu cũng được tính."),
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
MAX_MOBS = 115
SPAWN_BASE = 0.9          # seconds between spawn waves at t=0 (solo)
SPAWN_MIN = 0.22
SPAWN_RAMP = 0.004        # interval shrinks this much per elapsed second
SPAWN_PLAYER_FACTOR = 0.4
SPAWN_FIRST_DELAY = 2.5   # quiet seconds at the start of a match
WARMUP_TIME = 45          # spawns ramp from gentle to normal over this many seconds
WARMUP_SLOW = 2.2         # at t=0 the spawn interval is this many times longer
HP_TIME_SCALE = 0.55      # +55% mob hp per minute
HP_PLAYER_SCALE = 0.30    # +30% mob hp per extra player
DMG_TIME_SCALE = 0.30     # +30% mob damage per minute
HEART_DROP = 0.04
HEART_HEAL = 0.25         # share of max hp

BOSS_TIMES = [60, 135]    # elapsed seconds
BOSS = dict(
    name="Quỷ Vương Bí Ngô", r=68, speed=78, dmg=20,
    hp=[2600, 5200], player_scale=0.75,
    gold=120, score=600, kill_bonus=1500,
    attack_every=2.4, rage_at=0.5,
    slam=dict(radius=140, delay=1.0, dmg=38),
    charge=dict(len=560, width=96, delay=0.85, time=0.45, dmg=34),
    ring=dict(count=14, speed=300, dmg=16, life=3.0),
    summon=dict(count=6),
)

# ---------------- In-match levels & upgrades ----------------
XP = {"slime": 1, "goblin": 2, "bat": 2, "orc": 6, "boss": 40}
XP_SHARE = 0.25           # allies within XP_SHARE_RANGE get this share of a kill's XP
XP_SHARE_RANGE = 600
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
    "magnet": dict(kind="stat",  name="Nam Châm",      max=3, color="#fcc419", desc="+60% phạm vi hút vàng, +15% vàng"),
    "orbit":  dict(kind="skill", name="Cầu Lửa Xoay",  max=3, color="#ff8a3d", desc="Quả cầu lửa xoay quanh người, đốt quái chạm vào (+1 quả mỗi cấp)"),
    "zap":    dict(kind="skill", name="Sấm Sét",       max=3, color="#4dabf7", desc="Tự động giáng sét xuống quái gần (nhanh hơn, nhiều tia hơn mỗi cấp)"),
    "nova":   dict(kind="skill", name="Băng Giá",       max=3, color="#a5d8ff", desc="Mỗi 4 giây nổ băng quanh người, làm chậm quái 50%"),
    "double": dict(kind="skill", name="Đòn Đôi",        max=3, color="#cc5de8", desc="25/40/55% cơ hội đánh thêm một đòn miễn phí"),
    "thorns": dict(kind="skill", name="Gai Nhọn",      max=3, color="#94d82d", desc="Khi bị đánh, phản sát thương lên quái xung quanh"),
    "revive": dict(kind="skill", name="Phượng Hoàng",   max=1, color="#ffa94d", desc="Khi gục, hồi sinh ngay tại chỗ với 50% máu (1 lần)"),
    "gold":   dict(kind="stat",  name="Túi Vàng",      max=99, color="#fab005", desc="+25 vàng ngay lập tức", filler=True),
}
ORBIT = dict(radius=80, speed=3.2, hit_r=20, mult=0.7, hit_cd=0.45)
ZAP = dict(every=[2.4, 1.9, 1.4], count=[1, 2, 3], range=460, mult=2.6)
NOVA = dict(every=4.0, radius=[150, 185, 220], mult=[1.3, 1.8, 2.3], slow=2.0)
DOUBLE_CHANCE = [0.25, 0.40, 0.55]
THORNS = dict(radius=105, mult=[1.5, 2.5, 3.5], cd=0.3)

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
ITEM_NAMES = {
    "weapon": [
        ["Gậy Gỗ", "Dao Đồng", "Cành Liễu"],
        ["Lưỡi Bạc", "Nanh Sói", "Gió Lam"],
        ["Hồng Ngọc Kiếm", "Ánh Trăng", "Lôi Phong"],
        ["Long Nha", "Phượng Hoàng Hỏa", "Thiên Băng"],
        ["Hỗn Mang Thần Khí", "Tinh Hà Vĩnh Cửu", "Nhật Nguyệt Thần Binh"],
    ],
    "armor": [
        ["Áo Vải", "Mũ Rơm", "Giáp Da"],
        ["Giáp Xích", "Áo Choàng Lam", "Giáp Gỗ Sồi"],
        ["Giáp Hồng Ngọc", "Áo Choàng Sao", "Giáp Lôi Vân"],
        ["Long Lân Giáp", "Hộ Phù Phượng", "Băng Tâm Giáp"],
        ["Hỗn Mang Thần Giáp", "Áo Choàng Tinh Hà", "Thánh Y Nhật Nguyệt"],
    ],
}
MAX_CDR = 0.4
MAX_INVENTORY = 200


def client_config():
    return dict(
        characters=CHARACTERS, rarities=RARITIES, substats=SUBSTATS,
        gachaCost1=GACHA_COST_1, gachaCost10=GACHA_COST_10, pity=PITY_LEGEND,
        matchTime=MATCH_TIME, arena=[ARENA_W, ARENA_H], dash=DASH,
        mobs=list(MOBS.keys()), bossName=BOSS["name"], bossTimes=BOSS_TIMES,
        placeRewards=PLACE_REWARDS, respawn=RESPAWN_TIME, upgrades=UPGRADES, orbit=ORBIT,
    )
