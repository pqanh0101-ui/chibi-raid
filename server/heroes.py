"""50 collectible Gacha Heroes ranked from E to SSS, playable in Chibi Raid."""

# 8 ranks: E -> D -> C -> B -> A -> S -> SS -> SSS
HERO_RANKS = [
    dict(rank="E",   color="#adb5bd", weight=32.0, mult=1.00, dup_gold=40),
    dict(rank="D",   color="#69db7c", weight=24.0, mult=1.15, dup_gold=70),
    dict(rank="C",   color="#4dabf7", weight=18.0, mult=1.32, dup_gold=120),
    dict(rank="B",   color="#9775fa", weight=12.0, mult=1.55, dup_gold=200),
    dict(rank="A",   color="#cc5de8", weight=7.5,  mult=1.85, dup_gold=350),
    dict(rank="S",   color="#ffd43b", weight=4.2,  mult=2.25, dup_gold=600),
    dict(rank="SS",  color="#ff6b6b", weight=1.7,  mult=2.80, dup_gold=1000),
    dict(rank="SSS", color="#ff4f8b", weight=0.6,  mult=3.50, dup_gold=2000),
]

HERO_GACHA_COST_1 = 150
HERO_GACHA_COST_10 = 1350
HERO_PITY_S = 35
HERO_TEN_MIN_RANK = 3   # B or better on 10-pull

# (id, name, rank_idx 0..7, base_class, outfit, outfit2, trim, hair, eye)
_RAW = [
    # ---- E (8) ----
    ("h01", "Kiếm Tập Sự",     0, "sword",     "#868e96", "#495057", "#dee2e6", "#a67c52", "#495057"),
    ("h02", "Lính Gác Cổng",   0, "knight",    "#adb5bd", "#6c757d", "#ced4da", "#6c584c", "#343a40"),
    ("h03", "Thợ Săn Thỏ",     0, "archer",    "#74b816", "#5c940d", "#d8f5a2", "#8d5524", "#2b8a3e"),
    ("h04", "Học Việc Phép",   0, "mage",      "#7950f2", "#5f3dc4", "#d0bfff", "#495057", "#6741d9"),
    ("h05", "Đạo Chích Phố",   0, "assassin",  "#495057", "#212529", "#adb5bd", "#343a40", "#868e96"),
    ("h06", "Tu Sĩ Tập Sự",    0, "priest",    "#e9ecef", "#ced4da", "#ffe066", "#d4a373", "#495057"),
    ("h07", "Tân Binh Súng",   0, "gunner",    "#d08c4e", "#8d5524", "#dee2e6", "#5c4033", "#495057"),
    ("h08", "Tiều Phu Rừng",   0, "berserker", "#a0522d", "#6b3a1e", "#e9ecef", "#4a3728", "#2b2340"),

    # ---- D (8) ----
    ("h09", "Kiếm Sĩ Làng",    1, "sword",     "#339af0", "#1c7ed6", "#a5d8ff", "#ff8787", "#1971c2"),
    ("h10", "Vệ Binh Đồng",    1, "knight",    "#d99b52", "#a66d2e", "#fff3bf", "#5c3d1e", "#5c3d1e"),
    ("h11", "Cung Thủ Rừng",   1, "archer",    "#40c057", "#2b8a3e", "#ffe066", "#fcc419", "#2b8a3e"),
    ("h12", "Pháp Sư Nến",     1, "mage",      "#f76707", "#d9480f", "#ffe8cc", "#ff922b", "#e8590c"),
    ("h13", "Mèo Bóng Đêm",    1, "assassin",  "#364fc7", "#1c2e8a", "#74c0fc", "#495057", "#4dabf7"),
    ("h14", "Mục Sư Hoa Cúc",  1, "priest",    "#fff9db", "#ffec99", "#fab005", "#ffd43b", "#e67700"),
    ("h15", "Xạ Thủ Cao Bồi",  1, "gunner",    "#c97a3d", "#8b4513", "#ffd43b", "#d9480f", "#5c3d1e"),
    ("h16", "Pháp Sư Tuyết",   1, "cryo",      "#74c0fc", "#339af0", "#e7f5ff", "#f8f9fa", "#1c7ed6"),

    # ---- C (8) ----
    ("h17", "Kiếm Sĩ Bạc",     2, "sword",     "#dee2e6", "#868e96", "#4dabf7", "#74c0fc", "#1c7ed6"),
    ("h18", "Hiệp Sĩ Lam",     2, "knight",    "#4dabf7", "#1864ab", "#ffe066", "#e7f5ff", "#1971c2"),
    ("h19", "Thợ Săn Ưng",     2, "archer",    "#12b886", "#087f5b", "#ffd43b", "#e8590c", "#0ca678"),
    ("h20", "Hỏa Pháp Sư",     2, "mage",      "#fa5252", "#c92a2a", "#ffd43b", "#ff6b6b", "#e03131"),
    ("h21", "Ninja Lá Rơi",    2, "assassin",  "#2f9e44", "#1b6e2d", "#ff6b6b", "#212529", "#40c057"),
    ("h22", "Nữ Tu Ánh Trăng", 2, "priest",    "#d0bfff", "#9775fa", "#fff3bf", "#e5dbff", "#7048e8"),
    ("h23", "Xạ Thủ Hải Tặc",  2, "gunner",    "#e03131", "#9b1d1d", "#ffd43b", "#212529", "#f08c00"),
    ("h24", "Chiến Binh Sói",  2, "berserker", "#5c6bc0", "#3949ab", "#e9ecef", "#adb5bd", "#3bc9db"),

    # ---- B (7) ----
    ("h25", "Kiếm Khách Gió",  3, "sword",     "#20c997", "#0ca678", "#fff3bf", "#96f2d7", "#087f5b"),
    ("h26", "Thánh Kỵ Sĩ",     3, "knight",    "#fcc419", "#e67700", "#fff",    "#fff3bf", "#d9480f"),
    ("h27", "Cung Thủ Tinh Linh", 3, "archer", "#63e6be", "#12b886", "#ffd43b", "#c3fae8", "#099268"),
    ("h28", "Lôi Pháp Sư",     3, "mage",      "#339af0", "#1864ab", "#ffe066", "#ffd43b", "#1c7ed6"),
    ("h29", "Sát Thủ Huyết",   3, "assassin",  "#c92a2a", "#7a1212", "#ff8787", "#212529", "#ff2d55"),
    ("h30", "Xạ Thủ Cơ Khí",   3, "gunner",    "#495057", "#212529", "#3bc9db", "#74c0fc", "#22b8cf"),
    ("h31", "Băng Nữ Vương",   3, "cryo",      "#22b8cf", "#0b7285", "#e7f5ff", "#a5d8ff", "#15aabf"),

    # ---- A (6) ----
    ("h32", "Kiếm Thánh Lôi",  4, "sword",     "#7048e8", "#4c28a8", "#ffe066", "#d0bfff", "#ffd43b"),
    ("h33", "Long Kỵ Sĩ",      4, "knight",    "#e03131", "#861212", "#ffd43b", "#ff8787", "#ffd43b"),
    ("h34", "Phượng Cung Thủ", 4, "archer",    "#ff6b6b", "#c92a2a", "#ffe066", "#ffa94d", "#ff922b"),
    ("h35", "Tinh Linh Pháp Sư", 4, "mage",    "#da77f2", "#9c36b5", "#fff3bf", "#f3d9fa", "#be4bdb"),
    ("h36", "Cuồng Chiến Ma",  4, "berserker", "#862e9c", "#4a1259", "#ff6b6b", "#e599f7", "#ff2d55"),
    ("h37", "Thiên Sứ Hộ Mệnh", 4, "priest",   "#ffffff", "#e7f5ff", "#ffd43b", "#ffe066", "#4dabf7"),

    # ---- S (5) ----
    ("h38", "Kiếm Đế Nhật Nguyệt", 5, "sword", "#ff922b", "#d9480f", "#fff3bf", "#ffe066", "#e8590c"),
    ("h39", "Ảo Ảnh Sát Thần", 5, "assassin",  "#5f3dc4", "#2b126b", "#ff4f8b", "#e599f7", "#ff4f8b"),
    ("h40", "Xạ Thần Vũ Trụ",  5, "gunner",    "#1c7ed6", "#0b3b75", "#ffd43b", "#74c0fc", "#ffe066"),
    ("h41", "Băng Long Pháp Sư", 5, "cryo",    "#15aabf", "#0b5c6b", "#ffffff", "#d0ebff", "#3bc9db"),
    ("h42", "Thần Rìu Sấm Sét", 5, "berserker", "#f59f00", "#b86b00", "#74c0fc", "#fff3bf", "#4dabf7"),

    # ---- SS (5) ----
    ("h43", "Hắc Long Kiếm Vương", 6, "sword", "#2b2340", "#120d21", "#ff4f8b", "#ff6b6b", "#ff2d55"),
    ("h44", "Bất Tử Thánh Giáp", 6, "knight",  "#fff3bf", "#f59f00", "#ff4f8b", "#ffffff", "#ff6b6b"),
    ("h45", "Thần Cung Tinh Vân", 6, "archer", "#be4bdb", "#671982", "#74c0fc", "#f3d9fa", "#3bc9db"),
    ("h46", "Hỗn Mang Ma Đạo", 6, "mage",      "#3b0a45", "#1b0421", "#ff4f8b", "#cc5de8", "#ff4f8b"),
    ("h47", "Nữ Thần Sự Sống", 6, "priest",    "#ffdeeb", "#f783ac", "#ffd43b", "#fff0f6", "#e64980"),

    # ---- SSS (3) ----
    ("h48", "Thần Kiếm Thái Dương", 7, "sword", "#ff4f8b", "#f59f00", "#ffffff", "#ffe066", "#ff2d55"),
    ("h49", "Nữ Hoàng Tinh Hà",     7, "mage",  "#4c6ef5", "#be4bdb", "#ffe066", "#ff8fab", "#74c0fc"),
    ("h50", "Ma Đế Vĩnh Hằng",      7, "assassin", "#1a1426", "#5f3dc4", "#ffd43b", "#ff4f8b", "#ffe066"),
]

GACHA_HEROES = {
    hid: dict(
        id=hid, name=name, rankIdx=ri, rank=HERO_RANKS[ri]["rank"], color=HERO_RANKS[ri]["color"],
        mult=HERO_RANKS[ri]["mult"], cls=cls,
        style=dict(outfit=o1, outfit2=o2, trim=tr, hair=hr, eye=ey),
    )
    for (hid, name, ri, cls, o1, o2, tr, hr, ey) in _RAW
}
HERO_IDS_BY_RANK = [[h["id"] for h in GACHA_HEROES.values() if h["rankIdx"] == ri] for ri in range(len(HERO_RANKS))]
