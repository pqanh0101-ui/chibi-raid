"""Tuning values for Chibi Raid — Battle Royale (Surviv.io style)."""

BR_W, BR_H = 2600, 2600
BR_TARGET = 16            # human players + bots
BR_COUNTDOWN = 5          # seconds before drop
BR_RESULTS_TIME = 8
PLAYER_R = 18
BASE_HP = 100
BASE_SPEED = 215

# Weapons: fist + 5 guns
WEAPONS = {
    "fist": dict(
        name="Đấm Tay", short="Đấm", melee=True, dmg=22, cd=0.32, range=48,
        mag=0, reload=0, speed=0, life=0, pellets=1, spread=0, color="#ffe3cc", rarity=0,
    ),
    "pistol": dict(
        name="Súng Lục M9", short="M9", melee=False, dmg=16, cd=0.22, range=460,
        mag=15, reload=1.1, speed=860, life=0.55, pellets=1, spread=0.04, color="#ffd43b", rarity=1,
    ),
    "smg": dict(
        name="Tiểu Liên MP5", short="MP5", melee=False, dmg=13, cd=0.10, range=440,
        mag=30, reload=1.4, speed=880, life=0.52, pellets=1, spread=0.09, color="#4dabf7", rarity=2,
    ),
    "shotgun": dict(
        name="Shotgun M870", short="M870", melee=False, dmg=14, cd=0.72, range=300,
        mag=5, reload=1.8, speed=820, life=0.38, pellets=6, spread=0.24, color="#ff6b6b", rarity=2,
    ),
    "ar": dict(
        name="Súng Trường AK", short="AK-47", melee=False, dmg=22, cd=0.16, range=580,
        mag=28, reload=1.7, speed=980, life=0.62, pellets=1, spread=0.05, color="#cc5de8", rarity=3,
    ),
    "sniper": dict(
        name="Bắn Tỉa AWM", short="AWM", melee=False, dmg=68, cd=1.15, range=880,
        mag=5, reload=2.1, speed=1450, life=0.68, pellets=1, spread=0.01, color="#ff922b", rarity=4,
    ),
}

# Armor damage reduction by level (0..3)
VEST_REDUCE = [0.0, 0.22, 0.38, 0.52]

# Consumables
HEAL_BANDAGE = dict(hp=28, time=1.4)
HEAL_MEDKIT = dict(hp=100, time=2.6)
SODA_BOOST = dict(amt=45, time=1.2)

# Safe zone phases: (wait_sec, shrink_sec, target_radius, dps)
ZONE_PHASES = [
    (18, 22, 1150, 3),
    (15, 20, 720,  6),
    (14, 18, 380,  11),
    (12, 16, 140,  18),
    (10, 15, 0,    28),
]

# Obstacles counts on map generation
OBS_COUNTS = dict(rock=28, tree=42, bush=32, crate=62, goldcrate=10)
OBS_DEF = {
    "rock":      dict(r=44, hp=0,   solid=True),
    "tree":      dict(r=34, hp=150, solid=True),
    "bush":      dict(r=42, hp=0,   solid=False),
    "crate":     dict(r=28, hp=55,  solid=True),
    "goldcrate": dict(r=30, hp=105, solid=True),
}

# Rewards
KILL_GOLD = 40
BR_PLACE_REWARDS = {1: (400, 2), 2: (250, 1), 3: (150, 1), 4: (80, 0), 5: (80, 0)}

BOT_NAMES = [
    "MèoMướp", "GàCon", "SóiĐêm", "CáoNhỏ", "BánhBao", "CàRốt", "KhoaiTây", "Mochi",
    "Boba", "KẹoBông", "NấmLùn", "ThỏTrắng", "GấuBéo", "CáMập", "TômHùm", "VịtVàng",
]
BOT_HAIRS = ["#ff7a59", "#ffd166", "#7bdff2", "#b388ff", "#ff8fab", "#8ce99a", "#f8f9fa", "#495057"]


def br_client_config():
    return dict(
        w=BR_W, h=BR_H, weapons=WEAPONS, vest=VEST_REDUCE,
        bandage=HEAL_BANDAGE, medkit=HEAL_MEDKIT, soda=SODA_BOOST,
        placeRewards=BR_PLACE_REWARDS, killGold=KILL_GOLD,
    )
