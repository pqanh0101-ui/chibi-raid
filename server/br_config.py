"""Tuning values for Chibi Raid — Battle Royale (Surviv.io style)."""

BR_W, BR_H = 3600, 3600
BR_TARGET = 30            # human players + bots
BR_COUNTDOWN = 5          # seconds before drop
BR_RESULTS_TIME = 8
PLAYER_R = 18
BASE_HP = 100
BASE_SPEED = 215
# Kill level-up bonuses (per kill)
BR_KILL_DMG = 0.12        # +12% damage per kill
BR_KILL_HP = 15           # +15 max HP per kill
BR_KILL_HEAL = 20         # heal +20 HP on kill
BR_KILL_SPD = 0.03        # +3% speed per kill

# Weapons: fist + 8 iconic guns
WEAPONS = {
    "fist": dict(
        name="Đấm Tay", short="Đấm", melee=True, dmg=24, cd=0.30, range=48,
        mag=0, reload=0, speed=0, life=0, pellets=1, spread=0, color="#ffe3cc", rarity=0,
    ),
    "pistol": dict(
        name="Súng Lục M9", short="M9", melee=False, dmg=16, cd=0.21, range=460,
        mag=15, reload=1.0, speed=880, life=0.55, pellets=1, spread=0.04, color="#ffd43b", rarity=1,
    ),
    "smg": dict(
        name="Tiểu Liên MP5", short="MP5", melee=False, dmg=13, cd=0.10, range=450,
        mag=30, reload=1.4, speed=900, life=0.52, pellets=1, spread=0.08, color="#4dabf7", rarity=2,
    ),
    "vector": dict(
        name="Siêu Thanh Vector", short="Vector", melee=False, dmg=11, cd=0.065, range=410,
        mag=33, reload=1.35, speed=920, life=0.46, pellets=1, spread=0.09, color="#3bc9db", rarity=3,
    ),
    "shotgun": dict(
        name="Shotgun M870", short="M870", melee=False, dmg=14, cd=0.72, range=310,
        mag=5, reload=1.7, speed=840, life=0.38, pellets=6, spread=0.22, color="#ff6b6b", rarity=2,
    ),
    "spas": dict(
        name="Shotgun SPAS-12", short="SPAS", melee=False, dmg=14, cd=0.48, range=350,
        mag=8, reload=1.9, speed=880, life=0.42, pellets=7, spread=0.18, color="#fa5252", rarity=3,
    ),
    "ar": dict(
        name="Súng Trường AK-47", short="AK-47", melee=False, dmg=22, cd=0.15, range=600,
        mag=30, reload=1.65, speed=1020, life=0.62, pellets=1, spread=0.05, color="#cc5de8", rarity=3,
    ),
    "m249": dict(
        name="Súng Máy M249", short="M249", melee=False, dmg=20, cd=0.095, range=680,
        mag=60, reload=2.8, speed=1080, life=0.66, pellets=1, spread=0.06, color="#00f5d4", rarity=4,
    ),
    "sniper": dict(
        name="Bắn Tỉa AWM-S", short="AWM-S", melee=False, dmg=74, cd=1.10, range=960,
        mag=5, reload=2.0, speed=1550, life=0.72, pellets=1, spread=0.01, color="#ff922b", rarity=4,
    ),
}

# Armor damage reduction by level (0..3) — Vest (body) & Helmet (headshot crit!)
VEST_REDUCE = [0.0, 0.22, 0.38, 0.52]
HELM_REDUCE = [0.0, 0.20, 0.35, 0.50]

# Scope zoom factors (1x, 2x, 4x, 8x -> camera zoom out!)
SCOPE_ZOOM = {1: 1.0, 2: 0.82, 4: 0.66, 8: 0.52}

# Frag Grenades & Explosive Barrels
GRENADE = dict(fuse=1.65, radius=155, dmg=95, speed=520)
BARREL_BOOM = dict(radius=165, dmg=95)

# Consumables
HEAL_BANDAGE = dict(hp=28, time=1.4)
HEAL_MEDKIT = dict(hp=100, time=2.5)
SODA_BOOST = dict(amt=45, time=1.1)

# Safe zone phases: (wait_sec, shrink_sec, target_radius, dps)
ZONE_PHASES = [
    (20, 24, 1650, 3),
    (16, 22, 1050, 6),
    (15, 20, 560,  11),
    (12, 18, 200,  18),
    (10, 16, 0,    28),
]

# Obstacles counts on map generation (including Explosive Red Barrels!)
OBS_COUNTS = dict(rock=48, tree=72, bush=52, crate=105, goldcrate=18, barrel=32)
OBS_DEF = {
    "rock":      dict(r=44, hp=0,   solid=True),
    "tree":      dict(r=34, hp=150, solid=True),
    "bush":      dict(r=42, hp=0,   solid=False),
    "crate":     dict(r=28, hp=55,  solid=True),
    "goldcrate": dict(r=30, hp=105, solid=True),
    "barrel":    dict(r=22, hp=40,  solid=True),
    "airdrop":   dict(r=34, hp=120, solid=True),
}

# Rewards
KILL_GOLD = 40
BR_PLACE_REWARDS = {1: (400, 2), 2: (250, 1), 3: (150, 1), 4: (80, 0), 5: (80, 0)}

BOT_NAMES = [
    "MèoMướp", "GàCon", "SóiĐêm", "CáoNhỏ", "BánhBao", "CàRốt", "KhoaiTây", "Mochi",
    "Boba", "KẹoBông", "NấmLùn", "ThỏTrắng", "GấuBéo", "CáMập", "TômHùm", "VịtVàng",
    "CúnCon", "HổVằn", "BáoĐen", "ChimSẻ", "RùaXanh", "ẾchCốm", "CuaĐỏ", "OngVàng",
    "BướmTím", "SócNâu", "HươuSao", "BòSữa", "HeoHồng", "CừuBông",
]
BOT_HAIRS = ["#ff7a59", "#ffd166", "#7bdff2", "#b388ff", "#ff8fab", "#8ce99a", "#f8f9fa", "#495057"]


def br_client_config():
    return dict(
        w=BR_W, h=BR_H, weapons=WEAPONS, vest=VEST_REDUCE, helm=HELM_REDUCE, scopes=SCOPE_ZOOM,
        bandage=HEAL_BANDAGE, medkit=HEAL_MEDKIT, soda=SODA_BOOST,
        placeRewards=BR_PLACE_REWARDS, killGold=KILL_GOLD,
    )
