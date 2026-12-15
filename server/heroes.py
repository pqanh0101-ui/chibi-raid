"""50 collectible Gacha Heroes ranked from E to SSS — EVERY hero has a unique skill kit!"""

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


def _atk_melee(name, rng, arc, cd, mult, knock):
    return dict(type="melee", name=name, range=rng, arc=arc, cd=cd, mult=mult, knock=knock)


def _atk_proj(name, proj, cd, mult, speed, life=0.9, r=8, pierce=0, splash=0, slow=0, count=1, spread=0.0):
    return dict(type="proj", name=name, proj=proj, cd=cd, mult=mult, speed=speed, life=life,
                radius=r, pierce=pierce, splash=splash, slow=slow, count=count, spread=spread)


# Skill builders (all executed natively by Game._run_skill in server/game.py)
def _whirl(name, cd, dur, r, mult):
    return dict(type="whirl", name=name, cd=cd, dur=dur, tick=0.2, radius=r, mult=mult,
                desc=f"Xoay tròn {dur}s, chém liên tục mọi quái trong bán kính {r}.")
def _wave(name, cd, count, spread, mult, proj="blade", pierce=6, slow=0, splash=0):
    return dict(type="wave", name=name, cd=cd, count=count, spread=spread, speed=660, mult=mult,
                life=0.95, proj=proj, pierce=pierce, slow=slow, splash=splash,
                desc=f"Phóng {count} luồng năng lượng về phía trước, gây sát thương lớn.")
def _fortress(name, cd, dur, red, r, mult):
    return dict(type="fortress", name=name, cd=cd, dur=dur, reduce=red, taunt=480, radius=r, mult=mult,
                desc=f"Giảm {int(red*100)}% sát thương nhận {dur}s và khiêu khích quái quanh mình.")
def _quake(name, cd, r, stun, mult, knock=240):
    return dict(type="quake", name=name, cd=cd, radius=r, stun=stun, mult=mult, knock=knock,
                desc=f"Dậm đất bán kính {r}, làm choáng {stun}s và hất văng quái.")
def _rain(name, cd, dur, r, mult, k=0):
    return dict(type="rain", name=name, cd=cd, dur=dur, tick=0.16, radius=r, mult=mult, reach=480, zk=k,
                desc=f"Tạo vùng mưa sát thương bán kính {r} trong {dur}s.")
def _meteor(name, cd, delay, r, mult, count=1):
    return dict(type="meteor", name=name, cd=cd, delay=delay, radius=r, mult=mult, reach=480, count=count,
                desc=f"Gọi {count} thiên thạch nổ cực mạnh (bán kính {r}).")
def _firering(name, cd, count, mult, proj="fire", splash=55, pierce=0):
    return dict(type="firering", name=name, cd=cd, count=count, speed=480, mult=mult, splash=splash,
                pierce=pierce, life=1.0, proj=proj,
                desc=f"Phóng vòng {count} đạn năng lượng tỏa ra mọi hướng.")
def _shadow(name, cd, dist, w, mult):
    return dict(type="shadow", name=name, cd=cd, dist=dist, width=w, mult=mult,
                desc=f"Lướt dịch chuyển {dist}px xuyên quái, chí mạng toàn bộ kẻ trên đường.")
def _shuriken(name, cd, count, mult, dur=3.0):
    return dict(type="shuriken", name=name, cd=cd, count=count, speed=660, mult=mult, dur=dur,
                desc=f"Ném {count} phi tiêu chí mạng xung quanh + tăng tốc chạy {dur}s.")
def _holy(name, cd, r, heal, stun, mult):
    return dict(type="holy", name=name, cd=cd, radius=r, heal=heal, stun=stun, mult=mult,
                desc=f"Hồi {int(heal*100)}% máu cho mình & đồng đội gần + choáng quái {stun}s.")
def _aegis(name, cd, r, dur):
    return dict(type="aegis", name=name, cd=cd, radius=r, dur=dur,
                desc=f"Ban khiên bất tử {dur}s + tăng tốc cho bản thân & đồng đội gần.")
def _gatling(name, cd, dur, tick, mult, proj="bullet"):
    return dict(type="gatling", name=name, cd=cd, dur=dur, tick=tick, speed=880, mult=mult, proj=proj,
                desc=f"Xả liên thanh mưa đạn trong {dur}s về hướng nhắm.")
def _mine(name, cd, delay, r, mult, count=1):
    return dict(type="mine", name=name, cd=cd, delay=delay, radius=r, mult=mult, count=count,
                desc=f"Đặt {count} quả bom hẹn giờ nổ cực mạnh bán kính {r}.")
def _leap(name, cd, dist, r, mult, stun=1.2):
    return dict(type="leap", name=name, cd=cd, dist=dist, radius=r, mult=mult, stun=stun,
                desc=f"Nhảy lao tới đập đất cực mạnh (bán kính {r}, choáng {stun}s).")
def _rage(name, cd, dur, heal):
    return dict(type="rage", name=name, cd=cd, dur=dur, heal=heal,
                desc=f"Hồi {int(heal*100)}% máu + tăng 55% sát thương & tốc đánh trong {dur}s.")
def _freeze(name, cd, r, stun, mult):
    return dict(type="freeze", name=name, cd=cd, radius=r, stun=stun, mult=mult,
                desc=f"Đóng băng cứng toàn bộ quái bán kính {r} trong {stun}s.")
def _chain(name, cd, count, r, mult):
    return dict(type="chain", name=name, cd=cd, count=count, radius=r, mult=mult,
                desc=f"Giáng {count} tia sét cực mạnh xuống quái gần trong tầm {r}.")
def _beam(name, cd, beams, mult, w=48):
    return dict(type="beam", name=name, cd=cd, beams=beams, len=560, width=w, mult=mult,
                desc=f"Bắn {beams} tia laser xuyên thấu toàn bộ quái trên đường thẳng.")
def _poison_ring(name, cd, count, r, dur, mult):
    return dict(type="poison_ring", name=name, cd=cd, count=count, radius=r, dur=dur, mult=mult,
                desc=f"Rải {count} vùng khí độc bán kính {r}, đốt & làm chậm quái {dur}s.")
def _boomerang(name, cd, count, mult):
    return dict(type="boomerang", name=name, cd=cd, count=count, speed=540, mult=mult, life=1.4,
                desc=f"Ném {count} phi tiêu xoay bay ra rồi quay về, chém cả hai chiều.")


# 50 completely unique heroes (h01..h50): each tuple has
# (id, name, rankIdx, cls, (outfit, outfit2, trim, hair, eye), attack, skill1, skill2)
_RAW = [
    # ========================================================================= E (8)
    ("h01", "Kiếm Tập Sự", 0, "sword", ("#868e96", "#495057", "#dee2e6", "#a67c52", "#495057"),
     _atk_melee("Chém Gỗ", 72, 100, 0.38, 0.95, 50),
     _whirl("Xoay Kiếm Nhẹ", 9, 1.3, 95, 0.65),
     _wave("Kiếm Gió Đơn", 8, 1, 0.0, 1.5)),

    ("h02", "Lính Gác Cổng", 0, "knight", ("#adb5bd", "#6c757d", "#ced4da", "#6c584c", "#343a40"),
     _atk_melee("Đẩy Khiên Gỗ", 62, 95, 0.52, 1.0, 130),
     _fortress("Thủ Thế", 13, 2.5, 0.55, 95, 1.4),
     _quake("Dậm Nhẹ", 10, 130, 1.1, 1.7)),

    ("h03", "Thợ Săn Thỏ", 0, "archer", ("#74b816", "#5c940d", "#d8f5a2", "#8d5524", "#2b8a3e"),
     _atk_proj("Tên Gỗ", "arrow", 0.32, 0.95, 700, 0.8, 7, pierce=0),
     _wave("Bắn Đôi", 7, 2, 0.25, 1.2, proj="arrow", pierce=1),
     _mine("Bẫy Thỏ", 10, 1.2, 110, 3.2)),

    ("h04", "Học Việc Phép", 0, "mage", ("#7950f2", "#5f3dc4", "#d0bfff", "#495057", "#6741d9"),
     _atk_proj("Tia Phép Nhỏ", "orb", 0.45, 1.0, 560, 0.85, 8, splash=32),
     _firering("Vòng Phép Yếu", 10, 5, 1.1, proj="orb", splash=0, pierce=0),
     _chain("Tia Lửa Tĩnh", 9, 2, 340, 1.6)),

    ("h05", "Đạo Chích Phố", 0, "assassin", ("#495057", "#212529", "#adb5bd", "#343a40", "#868e96"),
     _atk_melee("Đâm Lén", 56, 75, 0.20, 0.95, 20),
     _shadow("Lướt Nhanh", 7, 210, 36, 2.2),
     _poison_ring("Khói Mù", 10, 1, 80, 3.5, 0.6)),

    ("h06", "Tu Sĩ Tập Sự", 0, "priest", ("#e9ecef", "#ced4da", "#ffe066", "#d4a373", "#495057"),
     _atk_proj("Ánh Nến", "orb", 0.42, 0.95, 560, 0.85, 8),
     _holy("Cầu Nguyện", 12, 180, 0.25, 1.0, 1.4),
     _aegis("Phúc Lành Nhỏ", 14, 180, 1.5)),

    ("h07", "Tân Binh Súng", 0, "gunner", ("#d08c4e", "#8d5524", "#dee2e6", "#5c4033", "#495057"),
     _atk_proj("Đạn Chì", "bullet", 0.24, 0.95, 760, 0.72, 6),
     _gatling("Bắn Gấp", 9, 0.9, 0.11, 0.9),
     _wave("Đạn Chùm", 8, 3, 0.35, 1.1, proj="bullet", pierce=0)),

    ("h08", "Tiều Phu Rừng", 0, "berserker", ("#a0522d", "#6b3a1e", "#e9ecef", "#4a3728", "#2b2340"),
     _atk_melee("Chặt Củi", 82, 130, 0.56, 1.05, 95),
     _leap("Bổ Rìu", 9, 180, 115, 2.3, stun=0.8),
     _rage("Gồng Sức", 13, 3.0, 0.15)),

    # ========================================================================= D (8)
    ("h09", "Kiếm Sĩ Làng", 1, "sword", ("#339af0", "#1c7ed6", "#a5d8ff", "#ff8787", "#1971c2"),
     _atk_melee("Chém Thép", 78, 115, 0.34, 1.0, 65),
     _wave("Song Kiếm Khí", 7, 2, 0.32, 1.8),
     _leap("Xung Phong", 8, 210, 115, 2.4, stun=0.9)),

    ("h10", "Vệ Binh Đồng", 1, "knight", ("#d99b52", "#a66d2e", "#fff3bf", "#5c3d1e", "#5c3d1e"),
     _atk_melee("Chùy Đồng", 68, 105, 0.48, 1.1, 150),
     _fortress("Khiên Đồng", 11, 3.0, 0.65, 105, 1.8),
     _boomerang("Ném Khiên", 8, 1, 2.0)),

    ("h11", "Cung Thủ Rừng", 1, "archer", ("#40c057", "#2b8a3e", "#ffe066", "#fcc419", "#2b8a3e"),
     _atk_proj("Tên Lá", "arrow", 0.28, 1.0, 760, 0.85, 8, pierce=1),
     _rain("Mưa Tên Rừng", 9, 1.5, 130, 0.55),
     _poison_ring("Tên Độc", 9, 2, 75, 4.0, 0.75)),

    ("h12", "Pháp Sư Nến", 1, "mage", ("#f76707", "#d9480f", "#ffe8cc", "#ff922b", "#e8590c"),
     _atk_proj("Đốm Lửa", "fire", 0.52, 1.0, 500, 1.0, 9, splash=52),
     _meteor("Cầu Lửa Rơi", 10, 0.8, 145, 4.8),
     _whirl("Vòng Lửa Ấm", 9, 1.8, 110, 0.75)),

    ("h13", "Mèo Bóng Đêm", 1, "assassin", ("#364fc7", "#1c2e8a", "#74c0fc", "#495057", "#4dabf7"),
     _atk_melee("Móng Vuốt", 62, 90, 0.18, 1.0, 30),
     _shuriken("Móng Bay", 7, 5, 1.6, dur=2.5),
     _leap("Vồ Mồi", 7, 230, 105, 2.6, stun=0.8)),

    ("h14", "Mục Sư Hoa Cúc", 1, "priest", ("#fff9db", "#ffec99", "#fab005", "#ffd43b", "#e67700"),
     _atk_proj("Phấn Hoa", "orb", 0.36, 1.0, 600, 0.9, 9, slow=0.8),
     _holy("Hương Hoa", 10, 210, 0.30, 1.3, 1.8),
     _rain("Mưa Cánh Hoa", 9, 1.8, 140, 0.6)),

    ("h15", "Xạ Thủ Cao Bồi", 1, "gunner", ("#c97a3d", "#8b4513", "#ffd43b", "#d9480f", "#5c3d1e"),
     _atk_proj("Lục Bạc", "bullet", 0.25, 1.15, 860, 0.8, 7, pierce=1),
     _wave("Bắn Quạt 5 Viên", 7, 5, 0.55, 1.4, proj="bullet", pierce=1),
     _mine("Thuốc Nổ TNT", 9, 1.1, 140, 4.5)),

    ("h16", "Pháp Sư Tuyết", 1, "cryo", ("#74c0fc", "#339af0", "#e7f5ff", "#f8f9fa", "#1c7ed6"),
     _atk_proj("Mảnh Tuyết", "ice_p", 0.38, 1.0, 640, 0.9, 8, pierce=1, slow=1.2),
     _rain("Tuyết Rơi", 9, 2.0, 145, 0.58, k=4),
     _freeze("Hơi Lạnh", 11, 180, 1.8, 1.9)),

    # ========================================================================= C (8)
    ("h17", "Kiếm Sĩ Bạc", 2, "sword", ("#dee2e6", "#868e96", "#4dabf7", "#74c0fc", "#1c7ed6"),
     _atk_melee("Ánh Bạc", 84, 125, 0.31, 1.05, 70),
     _shadow("Nhất Kiếm Xuyên", 6.5, 270, 44, 2.9),
     _wave("Tam Trảm Bạc", 7, 3, 0.45, 2.1)),

    ("h18", "Hiệp Sĩ Lam", 2, "knight", ("#4dabf7", "#1864ab", "#ffe066", "#e7f5ff", "#1971c2"),
     _atk_melee("Thương Lam", 74, 100, 0.45, 1.15, 140),
     _quake("Sóng Xung Kích", 8.5, 175, 1.7, 2.5),
     _aegis("Giáp Lam", 12, 220, 2.0)),

    ("h19", "Thợ Săn Ưng", 2, "archer", ("#12b886", "#087f5b", "#ffd43b", "#e8590c", "#0ca678"),
     _atk_proj("Tên Ưng", "arrow", 0.25, 1.05, 840, 0.9, 8, pierce=2),
     _wave("Mưa Tên Quạt", 6.5, 6, 0.75, 1.4, proj="arrow", pierce=2),
     _chain("Ưng Săn Mồi", 8, 3, 440, 2.2)),

    ("h20", "Hỏa Pháp Sư", 2, "mage", ("#fa5252", "#c92a2a", "#ffd43b", "#ff6b6b", "#e03131"),
     _atk_proj("Cầu Hỏa", "fire", 0.52, 1.1, 510, 1.05, 10, splash=66),
     _firering("Vòng Hỏa Ngục", 8.5, 9, 1.7, proj="fire", splash=55),
     _beam("Tia Lửa Nóng", 9, 1, 3.6, w=42)),

    ("h21", "Ninja Lá Rơi", 2, "assassin", ("#2f9e44", "#1b6e2d", "#ff6b6b", "#212529", "#40c057"),
     _atk_melee("Kunai Nhanh", 62, 85, 0.16, 1.05, 25),
     _boomerang("Phi Tiêu Lá", 6.5, 3, 1.9),
     _shadow("Thế Thân Ảnh", 6.5, 280, 46, 3.1)),

    ("h22", "Nữ Tu Ánh Trăng", 2, "priest", ("#d0bfff", "#9775fa", "#fff3bf", "#e5dbff", "#7048e8"),
     _atk_proj("Nguyệt Quang", "orb", 0.34, 1.05, 640, 0.95, 9, pierce=1),
     _holy("Trăng Rằm", 10, 240, 0.35, 1.6, 2.2),
     _firering("Sao Đêm", 8.5, 8, 1.5, proj="orb", pierce=2)),

    ("h23", "Xạ Thủ Hải Tặc", 2, "gunner", ("#e03131", "#9b1d1d", "#ffd43b", "#212529", "#f08c00"),
     _atk_proj("Súng Hoa Cải", "bullet", 0.42, 0.72, 760, 0.65, 6, count=3, spread=0.28),
     _mine("Thùng Thuốc Súng", 8.5, 1.0, 165, 5.2, count=2),
     _gatling("Xả Đại Bác", 8.5, 1.3, 0.10, 1.25)),

    ("h24", "Chiến Binh Sói", 2, "berserker", ("#5c6bc0", "#3949ab", "#e9ecef", "#adb5bd", "#3bc9db"),
     _atk_melee("Rìu Sói", 90, 145, 0.46, 1.15, 110),
     _whirl("Cuồng Sói", 8, 2.0, 130, 0.95),
     _rage("Hú Sói", 11, 4.0, 0.25)),

    # ========================================================================= B (7)
    ("h25", "Kiếm Khách Gió", 3, "sword", ("#20c997", "#0ca678", "#fff3bf", "#96f2d7", "#087f5b"),
     _atk_melee("Phong Kiếm", 88, 130, 0.27, 1.1, 75),
     _wave("Bão Kiếm Khí", 6, 4, 0.55, 2.2),
     _shuriken("Lưỡi Gió Xoay", 7, 8, 1.9, dur=3.0)),

    ("h26", "Thánh Kỵ Sĩ", 3, "knight", ("#fcc419", "#e67700", "#fff", "#fff3bf", "#d9480f"),
     _atk_melee("Kiếm Thánh", 78, 120, 0.42, 1.2, 150),
     _fortress("Thánh Giáp", 11, 3.8, 0.75, 125, 2.4),
     _holy("Ánh Sáng Kỵ Sĩ", 10, 230, 0.32, 1.5, 2.4)),

    ("h27", "Cung Thủ Tinh Linh", 3, "archer", ("#63e6be", "#12b886", "#ffd43b", "#c3fae8", "#099268"),
     _atk_proj("Tên Tinh Linh", "arrow", 0.26, 0.82, 820, 0.9, 8, pierce=2, count=2, spread=0.14),
     _rain("Mưa Tinh Linh", 8.5, 2.0, 155, 0.7),
     _aegis("Gió Rừng", 11, 220, 2.0)),

    ("h28", "Lôi Pháp Sư", 3, "mage", ("#339af0", "#1864ab", "#ffe066", "#ffd43b", "#1c7ed6"),
     _atk_proj("Cầu Sét", "orb", 0.36, 1.1, 700, 0.9, 9, pierce=2),
     _chain("Thiên Lôi Giáng", 7, 5, 480, 2.8),
     _beam("Tia Lôi Xuyên", 8.5, 2, 3.4, w=44)),

    ("h29", "Sát Thủ Huyết", 3, "assassin", ("#c92a2a", "#7a1212", "#ff8787", "#212529", "#ff2d55"),
     _atk_melee("Huyết Đao", 66, 95, 0.15, 1.1, 25),
     _shadow("Huyết Bộ", 5.5, 310, 50, 3.5),
     _rage("Khát Máu", 10, 4.0, 0.30)),

    ("h30", "Xạ Thủ Cơ Khí", 3, "gunner", ("#495057", "#212529", "#3bc9db", "#74c0fc", "#22b8cf"),
     _atk_proj("Đạn Plasma", "bullet", 0.18, 1.05, 880, 0.85, 7, pierce=1),
     _gatling("Súng Máy 6 Nòng", 7.5, 1.6, 0.08, 1.2),
     _beam("Tia Laser Công Nghệ", 8.5, 1, 4.4, w=50)),

    ("h31", "Băng Nữ Vương", 3, "cryo", ("#22b8cf", "#0b7285", "#e7f5ff", "#a5d8ff", "#15aabf"),
     _atk_proj("Mũi Băng Đôi", "ice_p", 0.38, 0.85, 700, 0.95, 8, pierce=2, slow=1.5, count=2, spread=0.16),
     _freeze("Hàn Băng Tuyệt Đối", 9.5, 240, 2.6, 2.7),
     _wave("Sóng Băng Giá", 7, 5, 0.65, 1.8, proj="ice_p", pierce=3, slow=2.0)),

    # ========================================================================= A (6)
    ("h32", "Kiếm Thánh Lôi", 4, "sword", ("#7048e8", "#4c28a8", "#ffe066", "#d0bfff", "#ffd43b"),
     _atk_melee("Lôi Kiếm Trảm", 94, 140, 0.28, 1.2, 85),
     _chain("Lôi Kiếm Trận", 6.5, 6, 500, 3.0),
     _wave("Ngũ Lôi Kiếm", 6.5, 5, 0.6, 2.4)),

    ("h33", "Long Kỵ Sĩ", 4, "knight", ("#e03131", "#861212", "#ffd43b", "#ff8787", "#ffd43b"),
     _atk_melee("Long Thương", 92, 130, 0.40, 1.3, 170),
     _leap("Long Giáng", 7.5, 290, 175, 3.8, stun=1.6),
     _firering("Long Hỏa", 8, 10, 2.0, proj="fire", splash=60)),

    ("h34", "Phượng Cung Thủ", 4, "archer", ("#ff6b6b", "#c92a2a", "#ffe066", "#ffa94d", "#ff922b"),
     _atk_proj("Hỏa Tiễn Phượng", "fire", 0.32, 1.1, 760, 0.95, 9, splash=60),
     _meteor("Phượng Hoàng Lửa", 9, 0.75, 180, 6.2, count=2),
     _wave("Cánh Phượng", 6.5, 7, 0.85, 1.7, proj="fire", splash=45)),

    ("h35", "Tinh Linh Pháp Sư", 4, "mage", ("#da77f2", "#9c36b5", "#fff3bf", "#f3d9fa", "#be4bdb"),
     _atk_proj("Tinh Cầu", "orb", 0.34, 1.0, 660, 1.0, 10, count=2, spread=0.18, splash=48),
     _poison_ring("Vườn Độc Tinh Linh", 8.5, 4, 95, 4.5, 1.1),
     _rain("Mưa Sao Tinh Linh", 8.5, 2.2, 170, 0.85)),

    ("h36", "Cuồng Chiến Ma", 4, "berserker", ("#862e9c", "#4a1259", "#ff6b6b", "#e599f7", "#ff2d55"),
     _atk_melee("Ma Rìu Quét", 102, 165, 0.44, 1.35, 140),
     _quake("Địa Chấn Ma Giới", 8, 220, 2.0, 3.4, knock=280),
     _rage("Ma Hóa Cuồng Nộ", 10.5, 5.0, 0.35)),

    ("h37", "Thiên Sứ Hộ Mệnh", 4, "priest", ("#ffffff", "#e7f5ff", "#ffd43b", "#ffe066", "#4dabf7"),
     _atk_proj("Quang Tiễn", "orb", 0.28, 1.1, 720, 0.95, 9, pierce=2),
     _holy("Thánh Quang Cứu Rỗi", 9.5, 280, 0.45, 2.0, 2.8),
     _beam("Tia Phán Xét", 8, 2, 3.8, w=48)),

    # ========================================================================= S (5)
    ("h38", "Kiếm Đế Nhật Nguyệt", 5, "sword", ("#ff922b", "#d9480f", "#fff3bf", "#ffe066", "#e8590c"),
     _atk_melee("Nhật Nguyệt Trảm", 104, 155, 0.26, 1.3, 95),
     _whirl("Thái Dương Lốc", 7, 2.4, 160, 1.25),
     _beam("Quang Trảm Đế Vương", 7.5, 3, 4.0, w=52)),

    ("h39", "Ảo Ảnh Sát Thần", 5, "assassin", ("#5f3dc4", "#2b126b", "#ff4f8b", "#e599f7", "#ff4f8b"),
     _atk_melee("Sát Thần Đao", 72, 110, 0.14, 1.2, 30),
     _shadow("Tuyệt Ảnh Trảm", 4.8, 350, 60, 4.2),
     _boomerang("Vòng Đao Ảo Ảnh", 6, 5, 2.3)),

    ("h40", "Xạ Thần Vũ Trụ", 5, "gunner", ("#1c7ed6", "#0b3b75", "#ffd43b", "#74c0fc", "#ffe066"),
     _atk_proj("Đạn Lượng Tử", "bullet", 0.18, 0.85, 960, 0.9, 7, pierce=2, count=2, spread=0.12),
     _gatling("Bão Đạn Ngân Hà", 7, 1.8, 0.07, 1.4),
     _meteor("Oanh Tạc Quỹ Đạo", 8.5, 0.7, 185, 6.8, count=3)),

    ("h41", "Băng Long Pháp Sư", 5, "cryo", ("#15aabf", "#0b5c6b", "#ffffff", "#d0ebff", "#3bc9db"),
     _atk_proj("Long Băng Thương", "ice_p", 0.34, 0.92, 760, 1.0, 9, pierce=3, slow=2.0, count=3, spread=0.22),
     _beam("Hơi Thở Băng Long", 7.5, 3, 3.8, w=54),
     _freeze("Kỷ Băng Hà", 9, 280, 3.0, 3.4)),

    ("h42", "Thần Rìu Sấm Sét", 5, "berserker", ("#f59f00", "#b86b00", "#74c0fc", "#fff3bf", "#4dabf7"),
     _atk_melee("Lôi Phủ", 108, 170, 0.42, 1.4, 150),
     _leap("Lôi Thần Giáng", 7, 310, 195, 4.2, stun=1.8),
     _chain("Bão Sét Thần Rìu", 6.5, 7, 520, 3.4)),

    # ========================================================================= SS (5)
    ("h43", "Hắc Long Kiếm Vương", 6, "sword", ("#2b2340", "#120d21", "#ff4f8b", "#ff6b6b", "#ff2d55"),
     _atk_melee("Hắc Long Trảm", 112, 170, 0.24, 1.4, 110),
     _wave("Hắc Long Sóng", 5.5, 7, 0.8, 2.8),
     _meteor("Hắc Long Hủy Diệt", 8, 0.65, 200, 7.5, count=3)),

    ("h44", "Bất Tử Thánh Giáp", 6, "knight", ("#fff3bf", "#f59f00", "#ff4f8b", "#ffffff", "#ff6b6b"),
     _atk_melee("Thánh Chùy Bất Tử", 95, 145, 0.38, 1.4, 190),
     _fortress("Kim Thân Bất Hoại", 10, 4.5, 0.85, 160, 3.2),
     _beam("Thánh Quang Phán Quyết", 7.5, 4, 4.4, w=56)),

    ("h45", "Thần Cung Tinh Vân", 6, "archer", ("#be4bdb", "#671982", "#74c0fc", "#f3d9fa", "#3bc9db"),
     _atk_proj("Tinh Vân Tiễn", "arrow", 0.24, 0.88, 920, 1.0, 9, pierce=4, count=3, spread=0.20),
     _firering("Mưa Sao Tinh Vân", 7, 14, 2.4, proj="arrow", pierce=3),
     _beam("Quang Tiễn Xuyên Không", 7.5, 4, 4.5, w=54)),

    ("h46", "Hỗn Mang Ma Đạo", 6, "mage", ("#3b0a45", "#1b0421", "#ff4f8b", "#cc5de8", "#ff4f8b"),
     _atk_proj("Cầu Hỗn Mang", "fire", 0.38, 1.25, 580, 1.1, 12, splash=85, count=2, spread=0.22),
     _firering("Vòng Xoáy Hỗn Mang", 7, 14, 2.3, proj="fire", splash=70),
     _poison_ring("Vực Thẳm Hỗn Mang", 7.5, 5, 115, 5.0, 1.5)),

    ("h47", "Nữ Thần Sự Sống", 6, "priest", ("#ffdeeb", "#f783ac", "#ffd43b", "#fff0f6", "#e64980"),
     _atk_proj("Hạt Sự Sống", "orb", 0.24, 0.95, 760, 1.0, 10, pierce=3, count=2, spread=0.16),
     _holy("Hồi Sinh Đại Địa", 8.5, 340, 0.60, 2.4, 3.6),
     _chain("Thánh Lôi Tẩy Rửa", 6.5, 8, 560, 3.8)),

    # ========================================================================= SSS (3)
    ("h48", "Thần Kiếm Thái Dương", 7, "sword", ("#ff4f8b", "#f59f00", "#ffffff", "#ffe066", "#ff2d55"),
     _atk_melee("Thái Dương Thần Kiếm", 125, 190, 0.22, 1.55, 130),
     _beam("Thái Dương Phán Quyết", 6.5, 6, 5.2, w=60),
     _meteor("Mặt Trời Hủy Diệt", 7.5, 0.6, 230, 8.8, count=4)),

    ("h49", "Nữ Hoàng Tinh Hà", 7, "mage", ("#4c6ef5", "#be4bdb", "#ffe066", "#ff8fab", "#74c0fc"),
     _atk_proj("Sao Băng Tinh Hà", "fire", 0.32, 1.15, 700, 1.1, 11, splash=80, count=3, spread=0.26),
     _chain("Bão Sét Tinh Hà", 5.5, 10, 620, 4.2),
     _firering("Vụ Nổ Siêu Tân Tinh", 6.5, 18, 2.8, proj="fire", splash=75)),

    ("h50", "Ma Đế Vĩnh Hằng", 7, "assassin", ("#1a1426", "#5f3dc4", "#ffd43b", "#ff4f8b", "#ffe066"),
     _atk_melee("Vĩnh Hằng Ma Trảm", 90, 145, 0.13, 1.35, 50),
     _shadow("Không Gian Đoạn Tuyệt", 4.0, 420, 75, 5.5),
     _beam("Ma Quang Hủy Diệt", 5.5, 8, 5.4, w=62)),
]

GACHA_HEROES = {
    hid: dict(
        id=hid, name=name, rankIdx=ri, rank=HERO_RANKS[ri]["rank"], color=HERO_RANKS[ri]["color"],
        mult=HERO_RANKS[ri]["mult"], cls=cls,
        style=dict(outfit=st[0], outfit2=st[1], trim=st[2], hair=st[3], eye=st[4]),
        attack=atk, skill=sk1, skill2=sk2,
    )
    for (hid, name, ri, cls, st, atk, sk1, sk2) in _RAW
}
HERO_IDS_BY_RANK = [[h["id"] for h in GACHA_HEROES.values() if h["rankIdx"] == ri] for ri in range(len(HERO_RANKS))]
