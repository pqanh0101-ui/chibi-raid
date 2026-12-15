"""50 collectible Gacha Heroes ranked from E to SSS — EVERY hero has a unique skill kit!"""

# 11 ranks: E -> D -> C -> B -> A -> S -> SS -> SSS -> UR -> UUR -> UUUR
HERO_RANKS = [
    dict(rank="E",    color="#adb5bd", weight=42.0,    mult=1.00, dup_gold=40),
    dict(rank="D",    color="#69db7c", weight=29.0,    mult=1.12, dup_gold=70),
    dict(rank="C",    color="#4dabf7", weight=17.0,    mult=1.26, dup_gold=120),
    dict(rank="B",    color="#9775fa", weight=7.5,     mult=1.42, dup_gold=200),
    dict(rank="A",    color="#cc5de8", weight=3.3,     mult=1.62, dup_gold=350),
    dict(rank="S",    color="#ffd43b", weight=1.0,     mult=1.88, dup_gold=600),
    dict(rank="SS",   color="#ff6b6b", weight=0.1884,  mult=2.20, dup_gold=1000),
    dict(rank="SSS",  color="#ff4f8b", weight=0.01,    mult=2.38, dup_gold=2000),
    dict(rank="UR",   color="#00f5d4", weight=0.001,   mult=3.60, dup_gold=5000),
    dict(rank="UUR",  color="#ffe066", weight=0.0005,  mult=4.60, dup_gold=10000),
    dict(rank="UUUR", color="#ff2d55", weight=0.0001,  mult=6.00, dup_gold=25000),
]

HERO_GACHA_COST_1 = 150
HERO_GACHA_COST_10 = 1350
HERO_PITY_S = 60
HERO_TEN_MIN_RANK = 3   # B or better on 10-pull
VIP_HERO_COST_1 = 10000
VIP_HERO_COST_10 = 90000
VIP_HERO_WEIGHTS = [0, 0, 0, 0, 0, 80.0, 17.5, 2.0, 0.40, 0.08, 0.02]  # S -> UUUR only!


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
def _vortex(name, cd, dur, r, pull, mult):
    return dict(type="vortex", name=name, cd=cd, dur=dur, tick=0.22, radius=r, pull=pull, mult=mult, reach=460,
                desc=f"Tạo hố đen bán kính {r} hút quái vào tâm và nghiền nát trong {dur}s.")
def _nova_slash(name, cd, hits, r, mult):
    return dict(type="nova_slash", name=name, cd=cd, hits=hits, radius=r, mult=mult,
                desc=f"Chớp nhoáng loạn trảm {hits} nhát liên hoàn xuyên qua các mục tiêu gần.")
def _turret(name, cd, dur, fire_cd, mult, proj="bullet", rng=430):
    return dict(type="turret", name=name, cd=cd, dur=dur, fire_cd=fire_cd, range=rng, mult=mult, proj=proj,
                desc=f"Triệu hồi tháp pháo tự động bắn quái liên tục trong {dur}s.")
def _drain(name, cd, r, targets, mult, heal_ratio=0.32):
    return dict(type="drain", name=name, cd=cd, radius=r, targets=targets, mult=mult, heal_ratio=heal_ratio,
                desc=f"Bắn xiềng hút hồn tối đa {targets} quái trong bán kính {r}, hồi máu theo sát thương.")
def _spiral(name, cd, dur, arms, mult, proj="orb", speed=540, pierce=1):
    return dict(type="spiral", name=name, cd=cd, dur=dur, tick=0.14, arms=arms, speed=speed, mult=mult,
                proj=proj, pierce=pierce,
                desc=f"Tạo vũ điệu xoắn ốc {arms} luồng đạn xoay liên tục trong {dur}s.")
def _spear_rain(name, cd, count, r, mult, stun=0.75):
    return dict(type="spear_rain", name=name, cd=cd, count=count, radius=r, reach=480, mult=mult, stun=stun,
                desc=f"Gọi {count} mũi thần thương khổng lồ giáng liên tiếp xuống vùng chỉ định.")
def _blink_nova(name, cd, reach, r, mult):
    return dict(type="blink_nova", name=name, cd=cd, reach=reach, radius=r, mult=mult,
                desc=f"Thuấn bộ tới mục tiêu, kích nổ mạnh tại cả điểm xuất phát lẫn điểm đến.")
def _chrono(name, cd, dur, r, mult):
    return dict(type="chrono", name=name, cd=cd, dur=dur, radius=r, mult=mult,
                desc=f"Ngưng đọng thời gian {dur}s bán kính {r}, đóng băng quái rồi phát nổ.")
def _genesis_judgment(name, cd, strikes, r, dur, mult, heal):
    return dict(type="genesis_judgment", name=name, cd=cd, strikes=strikes, radius=r, dur=dur, mult=mult, heal=heal,
                desc=f"Ngưng đọng thời gian {dur}s, giáng {strikes} cột thánh kiếm hủy diệt khắp màn hình, bất tử {dur}s & hồi {int(heal*100)}% máu.")
def _cosmic_eclipse(name, cd, dur, r, pull, mult, boom_mult):
    return dict(type="cosmic_eclipse", name=name, cd=cd, dur=dur, radius=r, pull=pull, mult=mult, boom_mult=boom_mult, reach=520,
                desc=f"Tạo Siêu Hố Đen bán kính {r} hút toàn bộ quái, triệu hồi 2 Tinh Tháp xả đạn và kích nổ Vụ Nổ Lớn.")
def _homing(name, cd, count, mult, proj="orb", speed=540, splash=40):
    return dict(type="homing", name=name, cd=cd, count=count, speed=speed, mult=mult, proj=proj, splash=splash, life=1.8,
                desc=f"Phóng {count} đạn tầm nhiệt tự động bẻ lái truy đuổi mục tiêu.")
def _orbit_burst(name, cd, dur, r, mult):
    return dict(type="orbit_burst", name=name, cd=cd, dur=dur, radius=r, mult=mult,
                desc=f"Triệu hồi vòng lưỡi năng lượng xoay quanh người bán kính {r} trong {dur}s.")
def _fire_trail(name, cd, dist, count, r, mult):
    return dict(type="fire_trail", name=name, cd=cd, dist=dist, count=count, radius=r, mult=mult,
                desc=f"Lướt cực nhanh {dist}px để lại {count} cột lửa nổ liên hoàn phía sau.")
def _pull_slam(name, cd, r, stun, mult):
    return dict(type="pull_slam", name=name, cd=cd, radius=r, stun=stun, mult=mult,
                desc=f"Quăng xích kéo toàn bộ quái trong bán kính {r} lại trước mặt và đập choáng {stun}s.")
def _ricochet(name, cd, count, bounces, mult, proj="bullet", speed=760):
    return dict(type="ricochet", name=name, cd=cd, count=count, bounces=bounces, speed=speed, mult=mult, proj=proj,
                desc=f"Bắn {count} viên đạn chí mạng nảy liên hoàn tối đa {bounces} mục tiêu.")
def _cross_slash(name, cd, r, mult):
    return dict(type="cross_slash", name=name, cd=cd, radius=r, mult=mult, reach=420,
                desc=f"Chém dấu thập khổng lồ bán kính {r} tại vị trí nhắm, chí mạng toàn bộ quái bên trong.")
def _sniper(name, cd, mult):
    return dict(type="sniper", name=name, cd=cd, mult=mult,
                desc="Bắn phát đạn xuyên giáp tầm cực xa 900px, chí mạng 100% (+35% sát thương lên Boss).")
def _clone_barrage(name, cd, per_clone, mult, proj="arrow"):
    return dict(type="clone_barrage", name=name, cd=cd, per_clone=per_clone, mult=mult, proj=proj,
                desc=f"Gọi 2 phân thân hai bên đồng loạt xả {per_clone*3} đạn về phía trước.")
def _frost_wall(name, cd, count, stun, mult):
    return dict(type="frost_wall", name=name, cd=cd, count=count, stun=stun, mult=mult, reach=380,
                desc=f"Dựng tường {count} tinh thể băng nổ tung, đóng băng {stun}s và đẩy lùi đàn quái.")
def _holy_pillar(name, cd, dur, r, mult, heal=0.06):
    return dict(type="holy_pillar", name=name, cd=cd, dur=dur, radius=r, mult=mult, heal=heal, reach=440,
                desc=f"Gọi cột thánh quang {dur}s vừa thiêu đốt quái vừa hồi máu liên tục cho đồng đội bên trong.")
def _execute(name, cd, r, mult):
    return dict(type="execute", name=name, cd=cd, radius=r, mult=mult,
                desc=f"Lao tới tung đòn kết liễu bán kính {r}, gây +80% sát thương chí mạng lên kẻ dưới 50% máu.")
def _sawblade(name, cd, count, mult):
    return dict(type="sawblade", name=name, cd=cd, count=count, mult=mult,
                desc=f"Phóng {count} lưỡi cưa khổng lồ xoay chậm xuyên nghiền toàn bộ đàn quái.")
def _earthquake_line(name, cd, count, r, stun, mult):
    return dict(type="earthquake_line", name=name, cd=cd, count=count, radius=r, stun=stun, mult=mult,
                desc=f"Xé toạc mặt đất tạo {count} đợt địa chấn liên tiếp về phía trước, làm choáng {stun}s.")
def _starfall_ring(name, cd, count, dist, r, mult):
    return dict(type="starfall_ring", name=name, cd=cd, count=count, dist=dist, radius=r, mult=mult,
                desc=f"Gọi vòng tròn {count} sao băng rơi bao quanh người để quét sạch quái vây kín.")
def _blood_nova(name, cd, dur, r, mult):
    return dict(type="blood_nova", name=name, cd=cd, dur=dur, radius=r, mult=mult,
                desc=f"Hiến tế 10% máu kích nổ sóng huyết chí mạng bán kính {r} + cuồng nộ {dur}s.")
# ---- 10 Exclusive UR / UUR / UUUR Skill Builders ----
def _custom_sk(stype, name, cd, desc, **kw):
    return dict(type=stype, name=name, cd=cd, desc=desc, **kw)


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
     _earthquake_line("Đập Đất Thẳng", 10, 3, 68, 1.0, 1.7)),

    ("h03", "Thợ Săn Thỏ", 0, "archer", ("#74b816", "#5c940d", "#d8f5a2", "#8d5524", "#2b8a3e"),
     _atk_proj("Tên Gỗ", "arrow", 0.32, 0.95, 700, 0.8, 7, pierce=0),
     _homing("Tên Đuổi Thỏ", 7.5, 3, 1.3, proj="arrow", speed=620, splash=0),
     _mine("Bẫy Thỏ", 10, 1.2, 110, 3.2)),

    ("h04", "Học Việc Phép", 0, "mage", ("#7950f2", "#5f3dc4", "#d0bfff", "#495057", "#6741d9"),
     _atk_proj("Tia Phép Nhỏ", "orb", 0.45, 1.0, 560, 0.85, 8, splash=32),
     _orbit_burst("Vòng Phép Bảo Hộ", 9.5, 3.2, 105, 0.85),
     _chain("Tia Lửa Tĩnh", 9, 2, 340, 1.6)),

    ("h05", "Đạo Chích Phố", 0, "assassin", ("#495057", "#212529", "#adb5bd", "#343a40", "#868e96"),
     _atk_melee("Đâm Lén", 56, 75, 0.20, 0.95, 20),
     _shadow("Lướt Nhanh", 7, 210, 36, 2.2),
     _poison_ring("Khói Mù", 10, 1, 80, 3.5, 0.6)),

    ("h06", "Tu Sĩ Tập Sự", 0, "priest", ("#e9ecef", "#ced4da", "#ffe066", "#d4a373", "#495057"),
     _atk_proj("Ánh Nến", "orb", 0.42, 0.95, 560, 0.85, 8),
     _holy_pillar("Ánh Nến Cầu Nguyện", 12, 3.0, 130, 0.65, heal=0.05),
     _aegis("Phúc Lành Nhỏ", 14, 180, 1.5)),

    ("h07", "Tân Binh Súng", 0, "gunner", ("#d08c4e", "#8d5524", "#dee2e6", "#5c4033", "#495057"),
     _atk_proj("Đạn Chì", "bullet", 0.24, 0.95, 760, 0.72, 6),
     _gatling("Bắn Gấp", 9, 0.9, 0.11, 0.9),
     _ricochet("Đạn Nảy Chì", 8, 1, 4, 1.7, proj="bullet")),

    ("h08", "Tiều Phu Rừng", 0, "berserker", ("#a0522d", "#6b3a1e", "#e9ecef", "#4a3728", "#2b2340"),
     _atk_melee("Chặt Củi", 82, 130, 0.56, 1.05, 95),
     _sawblade("Lưỡi Cưa Rừng", 8.5, 2, 1.7),
     _rage("Gồng Sức", 13, 3.0, 0.15)),

    # ========================================================================= D (8)
    ("h09", "Kiếm Sĩ Làng", 1, "sword", ("#339af0", "#1c7ed6", "#a5d8ff", "#ff8787", "#1971c2"),
     _atk_melee("Chém Thép", 78, 115, 0.34, 1.0, 65),
     _cross_slash("Thập Tự Trảm", 7.5, 130, 2.3),
     _leap("Xung Phong", 8, 210, 115, 2.4, stun=0.9)),

    ("h10", "Vệ Binh Đồng", 1, "knight", ("#d99b52", "#a66d2e", "#fff3bf", "#5c3d1e", "#5c3d1e"),
     _atk_melee("Chùy Đồng", 68, 105, 0.48, 1.1, 150),
     _pull_slam("Xích Kéo Đồng", 9.5, 230, 1.5, 2.1),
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
     _holy_pillar("Cột Nắng Hoa Cúc", 9.5, 3.5, 145, 0.75, heal=0.06),
     _rain("Mưa Cánh Hoa", 9, 1.8, 140, 0.6)),

    ("h15", "Xạ Thủ Cao Bồi", 1, "gunner", ("#c97a3d", "#8b4513", "#ffd43b", "#d9480f", "#5c3d1e"),
     _atk_proj("Lục Bạc", "bullet", 0.25, 1.15, 860, 0.8, 7, pierce=1),
     _sniper("Phát Bắn Bạc", 7.5, 3.8),
     _mine("Thuốc Nổ TNT", 9, 1.1, 140, 4.5)),

    ("h16", "Pháp Sư Tuyết", 1, "cryo", ("#74c0fc", "#339af0", "#e7f5ff", "#f8f9fa", "#1c7ed6"),
     _atk_proj("Mảnh Tuyết", "ice_p", 0.38, 1.0, 640, 0.9, 8, pierce=1, slow=1.2),
     _frost_wall("Tường Băng Tuyết", 8.5, 5, 1.7, 2.1),
     _freeze("Hơi Lạnh", 11, 180, 1.8, 1.9)),

    # ========================================================================= C (8)
    ("h17", "Kiếm Sĩ Bạc", 2, "sword", ("#dee2e6", "#868e96", "#4dabf7", "#74c0fc", "#1c7ed6"),
     _atk_melee("Ánh Bạc", 84, 125, 0.31, 1.05, 70),
     _execute("Nhất Kiếm Kết Liễu", 7, 130, 2.8),
     _wave("Tam Trảm Bạc", 7, 3, 0.45, 2.1)),

    ("h18", "Hiệp Sĩ Lam", 2, "knight", ("#4dabf7", "#1864ab", "#ffe066", "#e7f5ff", "#1971c2"),
     _atk_melee("Thương Lam", 74, 100, 0.45, 1.15, 140),
     _earthquake_line("Địa Nứt Lam", 8.5, 5, 76, 1.4, 2.2),
     _aegis("Giáp Lam", 12, 220, 2.0)),

    ("h19", "Thợ Săn Ưng", 2, "archer", ("#12b886", "#087f5b", "#ffd43b", "#e8590c", "#0ca678"),
     _atk_proj("Tên Ưng", "arrow", 0.25, 1.05, 840, 0.9, 8, pierce=2),
     _clone_barrage("Phân Thân Ưng Nhãn", 7.5, 3, 1.45, proj="arrow"),
     _sniper("Mũi Tên Xuyên Tim", 8, 4.2)),

    ("h20", "Hỏa Pháp Sư", 2, "mage", ("#fa5252", "#c92a2a", "#ffd43b", "#ff6b6b", "#e03131"),
     _atk_proj("Cầu Hỏa", "fire", 0.52, 1.1, 510, 1.05, 10, splash=66),
     _fire_trail("Bước Chân Hỏa Ngục", 8, 280, 5, 85, 2.3),
     _starfall_ring("Vòng Thiên Thạch", 9, 6, 150, 88, 2.8)),

    ("h21", "Ninja Lá Rơi", 2, "assassin", ("#2f9e44", "#1b6e2d", "#ff6b6b", "#212529", "#40c057"),
     _atk_melee("Kunai Nhanh", 62, 85, 0.16, 1.05, 25),
     _boomerang("Phi Tiêu Lá", 6.5, 3, 1.9),
     _shadow("Thế Thân Ảnh", 6.5, 280, 46, 3.1)),

    ("h22", "Nữ Tu Ánh Trăng", 2, "priest", ("#d0bfff", "#9775fa", "#fff3bf", "#e5dbff", "#7048e8"),
     _atk_proj("Nguyệt Quang", "orb", 0.34, 1.0, 640, 0.95, 9, pierce=1),
     _holy("Trăng Rằm", 10, 240, 0.35, 1.6, 2.2),
     _spiral("Vũ Điệu Ánh Trăng", 9, 1.8, 4, 1.05, proj="orb", speed=520, pierce=1)),

    ("h23", "Xạ Thủ Hải Tặc", 2, "gunner", ("#e03131", "#9b1d1d", "#ffd43b", "#212529", "#f08c00"),
     _atk_proj("Súng Hoa Cải", "bullet", 0.44, 0.50, 760, 0.65, 6, count=3, spread=0.28),
     _turret("Pháo Hạm Mini", 11, 8.0, 0.40, 0.95, proj="bullet"),
     _mine("Thùng Thuốc Súng", 8.5, 1.0, 165, 4.6, count=2)),

    ("h24", "Chiến Binh Sói", 2, "berserker", ("#5c6bc0", "#3949ab", "#e9ecef", "#adb5bd", "#3bc9db"),
     _atk_melee("Rìu Sói", 90, 145, 0.46, 1.15, 110),
     _drain("Nanh Sói Hút Huyết", 9.5, 240, 4, 2.3, heal_ratio=0.35),
     _rage("Hú Sói", 11, 4.0, 0.25)),

    # ========================================================================= B (7)
    ("h25", "Kiếm Khách Gió", 3, "sword", ("#20c997", "#0ca678", "#fff3bf", "#96f2d7", "#087f5b"),
     _atk_melee("Phong Kiếm", 88, 130, 0.30, 1.05, 75),
     _nova_slash("Phong Vũ Loạn Trảm", 7.5, 6, 320, 1.45),
     _shuriken("Lưỡi Gió Xoay", 7, 8, 1.7, dur=3.0)),

    ("h26", "Thánh Kỵ Sĩ", 3, "knight", ("#fcc419", "#e67700", "#fff", "#fff3bf", "#d9480f"),
     _atk_melee("Kiếm Thánh", 78, 120, 0.41, 1.15, 150),
     _holy_pillar("Thánh Trụ Kỵ Sĩ", 9.5, 3.8, 165, 0.95, heal=0.07),
     _pull_slam("Xích Ánh Sáng", 9, 250, 1.6, 2.5)),

    ("h27", "Cung Thủ Tinh Linh", 3, "archer", ("#63e6be", "#12b886", "#ffd43b", "#c3fae8", "#099268"),
     _atk_proj("Tên Tinh Linh", "arrow", 0.34, 0.65, 820, 0.9, 8, pierce=2, count=2, spread=0.14),
     _homing("Tên Tinh Linh Đuổi", 7, 5, 1.45, proj="arrow", speed=680, splash=30),
     _aegis("Gió Rừng", 11, 220, 2.0)),

    ("h28", "Lôi Pháp Sư", 3, "mage", ("#339af0", "#1864ab", "#ffe066", "#ffd43b", "#1c7ed6"),
     _atk_proj("Cầu Sét", "orb", 0.42, 1.0, 700, 0.9, 9, pierce=2),
     _chain("Thiên Lôi Giáng", 7, 5, 480, 2.6),
     _vortex("Lốc Xoáy Lôi Điện", 9, 2.5, 175, 240, 0.75)),

    ("h29", "Sát Thủ Huyết", 3, "assassin", ("#c92a2a", "#7a1212", "#ff8787", "#212529", "#ff2d55"),
     _atk_melee("Huyết Đao", 66, 95, 0.18, 1.0, 25),
     _blink_nova("Huyết Ảnh Thuấn Bộ", 7, 330, 140, 2.9),
     _drain("Huyết Tế", 9.5, 250, 5, 2.4, heal_ratio=0.38)),

    ("h30", "Xạ Thủ Cơ Khí", 3, "gunner", ("#495057", "#212529", "#3bc9db", "#74c0fc", "#22b8cf"),
     _atk_proj("Đạn Plasma", "bullet", 0.20, 1.0, 880, 0.85, 7, pierce=1),
     _ricochet("Đạn Plasma Nảy", 7, 2, 6, 1.85, proj="bullet"),
     _beam("Tia Laser Công Nghệ", 8.5, 1, 4.0, w=50)),

    ("h31", "Băng Nữ Vương", 3, "cryo", ("#22b8cf", "#0b7285", "#e7f5ff", "#a5d8ff", "#15aabf"),
     _atk_proj("Mũi Băng Đôi", "ice_p", 0.42, 0.65, 700, 0.95, 8, pierce=2, slow=1.5, count=2, spread=0.16),
     _frost_wall("Thành Băng Tuyệt Đối", 8.5, 6, 2.1, 2.4),
     _chrono("Kỷ Băng Ngưng Đọng", 10.5, 3.2, 235, 2.7)),

    # ========================================================================= A (6)
    ("h32", "Kiếm Thánh Lôi", 4, "sword", ("#7048e8", "#4c28a8", "#ffe066", "#d0bfff", "#ffd43b"),
     _atk_melee("Lôi Kiếm Trảm", 94, 140, 0.30, 1.08, 85),
     _cross_slash("Thập Tự Lôi Kiếm", 7, 175, 2.9),
     _chain("Lôi Kiếm Trận", 7, 6, 500, 2.7)),

    ("h33", "Long Kỵ Sĩ", 4, "knight", ("#e03131", "#861212", "#ffd43b", "#ff8787", "#ffd43b"),
     _atk_melee("Long Thương", 92, 130, 0.40, 1.15, 170),
     _fire_trail("Long Hỏa Xung Kích", 7.5, 320, 6, 95, 2.7),
     _spiral("Long Hỏa Xoắn Ốc", 8.5, 1.9, 5, 1.1, proj="fire", speed=500)),

    ("h34", "Phượng Cung Thủ", 4, "archer", ("#ff6b6b", "#c92a2a", "#ffe066", "#ffa94d", "#ff922b"),
     _atk_proj("Hỏa Tiễn Phượng", "fire", 0.34, 1.05, 760, 0.95, 9, splash=60),
     _starfall_ring("Vòng Lửa Phượng Hoàng", 8.5, 7, 170, 96, 3.1),
     _meteor("Phượng Hoàng Lửa", 9, 0.72, 175, 5.2, count=2)),

    ("h35", "Tinh Linh Pháp Sư", 4, "mage", ("#da77f2", "#9c36b5", "#fff3bf", "#f3d9fa", "#be4bdb"),
     _atk_proj("Tinh Cầu", "orb", 0.44, 0.65, 660, 1.0, 10, count=2, spread=0.18, splash=48),
     _orbit_burst("Vòng Tinh Cầu", 8.5, 4.0, 135, 1.05),
     _homing("Tinh Linh Truy Sát", 7, 6, 1.55, proj="orb", speed=580, splash=45)),

    ("h36", "Cuồng Chiến Ma", 4, "berserker", ("#862e9c", "#4a1259", "#ff6b6b", "#e599f7", "#ff2d55"),
     _atk_melee("Ma Rìu Quét", 100, 160, 0.45, 1.2, 140),
     _blood_nova("Huyết Nộ Ma Giới", 8.5, 4.0, 220, 3.4),
     _sawblade("Lưỡi Cưa Ma", 7.5, 3, 2.0)),

    ("h37", "Thiên Sứ Hộ Mệnh", 4, "priest", ("#ffffff", "#e7f5ff", "#ffd43b", "#ffe066", "#4dabf7"),
     _atk_proj("Quang Tiễn", "orb", 0.32, 1.0, 720, 0.95, 9, pierce=2),
     _holy("Thánh Quang Cứu Rỗi", 9.5, 280, 0.42, 1.8, 2.6),
     _chrono("Thánh Vực Ngưng Đọng", 11, 3.4, 255, 2.8)),

    # ========================================================================= S (5)
    ("h38", "Kiếm Đế Nhật Nguyệt", 5, "sword", ("#ff922b", "#d9480f", "#fff3bf", "#ffe066", "#e8590c"),
     _atk_melee("Nhật Nguyệt Trảm", 102, 155, 0.29, 1.12, 95),
     _nova_slash("Nhật Nguyệt Loạn Trảm", 6.8, 8, 370, 1.6),
     _beam("Quang Trảm Đế Vương", 7.8, 3, 3.6, w=52)),

    ("h39", "Ảo Ảnh Sát Thần", 5, "assassin", ("#5f3dc4", "#2b126b", "#ff4f8b", "#e599f7", "#ff4f8b"),
     _atk_melee("Sát Thần Đao", 72, 110, 0.17, 1.05, 30),
     _blink_nova("Ảo Ảnh Phá Không", 6.2, 360, 155, 3.3),
     _boomerang("Vòng Đao Ảo Ảnh", 6.5, 5, 2.0)),

    ("h40", "Xạ Thần Vũ Trụ", 5, "gunner", ("#1c7ed6", "#0b3b75", "#ffd43b", "#74c0fc", "#ffe066"),
     _atk_proj("Đạn Lượng Tử", "bullet", 0.24, 0.65, 960, 0.9, 7, pierce=2, count=2, spread=0.12),
     _turret("Pháo Đài Quỹ Đạo", 10, 9.5, 0.28, 1.1, proj="bullet"),
     _spiral("Bão Đạn Ngân Hà", 7.5, 1.8, 6, 1.15, proj="bullet", speed=620, pierce=2)),

    ("h41", "Băng Long Pháp Sư", 5, "cryo", ("#15aabf", "#0b5c6b", "#ffffff", "#d0ebff", "#3bc9db"),
     _atk_proj("Long Băng Thương", "ice_p", 0.44, 0.55, 760, 1.0, 9, pierce=3, slow=2.0, count=3, spread=0.22),
     _chrono("Thời Không Băng Long", 10, 3.6, 270, 3.1),
     _spear_rain("Mưa Băng Long Thương", 7.8, 9, 185, 1.8, stun=1.0)),

    ("h42", "Thần Rìu Sấm Sét", 5, "berserker", ("#f59f00", "#b86b00", "#74c0fc", "#fff3bf", "#4dabf7"),
     _atk_melee("Lôi Phủ", 106, 165, 0.44, 1.25, 150),
     _earthquake_line("Lôi Thần Phá Địa", 7.2, 6, 86, 1.6, 2.9),
     _execute("Lôi Phủ Kết Liễu", 7, 165, 3.5)),

    # ========================================================================= SS (5)
    ("h43", "Hắc Long Kiếm Vương", 6, "sword", ("#2b2340", "#120d21", "#ff4f8b", "#ff6b6b", "#ff2d55"),
     _atk_melee("Hắc Long Trảm", 108, 165, 0.28, 1.15, 110),
     _cross_slash("Hắc Long Thập Tự", 6.5, 210, 3.4),
     _blood_nova("Hắc Long Huyết Nộ", 8, 4.2, 240, 3.8)),

    ("h44", "Bất Tử Thánh Giáp", 6, "knight", ("#fff3bf", "#f59f00", "#ff4f8b", "#ffffff", "#ff6b6b"),
     _atk_melee("Thánh Chùy Bất Tử", 95, 145, 0.39, 1.2, 190),
     _pull_slam("Thánh Xích Phán Quyết", 8.5, 290, 2.0, 3.2),
     _orbit_burst("Thánh Khiên Vòng Xoay", 8.5, 4.5, 155, 1.2)),

    ("h45", "Thần Cung Tinh Vân", 6, "archer", ("#be4bdb", "#671982", "#74c0fc", "#f3d9fa", "#3bc9db"),
     _atk_proj("Tinh Vân Tiễn", "arrow", 0.36, 0.52, 920, 1.0, 9, pierce=4, count=3, spread=0.20),
     _clone_barrage("Tinh Vân Phân Thân", 6.8, 4, 1.65, proj="arrow"),
     _ricochet("Tiễn Tinh Vân Nảy", 7, 3, 7, 2.0, proj="arrow")),

    ("h46", "Hỗn Mang Ma Đạo", 6, "mage", ("#3b0a45", "#1b0421", "#ff4f8b", "#cc5de8", "#ff4f8b"),
     _atk_proj("Cầu Hỗn Mang", "fire", 0.46, 0.72, 580, 1.1, 12, splash=85, count=2, spread=0.22),
     _vortex("Vực Thẳm Hỗn Mang", 8, 3.0, 220, 310, 1.0),
     _drain("Hút Hồn Hỗn Mang", 8.5, 300, 7, 2.9, heal_ratio=0.40)),

    ("h47", "Nữ Thần Sự Sống", 6, "priest", ("#ffdeeb", "#f783ac", "#ffd43b", "#fff0f6", "#e64980"),
     _atk_proj("Hạt Sự Sống", "orb", 0.34, 0.65, 760, 1.0, 10, pierce=3, count=2, spread=0.16),
     _holy("Hồi Sinh Đại Địa", 8.8, 320, 0.55, 2.2, 3.2),
     _turret("Thánh Tháp Sinh Mệnh", 10, 9.5, 0.30, 1.15, proj="orb")),

    # ========================================================================= SSS (3)
    ("h48", "Thần Kiếm Thái Dương", 7, "sword", ("#ff4f8b", "#f59f00", "#ffffff", "#ffe066", "#ff2d55"),
     _atk_melee("Thái Dương Thần Kiếm", 114, 175, 0.28, 1.12, 120),
     _nova_slash("Thái Dương Thập Nhị Trảm", 6.8, 9, 400, 1.55),
     _spear_rain("Thần Kiếm Trời Giáng", 7.8, 10, 200, 1.8, stun=1.0)),

    ("h49", "Nữ Hoàng Tinh Hà", 7, "mage", ("#4c6ef5", "#be4bdb", "#ffe066", "#ff8fab", "#74c0fc"),
     _atk_proj("Sao Băng Tinh Hà", "fire", 0.48, 0.48, 700, 1.1, 11, splash=76, count=3, spread=0.26),
     _vortex("Hố Đen Ngân Hà", 8.0, 3.0, 225, 320, 0.95),
     _spiral("Vũ Điệu Siêu Tân Tinh", 7.6, 1.9, 7, 1.12, proj="fire", speed=550, pierce=2)),

    ("h50", "Ma Đế Vĩnh Hằng", 7, "assassin", ("#1a1426", "#5f3dc4", "#ffd43b", "#ff4f8b", "#ffe066"),
     _atk_melee("Vĩnh Hằng Ma Trảm", 84, 130, 0.17, 1.02, 50),
     _blink_nova("Không Gian Đoạn Tuyệt", 5.8, 380, 165, 3.4),
     _chrono("Vĩnh Hằng Ngưng Đọng", 9.6, 3.5, 275, 3.2)),

    # ========================================================================= UR (3 — 0.001%)
    ("h51", "Đấng Sáng Thế", 8, "sword", ("#ffffff", "#120826", "#00f5d4", "#ffd43b", "#00f5d4"),
     _atk_proj("Kiếm Sáng Thế", "blade", 0.24, 0.72, 920, 1.05, 13, pierce=5, splash=55, slow=1.5, count=3, spread=0.28),
     _genesis_judgment("Thiên Địa Diệt Tuyệt", 7.0, 16, 560, 2.5, 4.6, 0.35),
     _cosmic_eclipse("Nhật Thực Hủy Diệt", 8.0, 3.0, 300, 380, 1.35, 9.5)),

    ("h52", "Nữ Thần Hư Vô", 8, "mage", ("#190a2e", "#5f3dc4", "#00f5d4", "#f3d9fa", "#00f5d4"),
     _atk_proj("Quả Cầu Hư Vô", "orb", 0.28, 0.75, 760, 1.1, 12, pierce=3, splash=70, slow=1.2, count=3, spread=0.24),
     _custom_sk("void_singularity", "Điểm Kỳ Dị Hư Vô", 7.2, "Tạo 3 hố đen tam giác kéo nát mọi kẻ địch và phát nổ đồng loạt.",
                dur=2.8, radius=190, pull=340, mult=1.2, boom_mult=6.5),
     _custom_sk("dimension_rift", "Xé Rách Không Gian", 6.5, "Xé 6 vết nứt không gian chí mạng cắt xuyên toàn màn hình + bất tử 1.5s.",
                cuts=6, len=680, mult=4.8)),

    ("h53", "Long Đế Thiên Hà", 8, "berserker", ("#ffd43b", "#c92a2a", "#00f5d4", "#fff3bf", "#ff2d55"),
     _atk_melee("Long Đế Thiên Phủ", 130, 195, 0.26, 1.35, 160),
     _custom_sk("dragon_ascend", "Thần Long Thăng Thiên", 6.8, "Hóa rồng lao xuyên chiến trường, rải 8 cột thiên hỏa + tăng 60% tốc & công.",
                dist=420, count=8, radius=110, mult=3.8, dur=4.5),
     _custom_sk("star_cataclysm", "Long Tinh Hủy Diệt", 7.8, "Gọi 10 sao băng rồng nổ liên hoàn quanh chiến trường + hồi 30% máu.",
                count=10, radius=145, mult=5.8, heal=0.30)),

    # ========================================================================= UUR (2 — 0.0005%)
    ("h54", "Chúa Tể Thời Không", 9, "cryo", ("#0b2545", "#00f5d4", "#ffe066", "#ffffff", "#ffe066"),
     _atk_proj("Kim Thời Gian", "ice_p", 0.22, 0.72, 960, 1.1, 11, pierce=6, slow=2.5, count=4, spread=0.30),
     _custom_sk("chrono_overlord", "Vĩnh Cửu Thời Không", 7.0, "Đóng băng toàn bộ chiến trường 3.5s, triệu hồi 12 tia laser thời gian + hồi 40% máu.",
                dur=3.5, radius=620, beams=12, mult=5.2, heal=0.40),
     _custom_sk("infinity_prism", "Lăng Kính Vô Cực", 6.5, "Triệu hồi 3 Tinh Tháp Thời Không + xả xoắn ốc 8 luồng đạn xuyên thấu.",
                turrets=3, dur=6.0, arms=8, mult=1.5)),

    ("h55", "Thiên Ma Sát Thần", 9, "assassin", ("#12081c", "#ff2d55", "#ffe066", "#ff4f8b", "#ffe066"),
     _atk_melee("Thiên Ma Tuyệt Đao", 110, 175, 0.14, 1.25, 60),
     _custom_sk("abyss_omnislash", "Thập Lục Ma Trảm", 5.2, "Chớp nhoáng chém 16 nhát chí mạng toàn màn hình, bất tử 2s và kết liễu kẻ dưới 50% máu.",
                hits=16, radius=560, mult=2.6),
     _custom_sk("soul_apocalypse", "Tận Thế Hút Hồn", 7.0, "Nối xiềng ma hút cạn linh hồn tới 12 quái, hồi đầy 50% máu & nổ sóng ma cực đại.",
                targets=12, radius=460, mult=4.8, heal=0.50)),

    # ========================================================================= UUUR (1 — 0.0001%)
    ("h56", "Thần Vô Cực Omega", 10, "sword", ("#ffffff", "#ff2d55", "#00f5d4", "#ffe066", "#ff2d55"),
     _atk_proj("Thần Quang Vô Cực", "blade", 0.18, 0.78, 1050, 1.15, 15, pierce=8, splash=75, slow=2.0, count=5, spread=0.36),
     _custom_sk("omega_annihilation", "Vô Cực Hủy Diệt", 6.2, "Ngưng đọng vũ trụ 3.5s, giáng 20 cột thần quang + 8 tia laser vũ trụ + bất tử 3.5s.",
                dur=3.5, strikes=20, beams=8, radius=700, mult=6.2),
     _custom_sk("creation_miracle", "Phép Màu Sáng Thế", 7.0, "Hồi 100% máu + khiên bất tử cho cả đội, dựng 4 Thần Tháp + Siêu Hố Đen Big Bang!",
                dur=3.5, turrets=4, radius=340, pull=420, mult=1.8, boom_mult=12.0)),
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
