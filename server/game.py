"""Authoritative match simulation for Chibi Raid. Pure Python, no I/O."""
import math
import random

import config as C
import heroes as H

MOB_KINDS = list(C.MOBS.keys())        # index sent to the client
PROJ_KINDS = ["arrow", "fire", "orb", "boss", "axe", "ice", "blade", "boom", "bullet", "ice_p"]
TAU = math.tau


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def norm(x, y):
    d = math.hypot(x, y)
    return (x / d, y / d) if d > 1e-6 else (0.0, 0.0)


def ang_diff(a, b):
    return abs((a - b + math.pi) % TAU - math.pi)


def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    l2 = dx * dx + dy * dy
    t = 0 if l2 == 0 else clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1)
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


class Player:
    def __init__(self, pid, key, name, char, hair, gear, look, hero_id=None, hero_mult=1.0, pet_id=None):
        self.id, self.key, self.name, self.char, self.hair, self.look = pid, key, name, char, hair, look
        self.hero_id = hero_id
        self.pet_id = pet_id if pet_id in C.PETS else None
        self.pet_t = 1.2
        base = C.CHARACTERS[char]
        if hero_id and hero_id in H.GACHA_HEROES:
            gh = H.GACHA_HEROES[hero_id]
            d = dict(base, attack=gh["attack"], skill=gh["skill"], skill2=gh["skill2"])
        else:
            d = base
        self.d = d
        self.whirl_sk = self.gat_sk = self.spiral_sk = None
        self.fort_reduce = 0.7
        self.mhp = 1.0
        self.base_mhp = d["hp"] * hero_mult * (1 + gear["hp"] / 100)
        self.base_atk = d["atk"] * hero_mult * (1 + gear["atk"] / 100)
        self.base_crit = min(0.95, d["crit"] + gear["crit"] / 100)
        self.base_speed = d["speed"] * (1 + gear["spd"] / 100)
        self.base_cdr = 1 - min(C.MAX_CDR, gear["cdr"] / 100)
        self.base_goldf = 1 + gear["gold"] / 100
        self.base_xpf = 1 + gear.get("xp", 0) / 100
        self.hp = 1.0
        self.reset_level()
        self.hp = self.mhp
        self.x = C.ARENA_W / 2 + random.uniform(-120, 120)
        self.y = C.ARENA_H / 2 + random.uniform(-90, 90)
        # input
        self.mx = self.my = 0.0
        self.a = 0.0
        self.ax, self.ay = self.x, self.y
        self.firing = False
        self.dash_seq = self.sk_seq = self.sk2_seq = None
        # timers
        self.atk_cd = self.dash_cd = self.sk_cd = self.sk2_cd = 0.0
        self.dash_t = 0.0
        self.dash_dir = (1.0, 0.0)
        self.invuln = 0.0
        self.whirl_t = self.whirl_acc = 0.0
        self.spiral_t = self.spiral_acc = self.spiral_a = 0.0
        self.fort_t = self.gat_t = self.gat_acc = self.rage_t = self.haste_t = self.slow_t = 0.0
        self.dead = False
        self.dead_t = 0.0
        self.hurt_t = 0.0
        self.reset_stats()

    def reset_stats(self):
        self.score = self.kills = self.deaths = 0
        self.gold = 0.0
        self.dmg = self.heal = self.boss_dmg = 0
        self.chest = (0, 0)

    def reset_level(self):
        self.lvl, self.xp, self.xp_next = 1, 0.0, C.XP_FIRST
        self.ups = {}
        self.pending = []
        self.pick_t = 0.0
        self.revive_used = False
        self.zap_t, self.nova_t, self.thorn_cd = 1.0, C.NOVA["every"], 0.0
        self.blade_t, self.boom_t, self.star_t, self.poison_t = 1.2, 1.5, 1.8, 0.2
        self.bh_t, self.beam_t, self.drone_t, self.vamp_t = 1.6, 1.4, 1.0, 1.8
        self.spear_t, self.shock_t, self.ccrit_t, self.tstop_t = 1.5, 1.7, 1.9, 2.0
        self.evolved = None
        self.evo_t = 2.0
        self.red_evos = set()
        self.combo = 0
        self.combo_t = 0.0
        self.shield_t, self.shield_up = 0.0, False
        self.orbit_hits = {}
        self.recompute()

    def recompute(self, special=None):
        u = self.ups.get
        evo_m = 1.25 if self.evolved else 1.0
        self.mhp = self.base_mhp * (1 + 0.14 * u("hp", 0)) * evo_m * (0.40 if special == "glass" else 1.0)
        self.hp = min(self.hp, self.mhp)
        self.atk = self.base_atk * (1 + 0.15 * u("dmg", 0)) * evo_m * (3.0 if special == "glass" else 1.0)
        self.aspd = (1 + 0.15 * u("aspd", 0)) * (1.40 if special == "turbo" else 1.0) * (1.15 if self.evolved else 1.0)
        self.crit = min(0.95, self.base_crit + 0.08 * u("crit", 0) + (0.12 if self.evolved else 0.0))
        self.speed = self.base_speed * (1 + 0.1 * u("spd", 0)) * (1.35 if special == "turbo" else 1.0)
        self.cdr = max(0.25, self.base_cdr * (1 - 0.12 * u("cdr", 0)) * (0.50 if special == "turbo" else 1.0))
        self.goldf = self.base_goldf * (1 + 0.15 * u("magnet", 0)) * (4.0 if special == "goldrush" else 1.0)
        self.magnet = C.MAGNET_RADIUS * (1 + 0.6 * u("magnet", 0))
        self.xp_magnet = C.XP_MAGNET * (1 + 0.6 * u("magnet", 0))

    def full_reset(self):
        self.reset_stats()
        self.reset_level()
        self.hp = self.mhp
        self.dead = False
        self.atk_cd = self.dash_cd = self.sk_cd = self.sk2_cd = 0.0
        self.dash_t = self.hurt_t = 0.0
        self.whirl_t = self.fort_t = self.gat_t = self.spiral_t = self.rage_t = self.haste_t = self.slow_t = 0.0
        self.x = C.ARENA_W / 2 + random.uniform(-150, 150)
        self.y = C.ARENA_H / 2 + random.uniform(-100, 100)
        self.invuln = 1.5


class Mob:
    __slots__ = ("id", "k", "ki", "x", "y", "hp", "mhp", "r", "speed", "dmg", "gold", "score", "atk_cd",
                 "stun", "kx", "ky", "hit", "taunt", "taunt_t", "wob", "target", "retarget", "dead", "boss", "slow", "elite")

    def __init__(self, mid, kind, x, y, hp_mult, dmg_mult):
        d = C.MOBS[kind]
        self.id, self.k, self.ki, self.x, self.y = mid, kind, MOB_KINDS.index(kind), x, y
        self.mhp = self.hp = d["hp"] * hp_mult
        self.r, self.speed, self.dmg = d["r"], d["speed"] * random.uniform(0.9, 1.1), d["dmg"] * dmg_mult
        self.gold, self.score = d["gold"], d["score"]
        self.atk_cd = self.stun = self.kx = self.ky = self.hit = self.taunt_t = self.slow = 0.0
        self.taunt = None
        self.wob = random.uniform(0, TAU)
        self.target = None
        self.retarget = 0.0
        self.dead = False
        self.boss = None
        self.elite = False


class Boss:
    def __init__(self, level):
        self.level = level
        self.state = "move"
        self.atk_t = 2.0
        self.t = 0.0
        self.charge = None
        self.hitset = set()


class Game:
    def __init__(self):
        self.players = {}
        self.phase = "idle"
        self.timer = 0.0
        self.elapsed = 0.0
        self.level = 0
        self.mode = "raid"        # raid | endless | bossrush | defense
        self.reset_world()

    # ------------------------------------------------------------ lifecycle
    def reset_world(self):
        self.mobs = []
        self.proj = []
        self.coins = []
        self.zones = []
        self.tele = []
        self.fx = []
        self.nid = 1
        self.spawn_acc = -C.SPAWN_FIRST_DELAY
        self.boss_spawned = False
        self.boss_alive = False
        self.won = False
        self.paused = False
        self.magnet_pull = None   # player who grabbed a magnet core, gems & coins fly to them
        self.victory_t = None     # counts down after the boss dies
        self.cine = None          # current cinematic: boss intro / boss down
        self.chest = None
        self.gem_count = 0
        self.shake = 0.0
        self.sp_meteor_t = 2.0
        self.sp_lucky_t = 1.0
        self.elite_t = 28.0
        self.crate_t = 16.0
        self.swarm_t = 45.0
        self.wave = 1
        self.crystal_hp = 1500.0
        self.crystal_mhp = 1500.0

    def drop_gem(self, x, y, v):
        if self.gem_count >= 45:
            gems = [c for c in self.coins if c["h"] == 2]
            if gems:
                random.choice(gems)["v"] += v
                return
        self.gem_count += 1
        self.coins.append(dict(id=self.new_id(), x=x, y=y, v=v, h=2, life=C.GEM_LIFE))

    @property
    def bdef(self):
        return C.BOSSES[self.level]

    def new_id(self):
        self.nid += 1
        return self.nid

    def can_join(self):
        return self.phase in ("idle", "countdown", "playing")

    def add_player(self, pid, key, name, char, hair, gear, look, level=0, hero_id=None, hero_mult=1.0, mode="raid", pet_id=None):
        p = Player(pid, key, name, char, hair, gear, look, hero_id, hero_mult, pet_id=pet_id)
        if self.phase == "playing":
            alive = [q for q in self.players.values() if not q.dead]
            if alive:
                q = random.choice(alive)
                p.x, p.y = q.x + random.uniform(-60, 60), q.y + random.uniform(-60, 60)
            p.invuln = C.RESPAWN_INVULN
            p.recompute(self.bdef.get("special"))
            p.hp = p.mhp
        self.players[pid] = p
        if self.phase == "idle":
            self.level = max(0, min(len(C.BOSSES) - 1, level))
            self.mode = mode if mode in ("raid", "endless", "bossrush", "defense") else "raid"
            self.phase = "countdown"
            self.timer = C.COUNTDOWN
        self.fx.append(dict(k="banner", text=f"{name} đã vào trận!", small=1))
        return p

    def remove_player(self, pid):
        p = self.players.pop(pid, None)
        for m in self.mobs:
            if m.taunt == pid:
                m.taunt = None
            if m.target is p:
                m.target = None
        return p

    def update(self, dt):
        """Advance the simulation. Returns a list of finished-match results, or None."""
        if self.phase in ("countdown", "playing", "results") and not self.players:
            self.phase, self.timer = "idle", 0.0
            self.reset_world()
            return None
        if self.phase == "countdown":
            self.timer -= dt
            for p in self.players.values():
                self.move_player(p, dt)
            if self.timer <= 0:
                self.phase, self.timer, self.elapsed = "playing", 0.0, 0.0
                self.reset_world()
                for p in self.players.values():
                    p.full_reset()
                    p.recompute(self.bdef.get("special"))
                    p.hp = p.mhp
                sp_desc = self.bdef.get("specialDesc")
                self.fx.append(dict(k="banner", text=sp_desc or f"BẮT ĐẦU! Hạ {self.bdef['name']} để chiến thắng!"))
        elif self.phase == "playing":
            # level-up choices no longer pause the match — players pick in real time
            self.paused = False
            self.elapsed += dt
            self.timer = self.elapsed
            # cinematics: boss intro freezes the match, boss death plays in slow motion
            if self.cine:
                c = self.cine
                c["t"] += dt
                done = c["t"] >= c["T"]
                if c["k"] == "in":
                    self.elapsed -= dt
                    self.timer = self.elapsed
                    if done:
                        self.cine = None
                    return None
                dt *= C.BOSS_DOWN_SLOWMO
                if done:
                    self.cine = None
            self.step(dt)
            if self.victory_t is not None:
                self.update_chest(dt)
                self.victory_t -= dt
                if self.victory_t <= 0:
                    self.won = True
            lost = self.victory_t is None and (all(p.dead for p in self.players.values()) or (self.mode == "defense" and self.crystal_hp <= 0))
            if self.won or lost:
                if lost and self.mode == "endless" and self.wave >= 2:
                    self.won = True  # Endless rewards survival milestones!
                self.phase, self.timer = "results", float(C.RESULTS_TIME)
                msg = "CHIẾN THẮNG!" if self.won else ("Thánh Tinh đã vỡ..." if self.mode == "defense" and self.crystal_hp <= 0 else "Cả đội đã gục...")
                self.fx.append(dict(k="banner", text=msg))
                return self.results()
        elif self.phase == "results":
            self.timer -= dt
            if self.timer <= 0:
                self.phase = "idle"
                self.players.clear()
                self.reset_world()
        return None

    def results(self):
        res = []
        for p in sorted(self.players.values(), key=lambda q: -q.score):
            res.append(dict(id=p.id, key=p.key, name=p.name, char=p.char, score=int(p.score), kills=p.kills,
                            deaths=p.deaths, gold=int(p.gold), dmg=int(p.dmg), heal=int(p.heal),
                            bossDmg=int(p.boss_dmg), lvl=p.lvl, chestGold=p.chest[0], chestTickets=p.chest[1]))
        return dict(players=res, win=self.won, level=self.level, time=int(self.elapsed))

    # ------------------------------------------------------------ main step
    def step(self, dt):
        self.shake = max(0.0, self.shake - dt)
        sp = self.bdef.get("special")
        if sp == "meteor" and self.victory_t is None:
            self.sp_meteor_t -= dt
            if self.sp_meteor_t <= 0:
                self.sp_meteor_t = 1.6
                alive = [p for p in self.players.values() if not p.dead]
                if alive:
                    t = random.choice(alive)
                    mx = clamp(t.x + random.uniform(-260, 260), 80, C.ARENA_W - 80)
                    my = clamp(t.y + random.uniform(-220, 220), 80, C.ARENA_H - 80)
                    self.zones.append(dict(k=11, x=mx, y=my, r=135, t=1.15, T=1.15, dmg=self.bdef["dmg"], owner=None))
        elif sp == "goldrush" and self.victory_t is None:
            self.sp_lucky_t -= dt
            if self.sp_lucky_t <= 0:
                self.sp_lucky_t = 12.0
                lx, ly = random.uniform(300, C.ARENA_W - 300), random.uniform(250, C.ARENA_H - 250)
                self.zones.append(dict(k=12, x=lx, y=ly, r=190, t=11.5, T=11.5, acc=0.0, tick=0.8, dmg=0, owner=None))
        if self.mode == "bossrush":
            if not self.boss_spawned and self.elapsed >= 3.0:
                self.spawn_boss()
        elif self.mode == "endless":
            if not self.boss_alive and self.elapsed >= self.wave * 45.0:
                self.spawn_boss()
        elif not self.boss_spawned and self.elapsed >= self.bdef["spawn_at"]:
            self.spawn_boss()
        if self.victory_t is None and self.mode != "bossrush":
            self.spawn_mobs(dt)
            self.elite_t -= dt
            if self.elite_t <= 0:
                self.elite_t = 28.0
                self.spawn_elite()
            self.crate_t -= dt
            if self.crate_t <= 0:
                self.crate_t = 18.0
                cx = clamp(C.ARENA_W / 2 + random.uniform(-900, 900), 120, C.ARENA_W - 120)
                cy = clamp(C.ARENA_H / 2 + random.uniform(-560, 560), 120, C.ARENA_H - 120)
                # h=4: Survivor.io Supply Crate (touch to smash -> Meat / Magnet / Screen-Clear Bomb / Gold!)
                self.coins.append(dict(id=self.new_id(), x=cx, y=cy, v=0, h=4, life=40.0))
            self.swarm_t -= dt
            if self.swarm_t <= 0:
                self.swarm_t = 45.0
                hp, dmg = self.scale()
                for i in range(16):
                    if len(self.mobs) >= C.MAX_MOBS:
                        break
                    a = i * TAU / 16
                    alive = [p for p in self.players.values() if not p.dead]
                    if not alive:
                        break
                    t = random.choice(alive)
                    mx = clamp(t.x + math.cos(a) * 520, 40, C.ARENA_W - 40)
                    my = clamp(t.y + math.sin(a) * 420, 40, C.ARENA_H - 40)
                    self.mobs.append(Mob(self.new_id(), "bat" if self.elapsed > 30 else "slime", mx, my, hp * 0.75, dmg))
                self.fx.append(dict(k="banner", text="⚠ ĐÀN QUÁI KHỔNG LỒ ĐANG TỚI!", small=1))
        if self.mode == "defense" and self.victory_t is None:
            cx, cy = C.ARENA_W / 2, C.ARENA_H / 2
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - cx, m.y - cy) < m.r + 48:
                    if m.atk_cd <= 0:
                        m.atk_cd = C.MOB_ATTACK_CD
                        self.crystal_hp = max(0.0, self.crystal_hp - m.dmg)
                        self.fx.append(dict(k="ph", id=-1, v=int(m.dmg)))
        for p in self.players.values():
            self.update_player(p, dt)
        self.update_proj(dt)
        self.update_zones(dt)
        self.update_mobs(dt)
        self.update_tele(dt)
        self.update_coins(dt)
        self.mobs = [m for m in self.mobs if not m.dead]

    # ------------------------------------------------------------ spawning
    def scale(self):
        n = max(1, len(self.players))
        bd = self.bdef
        hp = (1 + self.elapsed / 60 * C.HP_TIME_SCALE) * (1 + C.HP_PLAYER_SCALE * (n - 1)) * bd["mob_hp"]
        dmg = (1 + self.elapsed / 60 * C.DMG_TIME_SCALE) * bd["mob_dmg"] * (2.0 if bd.get("special") == "glass" else 1.0)
        return hp, dmg

    def spawn_point(self, near=None, dmin=520, dmax=760):
        alive = [p for p in self.players.values() if not p.dead] or list(self.players.values())
        for _ in range(6):
            p = near or random.choice(alive)
            a = random.uniform(0, TAU)
            d = random.uniform(dmin, dmax)
            x = clamp(p.x + math.cos(a) * d, 40, C.ARENA_W - 40)
            y = clamp(p.y + math.sin(a) * d, 40, C.ARENA_H - 40)
            if all(math.hypot(x - q.x, y - q.y) > 320 for q in alive):
                return x, y
        return x, y

    def spawn_mobs(self, dt):
        n = max(1, len(self.players))
        warm = 1 + (C.WARMUP_SLOW - 1) * max(0.0, 1 - self.elapsed / C.WARMUP_TIME)
        interval = warm * max(C.SPAWN_MIN, C.SPAWN_BASE - self.elapsed * C.SPAWN_RAMP) / (1 + C.SPAWN_PLAYER_FACTOR * (n - 1))
        interval /= self.bdef["spawn"]
        if self.boss_alive:
            interval *= C.BOSS_SPAWN_RATE
        self.spawn_acc += dt
        hp, dmg = self.scale()
        while self.spawn_acc >= interval:
            self.spawn_acc -= interval
            if len(self.mobs) >= C.MAX_MOBS:
                continue
            kinds = [k for k in MOB_KINDS if C.MOBS[k]["from_t"] <= self.elapsed]
            kind = random.choices(kinds, weights=[C.MOB_WEIGHTS[k] for k in kinds])[0]
            x, y = self.spawn_point()
            if self.elapsed < 20:
                group = 1
            elif self.elapsed < C.WARMUP_TIME:
                group = random.randint(1, 2)
            else:
                base = 1 + int(self.elapsed / C.GROUP_GROWTH)
                group = min(C.GROUP_MAX, random.randint(max(1, base - 1), base + 1))
            if kind == "orc":
                group = 1
            for _ in range(group):
                m = Mob(self.new_id(), kind, x + random.uniform(-40, 40), y + random.uniform(-40, 40), hp, dmg)
                if self.bdef.get("special") == "turbo":
                    m.speed *= 1.45
                self.mobs.append(m)

    def spawn_elite(self):
        if len(self.mobs) >= C.MAX_MOBS:
            return
        hp, dmg = self.scale()
        x, y = self.spawn_point(dmin=480, dmax=680)
        kind = "orc" if self.elapsed > 45 else "goblin"
        m = Mob(self.new_id(), kind, x, y, hp * 3.5, dmg * 1.35)
        m.elite = True
        m.r = int(m.r * 1.45)
        m.gold = 35
        m.score = 220
        self.mobs.append(m)
        self.fx.append(dict(k="banner", text="⚡ Quái Tinh Anh xuất hiện! Hạ để nhận Nam Châm & XP lớn!", small=1))

    def spawn_boss(self):
        B, bd = C.BOSS, self.bdef
        n = max(1, len(self.players))
        sp = bd.get("special")
        count = 2 if sp == "twin" else 1
        x, y = self.spawn_point(dmin=450, dmax=600)
        for i in range(count):
            bx = clamp(x + (i - 0.5) * 180 if count == 2 else x, 100, C.ARENA_W - 100)
            m = Mob(self.new_id(), "orc", bx, y, 1, 1)
            m.k, m.ki = "boss", 9
            m.mhp = m.hp = bd["hp"] * (1 + B["player_scale"] * (n - 1))
            m.r, m.speed, m.dmg = bd["r"], bd["speed"] * (1.35 if sp == "turbo" else 1.0), bd["dmg"] * (2.0 if sp == "glass" else 1.0)
            m.gold, m.score = B["gold"] * (4 if sp == "goldrush" else 1), B["score"]
            m.boss = Boss(self.level)
            self.mobs.append(m)
        self.boss_spawned = self.boss_alive = True
        self.cine = dict(k="in", t=0.0, T=C.BOSS_INTRO_TIME, x=x, y=y)
        self.fx.append(dict(k="banner", text=f"⚠ {'SONG TRÙM ' if count == 2 else ''}{bd['name']} xuất hiện!", boss=1))
        self.shake = 0.6

    # ------------------------------------------------------------ players
    def move_player(self, p, dt):
        if p.dead:
            return
        if p.dash_t > 0:
            p.dash_t -= dt
            vx, vy = p.dash_dir[0] * p.speed * C.DASH["mult"], p.dash_dir[1] * p.speed * C.DASH["mult"]
        else:
            nx, ny = norm(p.mx, p.my)
            sp = p.speed * (0.75 if p.fort_t > 0 else 1) * (1.35 if p.haste_t > 0 else 1) * (0.6 if p.slow_t > 0 else 1)
            vx, vy = nx * sp, ny * sp
        p.x = clamp(p.x + vx * dt, C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
        p.y = clamp(p.y + vy * dt, C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)

    def update_player(self, p, dt):
        for t in ("atk_cd", "dash_cd", "sk_cd", "sk2_cd", "invuln", "fort_t", "hurt_t", "rage_t", "haste_t", "slow_t"):
            setattr(p, t, max(0.0, getattr(p, t) - dt))
        if p.combo_t > 0:
            p.combo_t -= dt
            if p.combo_t <= 0:
                p.combo = 0
        if p.dead:
            p.dead_t -= dt
            if p.dead_t <= 0:
                self.respawn(p)
            return
        self.move_player(p, dt)
        self.update_specials(p, dt)
        # whirl skill ticks
        if p.whirl_t > 0 and p.whirl_sk:
            sk = p.whirl_sk
            p.whirl_t -= dt
            p.whirl_acc += dt
            while p.whirl_acc >= sk["tick"]:
                p.whirl_acc -= sk["tick"]
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                        dx, dy = norm(m.x - p.x, m.y - p.y)
                        self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * 40, dy * 40))
        # gatling skill ticks
        if p.gat_t > 0 and p.gat_sk:
            sk = p.gat_sk
            p.gat_t -= dt
            p.gat_acc += dt
            while p.gat_acc >= sk["tick"]:
                p.gat_acc -= sk["tick"]
                a = p.a + random.uniform(-0.14, 0.14)
                ca, sa = math.cos(a), math.sin(a)
                self.proj.append(dict(id=self.new_id(), k=sk.get("proj", "bullet"), x=p.x + ca * 20, y=p.y + sa * 20,
                                      vx=ca * sk["speed"], vy=sa * sk["speed"], life=0.8, r=7,
                                      dmg=p.atk * sk["mult"], owner=p, pierce=1, hit=set(), splash=0, a=a))
        # spiral bullet-hell skill ticks
        if p.spiral_t > 0 and p.spiral_sk:
            sk = p.spiral_sk
            p.spiral_t -= dt
            p.spiral_acc += dt
            while p.spiral_acc >= sk["tick"]:
                p.spiral_acc -= sk["tick"]
                p.spiral_a += 0.36
                arms = sk.get("arms", 4)
                for i in range(arms):
                    a = p.spiral_a + i * TAU / arms
                    ca, sa = math.cos(a), math.sin(a)
                    self.proj.append(dict(id=self.new_id(), k=sk.get("proj", "orb"), x=p.x + ca * 18, y=p.y + sa * 18,
                                          vx=ca * sk["speed"], vy=sa * sk["speed"], life=0.95, r=8,
                                          dmg=p.atk * sk["mult"], owner=p, pierce=sk.get("pierce", 1),
                                          hit=set(), splash=sk.get("splash", 0), slow=sk.get("slow", 0), a=a))
        if p.firing and p.atk_cd <= 0:
            self.attack(p)

    def press_dash(self, p, seq):
        if p.dash_seq is None:
            p.dash_seq = seq
            return
        if seq == p.dash_seq:
            return
        p.dash_seq = seq
        if p.dead or p.dash_cd > 0 or self.paused or self.phase not in ("playing", "countdown"):
            return
        d = norm(p.mx, p.my)
        if d == (0.0, 0.0):
            d = (math.cos(p.a), math.sin(p.a))
        p.dash_dir = d
        p.dash_t = C.DASH["time"]
        p.dash_cd = p.d["dash_cd"] * p.cdr
        self.fx.append(dict(k="dash", id=p.id))

    def press_skill(self, p, seq):
        if p.sk_seq is None:
            p.sk_seq = seq
            return
        if seq == p.sk_seq:
            return
        p.sk_seq = seq
        if p.dead or p.sk_cd > 0 or self.paused or self.phase != "playing":
            return
        self.skill(p)

    def press_skill2(self, p, seq):
        if p.sk2_seq is None:
            p.sk2_seq = seq
            return
        if seq == p.sk2_seq:
            return
        p.sk2_seq = seq
        if p.dead or p.sk2_cd > 0 or self.paused or self.phase != "playing":
            return
        self.skill2(p)

    def respawn(self, p):
        p.dead = False
        p.hp = p.mhp
        p.invuln = C.RESPAWN_INVULN
        alive = [q for q in self.players.values() if not q.dead and q is not p]
        if alive:
            q = random.choice(alive)
            p.x, p.y = q.x, q.y
        else:
            p.x, p.y = C.ARENA_W / 2, C.ARENA_H / 2
        self.fx.append(dict(k="respawn", id=p.id))

    def hurt_player(self, p, dmg):
        if p.dead or p.invuln > 0 or p.dash_t > 0 or self.phase != "playing":
            return False
        if p.shield_up:
            p.shield_up = False
            lv = p.ups.get("shield", 1)
            p.shield_t = C.SHIELD_CD[min(len(C.SHIELD_CD) - 1, max(0, lv - 1))]
            p.invuln = 0.5
            self.fx.append(dict(k="shieldbreak", id=p.id, x=int(p.x), y=int(p.y)))
            return False
        if p.fort_t > 0:
            blocked = dmg * p.fort_reduce
            dmg -= blocked
            p.score += blocked * C.BLOCK_SCORE
        p.hp -= dmg
        p.hurt_t = 0.25
        self.fx.append(dict(k="ph", id=p.id, v=int(dmg)))
        th = p.ups.get("thorns", 0)
        if th and p.thorn_cd <= 0:
            p.thorn_cd = C.THORNS["cd"]
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < C.THORNS["radius"] + m.r:
                    self.hurt_mob(m, p.atk * C.THORNS["mult"][th - 1], p)
            self.fx.append(dict(k="thorn", x=int(p.x), y=int(p.y)))
        if p.hp <= 0 and p.ups.get("revive") and not p.revive_used:
            p.revive_used = True
            p.hp = p.mhp * 0.5
            p.invuln = 2.0
            self.fx.append(dict(k="revive", id=p.id, x=int(p.x), y=int(p.y)))
            self.fx.append(dict(k="banner", text=f"{p.name} hồi sinh nhờ Phượng Hoàng!", small=1))
        if p.hp <= 0:
            p.hp = 0
            p.dead = True
            p.dead_t = C.RESPAWN_TIME
            p.deaths += 1
            lost = p.gold * C.DEATH_GOLD_LOSS
            p.gold -= lost
            p.whirl_t = p.fort_t = p.gat_t = p.spiral_t = p.rage_t = 0
            self.fx.append(dict(k="pdie", id=p.id, x=int(p.x), y=int(p.y), lost=int(lost)))
        return True

    def attack(self, p):
        at = p.d["attack"]
        rage = 1.55 if p.rage_t > 0 else 1.0
        p.atk_cd = at["cd"] / (p.aspd * rage)
        self.fx.append(dict(k="atk", id=p.id, a=round(p.a, 2)))
        self.attack_once(p, p.a)
        lv = p.ups.get("double", 0)
        if lv and random.random() < C.DOUBLE_CHANCE[lv - 1]:
            self.attack_once(p, p.a + (0.22 if at["type"] == "proj" else 0.0))
            self.fx.append(dict(k="dbl", id=p.id))

    def attack_once(self, p, a):
        at = p.d["attack"]
        rage = 1.55 if p.rage_t > 0 else 1.0
        ca, sa = math.cos(a), math.sin(a)
        if at["type"] == "melee":
            half = math.radians(at["arc"]) / 2
            for m in self.mobs:
                if m.dead:
                    continue
                dx, dy = m.x - p.x, m.y - p.y
                dist = math.hypot(dx, dy)
                if dist < at["range"] + m.r and (dist < m.r + C.PLAYER_RADIUS or ang_diff(math.atan2(dy, dx), a) <= half):
                    self.hurt_mob(m, p.atk * at["mult"] * rage, p, knock=(ca * at["knock"], sa * at["knock"]))
        else:
            cnt = at.get("count", 1)
            sp = at.get("spread", 0.0)
            for i in range(cnt):
                aa = a + (i - (cnt - 1) / 2) * (sp / max(1, cnt - 1)) if cnt > 1 else a
                ca, sa = math.cos(aa), math.sin(aa)
                self.proj.append(dict(id=self.new_id(), k=at["proj"], x=p.x + ca * 20, y=p.y + sa * 20,
                                      vx=ca * at["speed"], vy=sa * at["speed"], life=at["life"], r=at["radius"],
                                      dmg=p.atk * at["mult"] * rage, owner=p, pierce=at.get("pierce", 0), hit=set(),
                                      splash=at.get("splash", 0), slow=at.get("slow", 0), a=aa))

    # ------------------------------------------------------------ levels & upgrades
    def gain_xp(self, p, amount):
        if p.dead and amount < 10:
            return
        p.xp += amount * p.base_xpf
        while p.xp >= p.xp_next:
            p.xp -= p.xp_next
            p.lvl += 1
            p.xp_next = int(C.XP_FIRST + 5 * (p.lvl - 1) + 0.35 * (p.lvl - 1) ** 2)
            p.pending.append(self.roll_upgrades(p))
            if not p.dead:
                p.hp = min(p.mhp, p.hp + p.mhp * C.LEVEL_HEAL)
            self.fx.append(dict(k="lvl", id=p.id, lv=p.lvl))
            if p.lvl >= 40 and not p.evolved:
                self.evolve_hero(p)

    def evolve_hero(self, p):
        sks = {k for k, v in p.ups.items() if v > 0 and C.UPGRADES.get(k, {}).get("kind") == "skill"}
        if sks & {"blackhole", "timestop"} and sks & {"zap", "autobeam", "chain_crit"}:
            evo = ("vortex_storm", "Bão Lôi Hố Đen")
        elif sks & {"blade", "skyspear", "chain_crit", "boom"} and len(sks & {"blade", "skyspear", "chain_crit", "boom"}) >= 2:
            evo = ("eternal_blades", "Thiên Kiếm Vĩnh Hằng")
        elif sks & {"orbit", "star", "shockwave"} and sks & {"nova", "poison"}:
            evo = ("elemental_cataclysm", "Địa Ngục Hỏa Băng")
        elif sks & {"drone", "shield", "revive", "thorns"} and len(sks & {"drone", "shield", "revive", "thorns"}) >= 2:
            evo = ("divine_fortress", "Pháo Đài Thần Thánh")
        elif sks & {"vamp", "double"}:
            evo = ("crimson_emperor", "Huyết Đế Bất Diệt")
        else:
            evo = ("chaos_supernova", "Hỗn Mang Vô Cực")
        p.evolved = evo
        p.recompute(self.bdef.get("special"))
        p.hp = p.mhp
        p.invuln = max(p.invuln, 3.0)
        self.fx.append(dict(k="genesis_fx", x=int(p.x), y=int(p.y), r=380, pts=[[int(p.x), int(p.y)]]))
        self.fx.append(dict(k="banner", text=f"🌟 {p.name} TIẾN HÓA CẤP 40 — HỢP NHẤT: {evo[1]}!", boss=1))
        self.shake = max(self.shake, 0.5)

    def roll_upgrades(self, p):
        owned_skills = [k for k, v in p.ups.items() if v > 0 and C.UPGRADES.get(k, {}).get("kind") == "skill"]
        maxed_skills = [k for k in owned_skills if p.ups.get(k, 0) >= C.UPGRADES[k]["max"]]
        can_mix = len(maxed_skills) >= 4
        full_skills = len(owned_skills) >= 4
        pool = [k for k, u in C.UPGRADES.items()
                if not u.get("filler") and p.ups.get(k, 0) < u["max"]
                and (u["kind"] != "skill" or not full_skills or k in owned_skills)
                and (u["kind"] != "fusion" or can_mix or p.ups.get(k, 0) > 0)]
        weights = [3.2 if C.UPGRADES[k]["kind"] == "fusion" else (1.0 if C.UPGRADES[k]["kind"] == "stat" else 1.15) for k in pool]
        picks = []
        # Guarantee at least 1 Fusion (Mix) card when player has 4 maxed skills!
        if can_mix:
            fusions = [k for k in pool if C.UPGRADES[k]["kind"] == "fusion" and p.ups.get(k, 0) == 0]
            if fusions:
                fk = random.choice(fusions)
                picks.append(fk)
                idx = pool.index(fk)
                pool.pop(idx)
                weights.pop(idx)
        while pool and len(picks) < 3:
            k = random.choices(pool, weights=weights)[0]
            i = pool.index(k)
            pool.pop(i)
            weights.pop(i)
            picks.append(k)
        while len(picks) < 3:
            picks.append("gold")
        return picks

    def pick_upgrade(self, p, idx):
        if not p.pending or not isinstance(idx, int) or not 0 <= idx < len(p.pending[0]):
            return
        k = p.pending.pop(0)[idx]
        p.pick_t = 0.0
        if k == "gold" or p.ups.get(k, 0) >= C.UPGRADES[k]["max"]:
            p.gold += 25
        else:
            is_new_fusion = C.UPGRADES[k].get("kind") == "fusion" and p.ups.get(k, 0) == 0
            if is_new_fusion:
                # Consume 2 maxed base skills to fuse into the new Lv.1 Fused Skill!
                maxed = [sk for sk, v in list(p.ups.items()) if C.UPGRADES.get(sk, {}).get("kind") == "skill" and v >= C.UPGRADES[sk]["max"]]
                sacrificed = []
                for sk in maxed[:2]:
                    del p.ups[sk]
                    sacrificed.append(C.UPGRADES[sk]["name"])
                p.ups[k] = 1
                self.fx.append(dict(k="genesis_fx", x=int(p.x), y=int(p.y), r=300, pts=[[int(p.x), int(p.y)]]))
                self.fx.append(dict(k="banner", text=f"✨ DUNG HỢP ({' + '.join(sacrificed)}) → {C.UPGRADES[k]['name']} Cấp 1!", boss=1))
            else:
                p.ups[k] = min(C.UPGRADES[k]["max"], p.ups.get(k, 0) + 1)
            p.recompute(self.bdef.get("special"))
            if k == "hp" and not p.dead:
                p.hp = min(p.mhp, p.hp + p.mhp * 0.20)
            if k == "shield":
                p.shield_up = True
                p.shield_t = 0.0
            # Check Survivor.io Red Weapon Evolution (skill Lv 3 + paired passive!)
            for sk, (pas, ename, _desc) in C.EVO_RECIPES.items():
                if sk not in p.red_evos and p.ups.get(sk, 0) >= 3 and p.ups.get(pas, 0) >= 1:
                    p.red_evos.add(sk)
                    self.fx.append(dict(k="genesis_fx", x=int(p.x), y=int(p.y), r=240, pts=[[int(p.x), int(p.y)]]))
                    self.fx.append(dict(k="banner", text=f"🔴 ĐỘT PHÁ VŨ KHÍ ĐỎ: {ename}!", boss=1))
        if p.pending:
            p.pending[0] = self.roll_upgrades(p)
        self.fx.append(dict(k="pick", id=p.id, u=k))

    def update_specials(self, p, dt):
        u = p.ups
        p.thorn_cd = max(0.0, p.thorn_cd - dt)
        if u.get("regen"):
            p.hp = min(p.mhp, p.hp + p.mhp * 0.015 * u["regen"] * dt)
        # ---- Fused Skills (Mix from 4 maxed skills -> Lv 1..3 ultra-powerful!) ----
        mix_t = getattr(p, "_mix_t", 0.0) - dt
        if mix_t <= 0:
            fired = False
            lv_sn = u.get("mix_supernova", 0)
            if lv_sn:
                fired = True
                mult = [4.2, 6.0, 8.5][min(lv_sn, 3) - 1]
                pts = []
                for i in range(4):
                    a = self.elapsed + i * TAU / 4
                    sx, sy = clamp(p.x + math.cos(a) * 165, 30, C.ARENA_W - 30), clamp(p.y + math.sin(a) * 165, 30, C.ARENA_H - 30)
                    pts.append([int(sx), int(sy)])
                    self.fx.append(dict(k="spear_hit", x=int(sx), y=int(sy), r=110))
                self.fx.append(dict(k="genesis_fx", x=int(p.x), y=int(p.y), r=320, pts=pts))
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - p.x, m.y - p.y) <= 320 + m.r:
                        self.hurt_mob(m, p.atk * mult, p, crit=True)
            lv_ab = u.get("mix_abyss_storm", 0)
            if lv_ab:
                fired = True
                mult = [3.6, 5.2, 7.4][min(lv_ab, 3) - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 480]
                if near:
                    cx, cy = near[0].x, near[0].y
                    self.zones.append(dict(k=5, x=cx, y=cy, r=165, t=2.2, T=2.2, acc=0.0, tick=0.45, dmg=p.atk * 1.1, owner=p.id))
                    for m in random.sample(near, min(len(near), 4 + lv_ab * 3)):
                        self.fx.append(dict(k="zap", x=int(m.x), y=int(m.y)))
                        self.hurt_mob(m, p.atk * mult, p, crit=True)
            lv_bt = u.get("mix_blade_tempest", 0)
            if lv_bt:
                fired = True
                mult = [3.4, 5.0, 7.2][min(lv_bt, 3) - 1]
                cnt = 6 + lv_bt * 3
                for i in range(cnt):
                    a = self.elapsed * 2 + i * TAU / cnt
                    self.projs.append(Proj(self.new_id(), p.id, "wave", p.x, p.y, math.cos(a) * 620, math.sin(a) * 620, p.atk * mult, 18, 0.95, pierce=True))
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 340][:4]
                if near:
                    pts = [[int(p.x), int(p.y)]] + [[int(m.x), int(m.y)] for m in near]
                    self.fx.append(dict(k="slash_chain", pts=pts))
                    for m in near:
                        self.hurt_mob(m, p.atk * mult, p, crit=True)
            lv_be = u.get("mix_blood_eclipse", 0)
            if lv_be:
                fired = True
                mult = [3.8, 5.5, 8.0][min(lv_be, 3) - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 380][:5 + lv_be * 3]
                if near:
                    self.fx.append(dict(k="drain_fx", x=int(p.x), y=int(p.y), r=380, pts=[[int(m.x), int(m.y)] for m in near]))
                    for m in near:
                        self.hurt_mob(m, p.atk * mult, p, crit=True)
                    heal = p.mhp * ([0.12, 0.16, 0.22][min(lv_be, 3) - 1])
                    p.hp = min(p.mhp, p.hp + heal)
                    self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(heal)))
            mix_t = 1.9 if fired else 0.4
        p._mix_t = mix_t
        lv = u.get("orbit", 0)
        if lv:
            O = C.ORBIT
            red = "orbit" in p.red_evos
            n = 6 if red else lv + 1
            rad = O["radius"] * (1.55 if red else 1.0)
            base = self.elapsed * O["speed"] * (1.7 if red else 1.0)
            orbs = [(p.x + math.cos(base + i * TAU / n) * rad, p.y - 16 + math.sin(base + i * TAU / n) * rad)
                    for i in range(n)]
            t = self.elapsed
            for m in self.mobs:
                if m.dead or t - p.orbit_hits.get(m.id, -9) < O["hit_cd"] * (0.65 if red else 1.0):
                    continue
                if abs(m.x - p.x) > rad + 60 or abs(m.y - p.y) > rad + 60:
                    continue
                for ox, oy in orbs:
                    if math.hypot(m.x - ox, m.y - oy) < O["hit_r"] + m.r:
                        p.orbit_hits[m.id] = t
                        self.hurt_mob(m, p.atk * O["mult"] * (1.9 if red else 1.0), p, crit=red)
                        break
            if len(p.orbit_hits) > 300:
                p.orbit_hits = {k: v for k, v in p.orbit_hits.items() if t - v < 1}
        lv = u.get("zap", 0)
        if lv:
            p.zap_t -= dt
            if p.zap_t <= 0:
                red = "zap" in p.red_evos
                p.zap_t = 0.85 if red else C.ZAP["every"][min(lv, 3) - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < C.ZAP["range"]]
                for m in random.sample(near, min(len(near), 6 if red else C.ZAP["count"][min(lv, 3) - 1])):
                    self.fx.append(dict(k="zap", x=int(m.x), y=int(m.y)))
                    self.hurt_mob(m, p.atk * C.ZAP["mult"] * (1.6 if red else 1.0), p, crit=red)
        lv = u.get("nova", 0)
        if lv:
            p.nova_t -= dt
            if p.nova_t <= 0:
                red = "nova" in p.red_evos
                p.nova_t = 2.4 if red else C.NOVA["every"]
                r = 285 if red else C.NOVA["radius"][min(lv, 3) - 1]
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < r + m.r:
                        m.slow = C.NOVA["slow"] * (1.6 if red else 1.0)
                        self.hurt_mob(m, p.atk * C.NOVA["mult"][min(lv, 3) - 1] * (1.7 if red else 1.0), p, crit=red)
                self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=r))
        # ---- 5 new upgrade skills ----
        lv = u.get("blade", 0)
        if lv:
            p.blade_t -= dt
            if p.blade_t <= 0:
                red = "blade" in p.red_evos
                p.blade_t = 1.05 if red else C.BLADE["every"][min(lv, 3) - 1]
                tgt = min((m for m in self.mobs if not m.dead), key=lambda m: (m.x - p.x) ** 2 + (m.y - p.y) ** 2, default=None)
                base_a = math.atan2(tgt.y - p.y, tgt.x - p.x) if tgt else p.a
                cnt = 5 if red else C.BLADE["count"][min(lv, 3) - 1]
                for i in range(cnt):
                    a = base_a + (i - (cnt - 1) / 2) * 0.28
                    self.proj.append(dict(id=self.new_id(), k="blade", x=p.x, y=p.y, vx=math.cos(a) * C.BLADE["speed"],
                                          vy=math.sin(a) * C.BLADE["speed"], life=C.BLADE["life"], r=20 if red else 16,
                                          dmg=p.atk * C.BLADE["mult"] * (1.9 if red else 1.0), owner=p, pierce=10 if red else 6, hit=set(), splash=0, crit=red, a=a))
        lv = u.get("boom", 0)
        if lv:
            p.boom_t -= dt
            if p.boom_t <= 0:
                red = "boom" in p.red_evos
                p.boom_t = 1.2 if red else C.BOOMERANG["every"][min(lv, 3) - 1]
                tgt = min((m for m in self.mobs if not m.dead), key=lambda m: (m.x - p.x) ** 2 + (m.y - p.y) ** 2, default=None)
                base_a = math.atan2(tgt.y - p.y, tgt.x - p.x) if tgt else p.a
                cnt = 5 if red else C.BOOMERANG["count"][min(lv, 3) - 1]
                for i in range(cnt):
                    a = base_a + i * TAU / cnt
                    self.proj.append(dict(id=self.new_id(), k="boom", x=p.x, y=p.y, vx=math.cos(a) * C.BOOMERANG["speed"],
                                          vy=math.sin(a) * C.BOOMERANG["speed"], life=C.BOOMERANG["life"], T=C.BOOMERANG["life"],
                                          r=16 if red else 14, dmg=p.atk * C.BOOMERANG["mult"] * (1.8 if red else 1.0), owner=p, pierce=20, hit=set(), splash=0, ret=True, crit=red, a=a))
        lv = u.get("star", 0)
        if lv:
            p.star_t -= dt
            if p.star_t <= 0:
                p.star_t = C.STAR["every"][lv - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 520]
                for m in random.sample(near, min(len(near), C.STAR["count"][lv - 1])):
                    self.zones.append(dict(k=1, x=m.x, y=m.y, r=C.STAR["radius"], t=C.STAR["delay"], T=C.STAR["delay"],
                                           dmg=p.atk * C.STAR["mult"], owner=p))
        lv = u.get("poison", 0)
        if lv:
            p.poison_t -= dt
            if p.poison_t <= 0 and (abs(p.mx) > 0.1 or abs(p.my) > 0.1):
                p.poison_t = C.POISON["every"]
                self.zones.append(dict(k=2, x=p.x, y=p.y, r=C.POISON["radius"][lv - 1], t=C.POISON["dur"][lv - 1],
                                       T=C.POISON["dur"][lv - 1], acc=0.0, tick=C.POISON["tick"],
                                       dmg=p.atk * C.POISON["mult"][lv - 1], owner=p))
        lv = u.get("shield", 0)
        if lv and not p.shield_up:
            p.shield_t -= dt
            if p.shield_t <= 0:
                p.shield_up = True
        # ---- 8 new core upgrade skills ----
        lv = u.get("blackhole", 0)
        if lv:
            p.bh_t -= dt
            if p.bh_t <= 0:
                p.bh_t = C.UP_BLACKHOLE["every"][lv - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 480]
                if near:
                    m = random.choice(near)
                    self.zones.append(dict(k=5, x=m.x, y=m.y, r=C.UP_BLACKHOLE["radius"][lv - 1],
                                           t=C.UP_BLACKHOLE["dur"][lv - 1], T=C.UP_BLACKHOLE["dur"][lv - 1],
                                           acc=0.0, tick=0.22, pull=C.UP_BLACKHOLE["pull"],
                                           dmg=p.atk * C.UP_BLACKHOLE["mult"][lv - 1], owner=p))
        lv = u.get("autobeam", 0)
        if lv:
            p.beam_t -= dt
            if p.beam_t <= 0:
                p.beam_t = C.UP_AUTOBEAM["every"][lv - 1]
                tgt = min((m for m in self.mobs if not m.dead), key=lambda m: (m.x - p.x) ** 2 + (m.y - p.y) ** 2, default=None)
                base_a = math.atan2(tgt.y - p.y, tgt.x - p.x) if tgt else p.a
                n = C.UP_AUTOBEAM["beams"][lv - 1]
                for i in range(n):
                    a = base_a + (i - (n - 1) / 2) * 0.35 if n > 1 else base_a
                    x2, y2 = p.x + math.cos(a) * C.UP_AUTOBEAM["len"], p.y + math.sin(a) * C.UP_AUTOBEAM["len"]
                    for m in self.mobs:
                        if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < C.UP_AUTOBEAM["width"] / 2 + m.r:
                            self.hurt_mob(m, p.atk * C.UP_AUTOBEAM["mult"][lv - 1], p)
                    self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=C.UP_AUTOBEAM["width"]))
        lv = u.get("drone", 0)
        if lv:
            p.drone_t -= dt
            if p.drone_t <= 0:
                p.drone_t = C.UP_DRONE["every"][lv - 1]
                tx = clamp(p.x + random.uniform(-45, 45), 40, C.ARENA_W - 40)
                ty = clamp(p.y + random.uniform(-45, 45), 40, C.ARENA_H - 40)
                self.zones.append(dict(k=6, x=tx, y=ty, r=26, t=C.UP_DRONE["dur"][lv - 1], T=C.UP_DRONE["dur"][lv - 1],
                                       acc=C.UP_DRONE["fire_cd"][lv - 1], tick=C.UP_DRONE["fire_cd"][lv - 1],
                                       range=C.UP_DRONE["range"], proj="orb", dmg=p.atk * C.UP_DRONE["mult"][lv - 1], owner=p))
        lv = u.get("vamp", 0)
        if lv:
            p.vamp_t -= dt
            if p.vamp_t <= 0:
                p.vamp_t = C.UP_VAMP["every"][lv - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < C.UP_VAMP["radius"] + m.r]
                if near:
                    near.sort(key=lambda m: math.hypot(m.x - p.x, m.y - p.y))
                    picked = near[:C.UP_VAMP["targets"][lv - 1]]
                    tot, pts = 0.0, []
                    for m in picked:
                        dmg = p.atk * C.UP_VAMP["mult"][lv - 1]
                        self.hurt_mob(m, dmg, p)
                        tot += dmg
                        pts.append([int(m.x), int(m.y)])
                    amt = min(p.mhp - p.hp, max(p.mhp * 0.04, tot * C.UP_VAMP["heal_ratio"]))
                    p.hp += amt
                    if amt > 0:
                        self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
                    self.fx.append(dict(k="drain_fx", x=int(p.x), y=int(p.y), pts=pts, r=C.UP_VAMP["radius"]))
        lv = u.get("skyspear", 0)
        if lv:
            p.spear_t -= dt
            if p.spear_t <= 0:
                p.spear_t = C.UP_SKYSPEAR["every"][lv - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 500]
                for i, m in enumerate(random.sample(near, min(len(near), C.UP_SKYSPEAR["count"][lv - 1]))):
                    delay = 0.25 + i * 0.1
                    self.zones.append(dict(k=8, x=m.x, y=m.y, r=68, t=delay, T=delay,
                                           dmg=p.atk * C.UP_SKYSPEAR["mult"][lv - 1], stun=C.UP_SKYSPEAR["stun"], owner=p))
        lv = u.get("shockwave", 0)
        if lv:
            p.shock_t -= dt
            if p.shock_t <= 0:
                p.shock_t = C.UP_SHOCKWAVE["every"][lv - 1]
                r = C.UP_SHOCKWAVE["radius"][lv - 1]
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < r + m.r:
                        dx, dy = norm(m.x - p.x, m.y - p.y)
                        self.hurt_mob(m, p.atk * C.UP_SHOCKWAVE["mult"][lv - 1], p, knock=(dx * C.UP_SHOCKWAVE["knock"], dy * C.UP_SHOCKWAVE["knock"]))
                self.fx.append(dict(k="slam", x=int(p.x), y=int(p.y), r=r))
        lv = u.get("chain_crit", 0)
        if lv:
            p.ccrit_t -= dt
            if p.ccrit_t <= 0:
                p.ccrit_t = C.UP_CHAINCRIT["every"][lv - 1]
                near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < C.UP_CHAINCRIT["radius"] + m.r]
                if near:
                    near.sort(key=lambda m: math.hypot(m.x - p.x, m.y - p.y))
                    pts = [[int(p.x), int(p.y)]]
                    hits = C.UP_CHAINCRIT["hits"][lv - 1]
                    for i in range(hits):
                        alive_near = [m for m in near if not m.dead]
                        if not alive_near:
                            break
                        m = alive_near[i % len(alive_near)]
                        self.hurt_mob(m, p.atk * C.UP_CHAINCRIT["mult"][lv - 1], p, crit=(i == hits - 1))
                        pts.append([int(m.x), int(m.y)])
                    self.fx.append(dict(k="slash_chain", pts=pts))
        lv = u.get("timestop", 0)
        if lv:
            p.tstop_t -= dt
            if p.tstop_t <= 0:
                p.tstop_t = C.UP_TIMESTOP["every"][lv - 1]
                self.zones.append(dict(k=7, x=p.x, y=p.y, r=C.UP_TIMESTOP["radius"][lv - 1],
                                       t=C.UP_TIMESTOP["dur"][lv - 1], T=C.UP_TIMESTOP["dur"][lv - 1],
                                       acc=0.0, tick=0.25, dmg=p.atk * C.UP_TIMESTOP["mult"][lv - 1], owner=p))
                self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=C.UP_TIMESTOP["radius"][lv - 1]))
        # ---- Battle Pet Companion AI ----
        if p.pet_id and p.pet_id in C.PETS:
            pd = C.PETS[p.pet_id]
            p.pet_t -= dt
            if p.pet_t <= 0:
                p.pet_t = pd["cd"]
                px, py = p.x - 36, p.y - 26
                tgt = min((m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 520),
                          key=lambda m: (m.x - p.x) ** 2 + (m.y - p.y) ** 2, default=None)
                pk = pd["kind"]
                if pk == "heal":
                    frac = 0.05 if p.pet_id == "sakuradeer" else 0.04
                    amt = min(p.mhp - p.hp, p.mhp * frac)
                    p.hp += amt
                    if amt > 0:
                        self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
                elif tgt:
                    a = math.atan2(tgt.y - py, tgt.x - px)
                    if pk == "zap":
                        targets = [tgt]
                        if p.pet_id == "thunderwolf":
                            extra = [m for m in self.mobs if not m.dead and m is not tgt and math.hypot(m.x - p.x, m.y - p.y) < 500]
                            if extra:
                                targets.append(random.choice(extra))
                        for m in targets:
                            self.fx.append(dict(k="zap", x=int(m.x), y=int(m.y)))
                            self.hurt_mob(m, p.atk * pd["atk"], p)
                    elif pk == "quake":
                        for m in self.mobs:
                            if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 185:
                                self.hurt_mob(m, p.atk * pd["atk"], p)
                                m.stun = max(m.stun, 0.85)
                        self.fx.append(dict(k="slam", x=int(p.x), y=int(p.y), r=185, col="#51cf66"))
                    elif pk == "slash":
                        x2, y2 = px + math.cos(a) * 320, py + math.sin(a) * 320
                        for m in self.mobs:
                            if not m.dead and seg_dist(m.x, m.y, px, py, x2, y2) < 42 + m.r:
                                self.hurt_mob(m, p.atk * pd["atk"], p, crit=True)
                        self.fx.append(dict(k="slash_chain", pts=[[int(px), int(py)], [int(x2), int(y2)]]))
                    elif pk == "drain":
                        self.hurt_mob(tgt, p.atk * pd["atk"], p)
                        amt = min(p.mhp - p.hp, p.mhp * 0.03)
                        p.hp += amt
                        self.fx.append(dict(k="drain_fx", x=int(px), y=int(py), r=110, pts=[[int(tgt.x), int(tgt.y)]]))
                        if amt > 0:
                            self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
                    elif pk == "nova":
                        for m in self.mobs:
                            if not m.dead and math.hypot(m.x - tgt.x, m.y - tgt.y) < 190:
                                self.hurt_mob(m, p.atk * pd["atk"], p, crit=True)
                        self.fx.append(dict(k="nova", x=int(tgt.x), y=int(tgt.y), r=190))
                    elif pk == "jackpot":
                        # Exclusive Slotbound Champion Pet: Golden Jackpot Laser + 3 Homing Star Orbs + 3% Heal!
                        amt = min(p.mhp - p.hp, p.mhp * 0.03)
                        p.hp += amt
                        x2, y2 = px + math.cos(a) * 560, py + math.sin(a) * 560
                        for m in self.mobs:
                            if not m.dead and seg_dist(m.x, m.y, px, py, x2, y2) < 34 + m.r:
                                self.hurt_mob(m, p.atk * pd["atk"], p, crit=True)
                        self.fx.append(dict(k="laser", x1=int(px), y1=int(py), x2=int(x2), y2=int(y2), w=28, col="#ffd43b"))
                        for j in (-1, 0, 1):
                            aa = a + j * 0.28
                            self.proj.append(dict(id=self.new_id(), k="orb", x=px, y=py, vx=math.cos(aa) * 640, vy=math.sin(aa) * 640,
                                                  life=1.1, r=10, dmg=p.atk * pd["atk"] * 0.55, owner=p, pierce=0, hit=set(), splash=48, homing=True, a=aa))
                    elif pk == "laser":
                        x2, y2 = px + math.cos(a) * 520, py + math.sin(a) * 520
                        for m in self.mobs:
                            if not m.dead and seg_dist(m.x, m.y, px, py, x2, y2) < 30 + m.r:
                                self.hurt_mob(m, p.atk * pd["atk"], p, crit=True)
                        lcol = "#ffd43b" if p.pet_id == "celestlion" else "#00f5d4"
                        self.fx.append(dict(k="laser", x1=int(px), y1=int(py), x2=int(x2), y2=int(y2), w=24, col=lcol))
                    elif pk == "tri":
                        amt = min(p.mhp - p.hp, p.mhp * 0.02)
                        p.hp += amt
                        for j in (-1, 0, 1):
                            aa = a + j * 0.22
                            self.proj.append(dict(id=self.new_id(), k="fire", x=px, y=py, vx=math.cos(aa) * 620, vy=math.sin(aa) * 620,
                                                  life=0.9, r=9, dmg=p.atk * pd["atk"] * 0.65, owner=p, pierce=0, hit=set(), splash=50, a=aa))
                    else:
                        proj_k = "ice_p" if pk == "ice" else ("fire" if pk == "fire" else "orb")
                        self.proj.append(dict(id=self.new_id(), k=proj_k, x=px, y=py, vx=math.cos(a) * 640, vy=math.sin(a) * 640,
                                              life=1.1, r=9, dmg=p.atk * pd["atk"], owner=p, pierce=1 if pk == "ice" else 0,
                                              hit=set(), splash=55 if pk == "fire" else 0, slow=1.6 if pk == "ice" else 0,
                                              homing=(pk == "homing"), a=a))
        # ---- Level 40 Evolved Fusion Ultimate ----
        if p.evolved:
            p.evo_t -= dt
            if p.evo_t <= 0:
                p.evo_t = 3.8
                ek = p.evolved[0]
                if ek == "vortex_storm":
                    near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 520]
                    if near:
                        t = random.choice(near)
                        self.zones.append(dict(k=5, x=t.x, y=t.y, r=210, t=2.4, T=2.4, acc=0.0, tick=0.2, pull=320, dmg=p.atk * 1.2, owner=p))
                        for m in random.sample(near, min(len(near), 6)):
                            self.fx.append(dict(k="zap", x=int(m.x), y=int(m.y)))
                            self.hurt_mob(m, p.atk * 3.4, p, crit=True)
                elif ek == "eternal_blades":
                    for i in range(8):
                        a = p.a + i * TAU / 8
                        self.proj.append(dict(id=self.new_id(), k="blade", x=p.x, y=p.y, vx=math.cos(a) * 760, vy=math.sin(a) * 760,
                                              life=1.0, r=18, dmg=p.atk * 2.8, owner=p, pierce=10, hit=set(), splash=0, crit=True, a=a))
                    near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 480]
                    for i, m in enumerate(random.sample(near, min(len(near), 5))):
                        self.zones.append(dict(k=8, x=m.x, y=m.y, r=85, t=0.2 + i * 0.08, T=0.2 + i * 0.08, dmg=p.atk * 3.2, stun=1.0, owner=p))
                elif ek == "elemental_cataclysm":
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 280 + m.r:
                            m.slow = max(m.slow, 3.0)
                            self.hurt_mob(m, p.atk * 3.0, p, crit=True)
                    self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=280))
                    for i in range(5):
                        a = i * TAU / 5 + self.elapsed
                        self.zones.append(dict(k=1, x=clamp(p.x + math.cos(a) * 160, 40, C.ARENA_W - 40),
                                               y=clamp(p.y + math.sin(a) * 160, 40, C.ARENA_H - 40),
                                               r=115, t=0.4, T=0.4, dmg=p.atk * 3.8, owner=p))
                elif ek == "divine_fortress":
                    p.shield_up = True
                    for side in (-1, 1):
                        self.zones.append(dict(k=6, x=clamp(p.x + side * 65, 40, C.ARENA_W - 40), y=p.y,
                                               r=28, t=3.6, T=3.6, acc=0.22, tick=0.22, range=480, proj="orb", dmg=p.atk * 1.5, owner=p))
                    self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=180))
                elif ek == "crimson_emperor":
                    near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < 360 + m.r][:8]
                    pts = []
                    for m in near:
                        self.hurt_mob(m, p.atk * 3.6, p, crit=True)
                        pts.append([int(m.x), int(m.y)])
                    amt = min(p.mhp - p.hp, p.mhp * 0.18)
                    p.hp += amt
                    if amt > 0:
                        self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
                    self.fx.append(dict(k="drain_fx", x=int(p.x), y=int(p.y), pts=pts, r=360))
                else:
                    for i in range(4):
                        a = p.a + i * TAU / 4
                        x2, y2 = p.x + math.cos(a) * 560, p.y + math.sin(a) * 560
                        for m in self.mobs:
                            if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < 48 + m.r:
                                self.hurt_mob(m, p.atk * 3.8, p, crit=True)
                        self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=48, col="#00f5d4"))

    def aim_point(self, p, reach):
        dx, dy = p.ax - p.x, p.ay - p.y
        d = math.hypot(dx, dy)
        if d > reach:
            dx, dy = dx / d * reach, dy / d * reach
        return clamp(p.x + dx, 0, C.ARENA_W), clamp(p.y + dy, 0, C.ARENA_H)

    def skill(self, p):
        sk = p.d["skill"]
        p.sk_cd = sk["cd"] * p.cdr
        self._run_skill(p, sk)

    def skill2(self, p):
        sk = p.d["skill2"]
        p.sk2_cd = sk["cd"] * p.cdr
        self._run_skill(p, sk)

    def _run_skill(self, p, sk):
        t = sk["type"]
        ev = dict(k="sk", id=p.id, s=t, x=int(p.x), y=int(p.y))
        if t == "whirl":
            p.whirl_sk = sk
            p.whirl_t, p.whirl_acc = sk["dur"], sk["tick"]
        elif t == "fortress":
            p.fort_t = sk["dur"]
            p.fort_reduce = sk["reduce"]
            for m in self.mobs:
                d = math.hypot(m.x - p.x, m.y - p.y)
                if d < sk["taunt"]:
                    m.taunt, m.taunt_t = p.id, sk["dur"]
                if d < sk["radius"] + m.r:
                    dx, dy = norm(m.x - p.x, m.y - p.y)
                    self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * 200, dy * 200))
        elif t in ("rain", "blizzard"):
            x, y = self.aim_point(p, sk["reach"])
            zk = 4 if t == "blizzard" else sk.get("zk", 0)
            self.zones.append(dict(k=zk, x=x, y=y, r=sk["radius"], t=sk["dur"], T=sk["dur"], acc=0.0,
                                   tick=sk["tick"], dmg=p.atk * sk["mult"], owner=p))
            ev.update(x=int(x), y=int(y))
        elif t == "meteor":
            cnt = sk.get("count", 1)
            cx, cy = self.aim_point(p, sk["reach"])
            for i in range(cnt):
                ox = 0 if i == 0 else random.uniform(-160, 160)
                oy = 0 if i == 0 else random.uniform(-160, 160)
                self.zones.append(dict(k=1, x=clamp(cx + ox, 40, C.ARENA_W - 40), y=clamp(cy + oy, 40, C.ARENA_H - 40),
                                       r=sk["radius"], t=sk["delay"] + i * 0.18, T=sk["delay"] + i * 0.18,
                                       dmg=p.atk * sk["mult"], owner=p))
            ev.update(x=int(cx), y=int(cy))
        elif t == "shadow":
            ca, sa = math.cos(p.a), math.sin(p.a)
            x1, y1 = p.x, p.y
            x2 = clamp(p.x + ca * sk["dist"], C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
            y2 = clamp(p.y + sa * sk["dist"], C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            for m in self.mobs:
                if not m.dead and seg_dist(m.x, m.y, x1, y1, x2, y2) < sk["width"] + m.r:
                    self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
            p.x, p.y = x2, y2
            p.invuln = max(p.invuln, 0.35)
            ev.update(x=int(x1), y=int(y1), x2=int(x2), y2=int(y2))
        elif t == "holy":
            for q in self.players.values():
                if not q.dead and math.hypot(q.x - p.x, q.y - p.y) < sk["radius"]:
                    amt = min(q.mhp - q.hp, q.mhp * sk["heal"])
                    q.hp += amt
                    if amt > 0:
                        self.fx.append(dict(k="heal", x=int(q.x), y=int(q.y), v=int(amt)))
                        if q is not p:
                            p.heal += amt
                            p.score += amt * C.HEAL_SCORE
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    m.stun = max(m.stun, sk["stun"] * (0.25 if m.boss else 1))
                    self.hurt_mob(m, p.atk * sk["mult"], p)
        elif t == "gatling":
            p.gat_sk = sk
            p.gat_t, p.gat_acc = sk["dur"], sk["tick"]
        elif t == "leap":
            ca, sa = math.cos(p.a), math.sin(p.a)
            p.x = clamp(p.x + ca * sk["dist"], C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
            p.y = clamp(p.y + sa * sk["dist"], C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            p.invuln = max(p.invuln, 0.35)
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    dx, dy = norm(m.x - p.x, m.y - p.y)
                    m.stun = max(m.stun, sk["stun"] * (0.25 if m.boss else 1))
                    self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * 160, dy * 160))
            ev.update(x=int(p.x), y=int(p.y))
            self.fx.append(dict(k="boom", x=int(p.x), y=int(p.y), r=sk["radius"], big=1))
            self.shake = max(self.shake, 0.25)
        elif t in ("wave", "volley"):
            n = sk["count"]
            proj = sk.get("proj", "arrow" if t == "volley" else "blade")
            pierce = sk.get("pierce", 2 if t == "volley" else 6)
            for i in range(n):
                a = p.a + (i - (n - 1) / 2) * (sk["spread"] / max(1, n - 1)) if n > 1 else p.a
                self.proj.append(dict(id=self.new_id(), k=proj, x=p.x, y=p.y, vx=math.cos(a) * sk["speed"],
                                      vy=math.sin(a) * sk["speed"], life=sk["life"], r=14 if proj == "blade" else 9,
                                      dmg=p.atk * sk["mult"], owner=p, pierce=pierce, hit=set(),
                                      splash=sk.get("splash", 0), slow=sk.get("slow", 0), a=a))
        elif t == "quake":
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    dx, dy = norm(m.x - p.x, m.y - p.y)
                    m.stun = max(m.stun, sk["stun"] * (0.25 if m.boss else 1))
                    self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * sk["knock"], dy * sk["knock"]))
            self.fx.append(dict(k="slam", x=int(p.x), y=int(p.y), r=sk["radius"]))
            self.shake = max(self.shake, 0.28)
        elif t == "firering":
            n = sk["count"]
            proj = sk.get("proj", "fire")
            for i in range(n):
                a = p.a + i * TAU / n
                self.proj.append(dict(id=self.new_id(), k=proj, x=p.x, y=p.y, vx=math.cos(a) * sk["speed"],
                                      vy=math.sin(a) * sk["speed"], life=sk["life"], r=10, dmg=p.atk * sk["mult"],
                                      owner=p, pierce=sk.get("pierce", 0), hit=set(), splash=sk.get("splash", 0), a=a))
        elif t == "shuriken":
            n = sk["count"]
            p.haste_t = max(p.haste_t, sk["dur"])
            for i in range(n):
                a = p.a + i * TAU / n
                self.proj.append(dict(id=self.new_id(), k="boom", x=p.x, y=p.y, vx=math.cos(a) * sk["speed"],
                                      vy=math.sin(a) * sk["speed"], life=0.75, T=0.75, r=12, dmg=p.atk * sk["mult"],
                                      owner=p, pierce=4, hit=set(), splash=0, crit=True, a=a))
        elif t == "boomerang":
            n = sk["count"]
            for i in range(n):
                a = p.a + i * TAU / n
                self.proj.append(dict(id=self.new_id(), k="boom", x=p.x, y=p.y, vx=math.cos(a) * sk["speed"],
                                      vy=math.sin(a) * sk["speed"], life=sk["life"], T=sk["life"], r=14,
                                      dmg=p.atk * sk["mult"], owner=p, pierce=20, hit=set(), splash=0, ret=True, a=a))
        elif t == "aegis":
            for q in self.players.values():
                if not q.dead and math.hypot(q.x - p.x, q.y - p.y) < sk["radius"]:
                    q.invuln = max(q.invuln, sk["dur"])
                    q.haste_t = max(q.haste_t, sk["dur"] + 1.5)
                    q.shield_up = True
            self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=sk["radius"]))
        elif t == "mine":
            for i in range(sk.get("count", 1)):
                ox = 0 if i == 0 else random.uniform(-90, 90)
                oy = 0 if i == 0 else random.uniform(-90, 90)
                self.zones.append(dict(k=1, x=clamp(p.x + ox, 30, C.ARENA_W - 30), y=clamp(p.y + oy, 30, C.ARENA_H - 30),
                                       r=sk["radius"], t=sk["delay"] + i * 0.2, T=sk["delay"] + i * 0.2,
                                       dmg=p.atk * sk["mult"], owner=p))
        elif t == "rage":
            p.rage_t = max(p.rage_t, sk["dur"])
            amt = min(p.mhp - p.hp, p.mhp * sk["heal"])
            p.hp += amt
            if amt > 0:
                self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
            self.fx.append(dict(k="roar", x=int(p.x), y=int(p.y)))
        elif t == "freeze":
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    m.stun = max(m.stun, sk["stun"] * (0.3 if m.boss else 1))
                    m.slow = max(m.slow, 4.0)
                    self.hurt_mob(m, p.atk * sk["mult"], p)
            self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=sk["radius"]))
        elif t == "chain":
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"]]
            for m in random.sample(near, min(len(near), sk["count"])):
                self.fx.append(dict(k="zap", x=int(m.x), y=int(m.y)))
                self.hurt_mob(m, p.atk * sk["mult"], p)
        elif t == "beam":
            n = sk["beams"]
            for i in range(n):
                a = p.a + (i - (n - 1) / 2) * (0.45 if n <= 3 else TAU / n) if n > 1 else p.a
                x2, y2 = p.x + math.cos(a) * sk["len"], p.y + math.sin(a) * sk["len"]
                for m in self.mobs:
                    if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < sk["width"] / 2 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"], p)
                self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=sk["width"]))
            self.shake = max(self.shake, 0.22)
        elif t == "poison_ring":
            n = sk["count"]
            for i in range(n):
                a = p.a + i * TAU / n
                d = 0 if n == 1 else 100
                self.zones.append(dict(k=2, x=clamp(p.x + math.cos(a) * d, 40, C.ARENA_W - 40),
                                       y=clamp(p.y + math.sin(a) * d, 40, C.ARENA_H - 40),
                                       r=sk["radius"], t=sk["dur"], T=sk["dur"], acc=0.0, tick=0.4,
                                       dmg=p.atk * sk["mult"], owner=p))
        elif t == "vortex":
            x, y = self.aim_point(p, sk.get("reach", 460))
            self.zones.append(dict(k=5, x=x, y=y, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                   acc=0.0, tick=sk["tick"], pull=sk.get("pull", 250),
                                   dmg=p.atk * sk["mult"], owner=p))
            ev.update(x=int(x), y=int(y))
        elif t == "nova_slash":
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r]
            near.sort(key=lambda m: math.hypot(m.x - p.x, m.y - p.y))
            px, py = p.x, p.y
            pts = [[int(px), int(py)]]
            hits = sk.get("hits", 6)
            if near:
                p.invuln = max(p.invuln, 0.55)
                for i in range(hits):
                    alive_near = [m for m in near if not m.dead]
                    if not alive_near:
                        break
                    m = alive_near[i % len(alive_near)]
                    self.hurt_mob(m, p.atk * sk["mult"], p, crit=(i == hits - 1))
                    pts.append([int(m.x), int(m.y)])
                    px, py = m.x, m.y
                p.x = clamp(px, C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
                p.y = clamp(py, C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            else:
                # Aesthetic forward slash burst even if no mobs in range
                x2 = clamp(p.x + math.cos(p.a) * 180, C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
                y2 = clamp(p.y + math.sin(p.a) * 180, C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
                pts.append([int(x2), int(y2)])
                p.x, p.y = x2, y2
            self.fx.append(dict(k="slash_chain", pts=pts))
            self.shake = max(self.shake, 0.22)
        elif t == "turret":
            tx = clamp(p.x + math.cos(p.a) * 44, 40, C.ARENA_W - 40)
            ty = clamp(p.y + math.sin(p.a) * 44, 40, C.ARENA_H - 40)
            self.zones.append(dict(k=6, x=tx, y=ty, r=28, t=sk["dur"], T=sk["dur"],
                                   acc=sk["fire_cd"], tick=sk["fire_cd"], range=sk.get("range", 420),
                                   proj=sk.get("proj", "bullet"), dmg=p.atk * sk["mult"], owner=p))
            ev.update(x=int(tx), y=int(ty))
        elif t == "drain":
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r]
            near.sort(key=lambda m: math.hypot(m.x - p.x, m.y - p.y))
            picked = near[:sk.get("targets", 5)]
            total_dmg = 0.0
            pts = []
            for m in picked:
                dmg = p.atk * sk["mult"]
                self.hurt_mob(m, dmg, p)
                total_dmg += dmg
                pts.append([int(m.x), int(m.y)])
            if total_dmg > 0:
                amt = min(p.mhp - p.hp, max(p.mhp * 0.08, total_dmg * sk.get("heal_ratio", 0.3)))
                p.hp += amt
                if amt > 0:
                    self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
            self.fx.append(dict(k="drain_fx", x=int(p.x), y=int(p.y), pts=pts, r=sk["radius"]))
        elif t == "spiral":
            p.spiral_sk = sk
            p.spiral_t, p.spiral_acc, p.spiral_a = sk["dur"], sk["tick"], p.a
        elif t == "spear_rain":
            cx, cy = self.aim_point(p, sk.get("reach", 480))
            cnt = sk.get("count", 6)
            for i in range(cnt):
                ang = random.uniform(0, TAU)
                rad = 0 if i == 0 else random.uniform(25, sk["radius"])
                sx = clamp(cx + math.cos(ang) * rad, 40, C.ARENA_W - 40)
                sy = clamp(cy + math.sin(ang) * rad, 40, C.ARENA_H - 40)
                delay = 0.28 + i * 0.11
                self.zones.append(dict(k=8, x=sx, y=sy, r=72, t=delay, T=delay,
                                       dmg=p.atk * sk["mult"], stun=sk.get("stun", 0.7), owner=p))
            ev.update(x=int(cx), y=int(cy))
        elif t == "blink_nova":
            x1, y1 = p.x, p.y
            x2, y2 = self.aim_point(p, sk.get("reach", 340))
            r = sk["radius"]
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - x1, m.y - y1) < r + m.r:
                    self.hurt_mob(m, p.atk * sk["mult"] * 0.85, p, crit=True)
            p.x = clamp(x2, C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
            p.y = clamp(y2, C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            p.invuln = max(p.invuln, 0.45)
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < r + m.r:
                    dx, dy = norm(m.x - p.x, m.y - p.y)
                    self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * 150, dy * 150), crit=True)
            self.fx.append(dict(k="blink_fx", x1=int(x1), y1=int(y1), x2=int(p.x), y2=int(p.y), r=r))
            self.shake = max(self.shake, 0.22)
        elif t == "chrono":
            self.zones.append(dict(k=7, x=p.x, y=p.y, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                   acc=0.0, tick=0.25, dmg=p.atk * sk["mult"], owner=p))
            self.fx.append(dict(k="nova", x=int(p.x), y=int(p.y), r=sk["radius"]))
        elif t == "genesis_judgment":
            # UR Exclusive Skill 1: Global time-stop + 16 heavenly judgment beams + invuln + team heal!
            dur, r = sk["dur"], sk["radius"]
            p.invuln = max(p.invuln, dur)
            p.haste_t = max(p.haste_t, dur + 2.0)
            for q in self.players.values():
                if not q.dead:
                    amt = min(q.mhp - q.hp, q.mhp * sk["heal"])
                    q.hp += amt
                    if amt > 0:
                        self.fx.append(dict(k="heal", x=int(q.x), y=int(q.y), v=int(amt)))
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < r + m.r]
            for m in near:
                m.stun = max(m.stun, dur * (0.45 if m.boss else 1.0))
                m.slow = max(m.slow, dur + 2.0)
            pts = []
            strikes = sk.get("strikes", 16)
            for i in range(strikes):
                if near:
                    m = near[i % len(near)]
                    sx, sy = m.x + random.uniform(-24, 24), m.y + random.uniform(-24, 24)
                else:
                    ang = i * TAU / strikes
                    dist = random.uniform(90, r * 0.85)
                    sx = clamp(p.x + math.cos(ang) * dist, 40, C.ARENA_W - 40)
                    sy = clamp(p.y + math.sin(ang) * dist, 40, C.ARENA_H - 40)
                pts.append([int(sx), int(sy)])
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - sx, m.y - sy) < 95 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
            self.fx.append(dict(k="genesis_fx", x=int(p.x), y=int(p.y), r=r, pts=pts))
            self.shake = max(self.shake, 0.55)
        elif t == "cosmic_eclipse":
            # UR Exclusive Skill 2: Giant Super Black Hole + 2 Celestial Turrets + Big Bang finale!
            cx, cy = self.aim_point(p, sk.get("reach", 520))
            self.zones.append(dict(k=5, x=cx, y=cy, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                   acc=0.0, tick=0.2, pull=sk.get("pull", 380),
                                   dmg=p.atk * sk["mult"], boom_dmg=p.atk * sk["boom_mult"], owner=p))
            for side in (-1, 1):
                tx = clamp(cx + side * 120, 40, C.ARENA_W - 40)
                ty = clamp(cy, 40, C.ARENA_H - 40)
                self.zones.append(dict(k=6, x=tx, y=ty, r=30, t=sk["dur"] + 4.0, T=sk["dur"] + 4.0,
                                       acc=0.22, tick=0.22, range=540, proj="blade",
                                       dmg=p.atk * sk["mult"] * 1.15, owner=p))
            self.fx.append(dict(k="nova", x=int(cx), y=int(cy), r=sk["radius"]))
            self.shake = max(self.shake, 0.35)
            ev.update(x=int(cx), y=int(cy))
        elif t == "homing":
            n = sk["count"]
            for i in range(n):
                a = p.a + (i - (n - 1) / 2) * 0.45
                self.proj.append(dict(id=self.new_id(), k=sk.get("proj", "orb"), x=p.x, y=p.y,
                                      vx=math.cos(a) * sk["speed"], vy=math.sin(a) * sk["speed"], life=sk.get("life", 1.8),
                                      r=10, dmg=p.atk * sk["mult"], owner=p, pierce=0, hit=set(),
                                      splash=sk.get("splash", 40), homing=True, a=a))
        elif t == "orbit_burst":
            self.zones.append(dict(k=9, x=p.x, y=p.y, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                   acc=0.0, tick=0.22, dmg=p.atk * sk["mult"], owner=p))
        elif t == "fire_trail":
            x1, y1 = p.x, p.y
            ca, sa = math.cos(p.a), math.sin(p.a)
            x2 = clamp(p.x + ca * sk["dist"], C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
            y2 = clamp(p.y + sa * sk["dist"], C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            p.x, p.y = x2, y2
            p.invuln = max(p.invuln, 0.35)
            cnt = sk.get("count", 5)
            for i in range(cnt):
                frac = i / max(1, cnt - 1)
                fx, fy = x1 + (x2 - x1) * frac, y1 + (y2 - y1) * frac
                self.zones.append(dict(k=1, x=fx, y=fy, r=sk["radius"], t=0.25 + i * 0.1, T=0.25 + i * 0.1,
                                       dmg=p.atk * sk["mult"], owner=p))
            self.fx.append(dict(k="blink_fx", x1=int(x1), y1=int(y1), x2=int(x2), y2=int(y2), r=sk["radius"]))
        elif t == "pull_slam":
            px, py = p.x + math.cos(p.a) * 65, p.y + math.sin(p.a) * 65
            pts = []
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    if not m.boss:
                        m.x = clamp(px + random.uniform(-30, 30), 25, C.ARENA_W - 25)
                        m.y = clamp(py + random.uniform(-30, 30), 25, C.ARENA_H - 25)
                    m.stun = max(m.stun, sk.get("stun", 1.5) * (0.3 if m.boss else 1))
                    self.hurt_mob(m, p.atk * sk["mult"], p)
                    pts.append([int(m.x), int(m.y)])
            self.fx.append(dict(k="drain_fx", x=int(px), y=int(py), pts=pts[:8], r=sk["radius"]))
            self.fx.append(dict(k="slam", x=int(px), y=int(py), r=120))
            self.shake = max(self.shake, 0.25)
        elif t == "ricochet":
            n = sk.get("count", 2)
            for i in range(n):
                a = p.a + (i - (n - 1) / 2) * 0.25
                self.proj.append(dict(id=self.new_id(), k=sk.get("proj", "bullet"), x=p.x, y=p.y,
                                      vx=math.cos(a) * sk["speed"], vy=math.sin(a) * sk["speed"], life=1.4,
                                      r=9, dmg=p.atk * sk["mult"], owner=p, pierce=0, bounce=sk.get("bounces", 5),
                                      hit=set(), splash=0, crit=True, a=a))
        elif t == "cross_slash":
            cx, cy = self.aim_point(p, sk.get("reach", 420))
            r = sk["radius"]
            for ang in (0.785, 2.356):
                x1, y1 = cx - math.cos(ang) * r, cy - math.sin(ang) * r
                x2, y2 = cx + math.cos(ang) * r, cy + math.sin(ang) * r
                for m in self.mobs:
                    if not m.dead and seg_dist(m.x, m.y, x1, y1, x2, y2) < 42 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
                self.fx.append(dict(k="laser", x1=int(x1), y1=int(y1 - 14), x2=int(x2), y2=int(y2 - 14), w=36, col="#ffd43b"))
            self.fx.append(dict(k="boom", x=int(cx), y=int(cy), r=int(r * 0.6)))
            self.shake = max(self.shake, 0.24)
        elif t == "sniper":
            x2, y2 = p.x + math.cos(p.a) * 900, p.y + math.sin(p.a) * 900
            for m in self.mobs:
                if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < 34 + m.r:
                    mult = sk["mult"] * (1.35 if m.boss else 1.0)
                    self.hurt_mob(m, p.atk * mult, p, crit=True)
            self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=26, col="#00f5d4"))
            self.shake = max(self.shake, 0.22)
        elif t == "clone_barrage":
            perp = p.a + math.pi / 2
            for side in (-1, 0, 1):
                ox, oy = p.x + math.cos(perp) * side * 62, p.y + math.sin(perp) * side * 62
                for j in range(sk.get("per_clone", 3)):
                    a = p.a + (j - 1) * 0.16
                    self.proj.append(dict(id=self.new_id(), k=sk.get("proj", "arrow"), x=ox, y=oy,
                                          vx=math.cos(a) * 820, vy=math.sin(a) * 820, life=0.95, r=9,
                                          dmg=p.atk * sk["mult"], owner=p, pierce=2, hit=set(), splash=0, a=a))
                self.fx.append(dict(k="nova", x=int(ox), y=int(oy), r=46))
        elif t == "frost_wall":
            cx, cy = self.aim_point(p, sk.get("reach", 380))
            perp = p.a + math.pi / 2
            cnt = sk.get("count", 5)
            for i in range(cnt):
                off = (i - (cnt - 1) / 2) * 58
                fx = clamp(cx + math.cos(perp) * off, 40, C.ARENA_W - 40)
                fy = clamp(cy + math.sin(perp) * off, 40, C.ARENA_H - 40)
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - fx, m.y - fy) < 72 + m.r:
                        m.stun = max(m.stun, sk.get("stun", 1.8) * (0.3 if m.boss else 1))
                        m.slow = max(m.slow, 3.5)
                        dx, dy = norm(m.x - p.x, m.y - p.y)
                        self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * 190, dy * 190))
                self.fx.append(dict(k="nova", x=int(fx), y=int(fy), r=68))
        elif t == "holy_pillar":
            cx, cy = self.aim_point(p, sk.get("reach", 440))
            self.zones.append(dict(k=10, x=cx, y=cy, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                   acc=0.0, tick=0.35, heal=sk.get("heal", 0.06), dmg=p.atk * sk["mult"], owner=p))
            self.fx.append(dict(k="spear_hit", x=int(cx), y=int(cy), r=sk["radius"]))
        elif t == "execute":
            ca, sa = math.cos(p.a), math.sin(p.a)
            p.x = clamp(p.x + ca * 150, C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
            p.y = clamp(p.y + sa * 150, C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            p.invuln = max(p.invuln, 0.35)
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    low = (m.hp / max(1, m.mhp)) < 0.5
                    self.hurt_mob(m, p.atk * sk["mult"] * (1.8 if low else 1.0), p, crit=low)
            self.fx.append(dict(k="boom", x=int(p.x), y=int(p.y), r=sk["radius"], big=1))
            self.shake = max(self.shake, 0.25)
        elif t == "sawblade":
            n = sk.get("count", 3)
            for i in range(n):
                a = p.a + (i - (n - 1) / 2) * 0.42
                self.proj.append(dict(id=self.new_id(), k="boom", x=p.x, y=p.y,
                                      vx=math.cos(a) * 340, vy=math.sin(a) * 340, life=2.2, T=2.2,
                                      r=18, dmg=p.atk * sk["mult"], owner=p, pierce=30, hit=set(), splash=0, a=a))
        elif t == "earthquake_line":
            ca, sa = math.cos(p.a), math.sin(p.a)
            for i in range(1, sk.get("count", 5) + 1):
                fx = clamp(p.x + ca * i * 85, 40, C.ARENA_W - 40)
                fy = clamp(p.y + sa * i * 85, 40, C.ARENA_H - 40)
                self.zones.append(dict(k=8, x=fx, y=fy, r=sk["radius"], t=0.12 * i, T=0.12 * i,
                                       dmg=p.atk * sk["mult"], stun=sk.get("stun", 1.2), owner=p))
        elif t == "starfall_ring":
            n = sk.get("count", 6)
            for i in range(n):
                a = p.a + i * TAU / n
                fx = clamp(p.x + math.cos(a) * sk["dist"], 40, C.ARENA_W - 40)
                fy = clamp(p.y + math.sin(a) * sk["dist"], 40, C.ARENA_H - 40)
                self.zones.append(dict(k=1, x=fx, y=fy, r=sk["radius"], t=0.45 + i * 0.08, T=0.45 + i * 0.08,
                                       dmg=p.atk * sk["mult"], owner=p))
        elif t == "blood_nova":
            p.hp = max(1.0, p.hp - p.mhp * 0.10)
            p.rage_t = max(p.rage_t, sk.get("dur", 3.5))
            p.haste_t = max(p.haste_t, sk.get("dur", 3.5))
            for m in self.mobs:
                if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r:
                    dx, dy = norm(m.x - p.x, m.y - p.y)
                    self.hurt_mob(m, p.atk * sk["mult"], p, knock=(dx * 220, dy * 220), crit=True)
            self.fx.append(dict(k="boom", x=int(p.x), y=int(p.y), r=sk["radius"], big=1))
            self.fx.append(dict(k="roar", x=int(p.x), y=int(p.y)))
            self.shake = max(self.shake, 0.3)
        elif t == "void_singularity":
            cx, cy = self.aim_point(p, 480)
            for i in range(3):
                a = p.a + i * TAU / 3
                vx = clamp(cx + math.cos(a) * 140, 60, C.ARENA_W - 60)
                vy = clamp(cy + math.sin(a) * 140, 60, C.ARENA_H - 60)
                self.zones.append(dict(k=5, x=vx, y=vy, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                       acc=0.0, tick=0.2, pull=sk["pull"], dmg=p.atk * sk["mult"],
                                       boom_dmg=p.atk * sk["boom_mult"], owner=p))
            self.shake = max(self.shake, 0.35)
        elif t == "dimension_rift":
            p.invuln = max(p.invuln, 1.5)
            for i in range(sk["cuts"]):
                a = p.a + i * TAU / sk["cuts"]
                x2, y2 = p.x + math.cos(a) * sk["len"], p.y + math.sin(a) * sk["len"]
                for m in self.mobs:
                    if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < 48 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
                self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=42, col="#00f5d4"))
            self.shake = max(self.shake, 0.35)
        elif t == "dragon_ascend":
            x1, y1 = p.x, p.y
            ca, sa = math.cos(p.a), math.sin(p.a)
            x2 = clamp(p.x + ca * sk["dist"], C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS)
            y2 = clamp(p.y + sa * sk["dist"], C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            p.x, p.y = x2, y2
            p.invuln = max(p.invuln, 1.2)
            p.rage_t = max(p.rage_t, sk["dur"])
            p.haste_t = max(p.haste_t, sk["dur"])
            for i in range(sk["count"]):
                frac = i / max(1, sk["count"] - 1)
                self.zones.append(dict(k=1, x=x1 + (x2 - x1) * frac, y=y1 + (y2 - y1) * frac,
                                       r=sk["radius"], t=0.2 + i * 0.08, T=0.2 + i * 0.08, dmg=p.atk * sk["mult"], owner=p))
            self.fx.append(dict(k="blink_fx", x1=int(x1), y1=int(y1), x2=int(x2), y2=int(y2), r=sk["radius"]))
        elif t == "star_cataclysm":
            amt = min(p.mhp - p.hp, p.mhp * sk["heal"])
            p.hp += amt
            if amt > 0:
                self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
            for i in range(sk["count"]):
                a = i * TAU / sk["count"] + random.uniform(-0.2, 0.2)
                d = random.uniform(90, 320)
                self.zones.append(dict(k=1, x=clamp(p.x + math.cos(a) * d, 50, C.ARENA_W - 50),
                                       y=clamp(p.y + math.sin(a) * d, 50, C.ARENA_H - 50),
                                       r=sk["radius"], t=0.35 + i * 0.09, T=0.35 + i * 0.09, dmg=p.atk * sk["mult"], owner=p))
        elif t == "chrono_overlord":
            p.invuln = max(p.invuln, 2.0)
            amt = min(p.mhp - p.hp, p.mhp * sk["heal"])
            p.hp += amt
            if amt > 0:
                self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
            self.zones.append(dict(k=7, x=p.x, y=p.y, r=sk["radius"], t=sk["dur"], T=sk["dur"], acc=0.0, tick=0.25, dmg=p.atk * sk["mult"], owner=p))
            for i in range(sk["beams"]):
                a = i * TAU / sk["beams"]
                x2, y2 = p.x + math.cos(a) * 640, p.y + math.sin(a) * 640
                for m in self.mobs:
                    if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < 42 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
                self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=36, col="#ffe066"))
            self.shake = max(self.shake, 0.45)
        elif t == "infinity_prism":
            for i in range(sk["turrets"]):
                a = p.a + i * TAU / sk["turrets"]
                self.zones.append(dict(k=6, x=clamp(p.x + math.cos(a) * 110, 40, C.ARENA_W - 40),
                                       y=clamp(p.y + math.sin(a) * 110, 40, C.ARENA_H - 40),
                                       r=28, t=sk["dur"], T=sk["dur"], acc=0.2, tick=0.2, range=540,
                                       proj="ice_p", dmg=p.atk * sk["mult"], owner=p))
            p.spiral_sk = dict(dur=2.2, tick=0.12, arms=sk["arms"], speed=620, mult=sk["mult"], proj="ice_p", pierce=3, slow=1.5)
            p.spiral_t, p.spiral_acc, p.spiral_a = 2.2, 0.12, p.a
        elif t == "abyss_omnislash":
            p.invuln = max(p.invuln, 2.0)
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r]
            pts = [[int(p.x), int(p.y)]]
            if near:
                for i in range(sk["hits"]):
                    alive_n = [m for m in near if not m.dead]
                    if not alive_n:
                        break
                    m = alive_n[i % len(alive_n)]
                    low = (m.hp / max(1, m.mhp)) < 0.5
                    self.hurt_mob(m, p.atk * sk["mult"] * (1.7 if low else 1.0), p, crit=True)
                    pts.append([int(m.x), int(m.y)])
                    p.x, p.y = clamp(m.x, C.PLAYER_RADIUS, C.ARENA_W - C.PLAYER_RADIUS), clamp(m.y, C.PLAYER_RADIUS, C.ARENA_H - C.PLAYER_RADIUS)
            self.fx.append(dict(k="slash_chain", pts=pts))
            self.shake = max(self.shake, 0.4)
        elif t == "soul_apocalypse":
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < sk["radius"] + m.r][:sk["targets"]]
            pts = []
            for m in near:
                self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
                pts.append([int(m.x), int(m.y)])
            amt = min(p.mhp - p.hp, p.mhp * sk["heal"])
            p.hp += amt
            if amt > 0:
                self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
            self.fx.append(dict(k="drain_fx", x=int(p.x), y=int(p.y), pts=pts, r=sk["radius"]))
            self.fx.append(dict(k="boom", x=int(p.x), y=int(p.y), r=sk["radius"], big=1))
            self.shake = max(self.shake, 0.4)
        elif t == "omega_annihilation":
            dur, r = sk["dur"], sk["radius"]
            p.invuln = max(p.invuln, dur)
            p.haste_t = max(p.haste_t, dur + 2.0)
            near = [m for m in self.mobs if not m.dead and math.hypot(m.x - p.x, m.y - p.y) < r + m.r]
            for m in near:
                m.stun = max(m.stun, dur * (0.5 if m.boss else 1.0))
                m.slow = max(m.slow, dur + 2.0)
            pts = []
            for i in range(sk["strikes"]):
                if near:
                    m = near[i % len(near)]
                    sx, sy = m.x + random.uniform(-30, 30), m.y + random.uniform(-30, 30)
                else:
                    ang = i * TAU / sk["strikes"]
                    sx, sy = clamp(p.x + math.cos(ang) * 260, 40, C.ARENA_W - 40), clamp(p.y + math.sin(ang) * 260, 40, C.ARENA_H - 40)
                pts.append([int(sx), int(sy)])
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - sx, m.y - sy) < 110 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"], p, crit=True)
            for i in range(sk["beams"]):
                a = p.a + i * TAU / sk["beams"]
                x2, y2 = p.x + math.cos(a) * 760, p.y + math.sin(a) * 760
                for m in self.mobs:
                    if not m.dead and seg_dist(m.x, m.y, p.x, p.y, x2, y2) < 55 + m.r:
                        self.hurt_mob(m, p.atk * sk["mult"] * 0.8, p, crit=True)
                self.fx.append(dict(k="laser", x1=int(p.x), y1=int(p.y - 16), x2=int(x2), y2=int(y2 - 16), w=52, col="#ff2d55"))
            self.fx.append(dict(k="genesis_fx", x=int(p.x), y=int(p.y), r=r, pts=pts))
            self.shake = max(self.shake, 0.7)
        elif t == "creation_miracle":
            for q in self.players.values():
                if not q.dead:
                    amt = q.mhp - q.hp
                    q.hp = q.mhp
                    q.invuln = max(q.invuln, 3.0)
                    q.shield_up = True
                    if amt > 0:
                        self.fx.append(dict(k="heal", x=int(q.x), y=int(q.y), v=int(amt)))
            cx, cy = self.aim_point(p, 520)
            self.zones.append(dict(k=5, x=cx, y=cy, r=sk["radius"], t=sk["dur"], T=sk["dur"],
                                   acc=0.0, tick=0.18, pull=sk["pull"], dmg=p.atk * sk["mult"],
                                   boom_dmg=p.atk * sk["boom_mult"], owner=p))
            for i in range(sk["turrets"]):
                a = i * TAU / sk["turrets"]
                self.zones.append(dict(k=6, x=clamp(cx + math.cos(a) * 140, 40, C.ARENA_W - 40),
                                       y=clamp(cy + math.sin(a) * 140, 40, C.ARENA_H - 40),
                                       r=30, t=sk["dur"] + 4.5, T=sk["dur"] + 4.5, acc=0.18, tick=0.18,
                                       range=580, proj="blade", dmg=p.atk * sk["mult"] * 1.2, owner=p))
            self.fx.append(dict(k="nova", x=int(cx), y=int(cy), r=sk["radius"]))
            self.shake = max(self.shake, 0.5)
        self.fx.append(ev)

    # ------------------------------------------------------------ damage & loot
    def hurt_mob(self, m, base, p, knock=None, crit=False):
        if m.dead:
            return
        crit = crit or random.random() < p.crit
        cb_mult = 1.35 if p.combo >= 100 else (1.20 if p.combo >= 50 else (1.10 if p.combo >= 20 else 1.0))
        dmg = max(1, int(base * cb_mult * (2.0 if crit else 1.0) * random.uniform(0.9, 1.1)))
        m.hp -= dmg
        m.hit = 0.12
        p.dmg += dmg
        p.score += dmg
        if p.ups.get("steal") and not p.dead:
            p.hp = min(p.mhp, p.hp + dmg * 0.03 * p.ups["steal"])
        if m.boss:
            p.boss_dmg += dmg
        elif knock:
            m.kx += knock[0] * 4
            m.ky += knock[1] * 4
        self.fx.append(dict(k="dmg", x=int(m.x), y=int(m.y - m.r), v=dmg, c=1 if crit else 0))
        if m.hp <= 0:
            self.kill_mob(m, p)

    def kill_mob(self, m, p):
        m.dead = True
        p.kills += 1
        p.combo += 1
        p.combo_t = 3.5
        p.score += m.score
        xp = 18 if m.elite else C.XP.get(m.k, 1)
        if m.elite:
            # Elite drops a Lucky Supply Chest (h=5) -> free upgrade + bonus gold!
            self.coins.append(dict(id=self.new_id(), x=m.x, y=m.y, v=50, h=5, life=C.GEM_LIFE))
            if random.random() < 0.20:
                self.coins.append(dict(id=self.new_id(), x=m.x + 28, y=m.y, v=0, h=3, life=C.GEM_LIFE))
        if m.boss:
            for q in self.players.values():
                self.gain_xp(q, xp)
        else:
            self.drop_gem(m.x + random.uniform(-8, 8), m.y + random.uniform(-8, 8), xp)
        if not m.boss and random.random() < C.MAGNET_CORE_DROP:
            self.coins.append(dict(id=self.new_id(), x=m.x, y=m.y, v=0, h=3, life=C.GEM_LIFE))
        coins = 6 if m.boss else 1
        val = m.gold / coins
        if not m.boss and len(self.coins) >= 65:
            golds = [c for c in self.coins if c["h"] == 0]
            if golds:
                golds[0]["v"] += m.gold
                golds[0]["life"] = 20.0
                coins = 0
        for _ in range(coins):
            a, d = random.uniform(0, TAU), random.uniform(0, m.r + 10)
            self.coins.append(dict(id=self.new_id(), x=m.x + math.cos(a) * d, y=m.y + math.sin(a) * d, v=val, h=0, life=20.0))
        if random.random() < C.HEART_DROP:
            self.coins.append(dict(id=self.new_id(), x=m.x, y=m.y, v=0, h=1, life=20.0))
        self.fx.append(dict(k="die", x=int(m.x), y=int(m.y), m=m.ki))
        if m.boss:
            p.score += C.BOSS["kill_bonus"]
            for q in self.players.values():
                q.score += C.BOSS["score"]
            for _ in range(3):
                self.coins.append(dict(id=self.new_id(), x=m.x + random.uniform(-50, 50), y=m.y + random.uniform(-50, 50), v=0, h=1, life=20.0))
            self.tele = [t for t in self.tele if t.get("src") is not m]
            self.fx.append(dict(k="boom", x=int(m.x), y=int(m.y), r=200))
            self.shake = 0.8
            still_boss = any(o.boss and not o.dead and o is not m for o in self.mobs)
            if still_boss:
                self.fx.append(dict(k="banner", text=f"{p.name} đã hạ 1 Song Trùm! Còn 1 Boss nữa!", boss=1))
            elif self.mode == "endless":
                self.wave += 1
                self.level = min(19, (self.level + 1) % 20)
                self.boss_alive = False
                self.boss_spawned = False
                for q in self.players.values():
                    q.gold += 300 * self.wave
                self.fx.append(dict(k="banner", text=f"♾️ ĐỢT {self.wave - 1} HOÀN TẤT! (+{300*self.wave} vàng) — Chuẩn bị Đợt {self.wave}!", boss=1))
            elif self.mode == "bossrush" and self.wave < 10:
                self.wave += 1
                self.level = min(19, self.level + 1)
                self.boss_alive = False
                self.boss_spawned = False
                for q in self.players.values():
                    q.gold += 500 * self.wave
                    if not q.dead:
                        q.hp = min(q.mhp, q.hp + q.mhp * 0.4)
                self.fx.append(dict(k="banner", text=f"👹 BOSS {self.wave - 1}/10 BỊ HẠ! Boss tiếp theo đang tới!", boss=1))
                self.spawn_boss()
            else:
                self.proj = [pr for pr in self.proj if pr["owner"] is not None]
                self.fx.append(dict(k="banner", text=f"{p.name} đã hạ {self.bdef['name']}! +{C.BOSS['kill_bonus']}", boss=1))
                self.boss_alive = False
                self.start_victory(m)

    # ------------------------------------------------------------ victory chest
    def start_victory(self, boss):
        self.victory_t = C.VICTORY_TIME
        self.cine = dict(k="down", t=0.0, T=C.BOSS_DOWN_TIME, x=boss.x, y=boss.y)
        self.chest = dict(x=clamp(boss.x, 60, C.ARENA_W - 60), y=clamp(boss.y + 20, 60, C.ARENA_H - 60), open=False, t=0.0)
        for o in self.mobs:                      # the boss's minions flee in a puff of smoke
            if not o.dead and o is not boss:
                o.dead = True
                self.fx.append(dict(k="die", x=int(o.x), y=int(o.y), m=o.ki))
        self.tele = []
        self.proj = [pr for pr in self.proj if pr["owner"] is not None]
        self.fx.append(dict(k="chest", x=int(self.chest["x"]), y=int(self.chest["y"])))

    def update_chest(self, dt):
        ch = self.chest
        if not ch or ch["open"]:
            return
        ch["t"] += dt
        toucher = next((p for p in self.players.values() if not p.dead and ch["t"] > 0.8
                        and math.hypot(p.x - ch["x"], p.y - ch["y"]) < 60), None)
        if toucher or ch["t"] >= C.CHEST_AUTO_OPEN:
            self.open_chest(toucher)

    def open_chest(self, opener):
        ch, bd = self.chest, self.bdef
        ch["open"] = True
        loot = []
        for p in self.players.values():
            gold = int(bd["reward"][0] * random.uniform(*C.CHEST_BONUS))
            tickets = bd["reward"][1] + (1 if random.random() < C.CHEST_JACKPOT else 0)
            p.chest = (gold, tickets)
            loot.append([p.id, gold, tickets])
        self.fx.append(dict(k="chestopen", x=int(ch["x"]), y=int(ch["y"]), loot=loot,
                            by=opener.name if opener else ""))
        self.victory_t = min(self.victory_t, C.CHEST_AFTER_OPEN)
        self.shake = max(self.shake, 0.4)

    # ------------------------------------------------------------ projectiles & zones
    def update_proj(self, dt):
        if len(self.proj) > 150:
            self.proj = self.proj[-150:]
        keep = []
        for pr in self.proj:
            if pr.get("ret") and pr["owner"] and pr["life"] < pr["T"] * 0.55:
                o = pr["owner"]
                dx, dy = norm(o.x - pr["x"], o.y - pr["y"])
                sp = math.hypot(pr["vx"], pr["vy"]) or 480
                pr["vx"] += (dx * sp - pr["vx"]) * min(1, dt * 6)
                pr["vy"] += (dy * sp - pr["vy"]) * min(1, dt * 6)
                if pr.get("half") is None:
                    pr["half"] = True
                    pr["hit"].clear()   # hit again on the way back!
            elif pr.get("homing") and pr["owner"]:
                tgt = min((m for m in self.mobs if not m.dead and m.id not in pr["hit"]),
                          key=lambda m: (m.x - pr["x"]) ** 2 + (m.y - pr["y"]) ** 2, default=None)
                if tgt:
                    dx, dy = norm(tgt.x - pr["x"], tgt.y - pr["y"])
                    sp = math.hypot(pr["vx"], pr["vy"]) or 540
                    pr["vx"] += (dx * sp - pr["vx"]) * min(1, dt * 7)
                    pr["vy"] += (dy * sp - pr["vy"]) * min(1, dt * 7)
                    pr["a"] = math.atan2(pr["vy"], pr["vx"])
            pr["x"] += pr["vx"] * dt
            pr["y"] += pr["vy"] * dt
            pr["life"] -= dt
            alive = pr["life"] > 0 and -50 < pr["x"] < C.ARENA_W + 50 and -50 < pr["y"] < C.ARENA_H + 50
            if alive and pr["owner"] is None:          # boss bullet
                for p in self.players.values():
                    if not p.dead and math.hypot(p.x - pr["x"], p.y - pr["y"]) < C.PLAYER_RADIUS + pr["r"]:
                        if self.hurt_player(p, pr["dmg"]):
                            if pr.get("slow"):
                                p.slow_t = max(p.slow_t, pr["slow"])
                            alive = False
                            break
            elif alive:
                owner = pr["owner"]
                for m in self.mobs:
                    if m.dead or m.id in pr["hit"]:
                        continue
                    if math.hypot(m.x - pr["x"], m.y - pr["y"]) < m.r + pr["r"]:
                        pr["hit"].add(m.id)
                        if pr.get("slow"):
                            m.slow = max(m.slow, pr["slow"])
                        if pr["splash"]:
                            for o in self.mobs:
                                if not o.dead and math.hypot(o.x - pr["x"], o.y - pr["y"]) < pr["splash"] + o.r:
                                    dx, dy = norm(o.x - pr["x"], o.y - pr["y"])
                                    self.hurt_mob(o, pr["dmg"], owner, knock=(dx * 50, dy * 50))
                            self.fx.append(dict(k="boom", x=int(pr["x"]), y=int(pr["y"]), r=pr["splash"]))
                        else:
                            self.hurt_mob(m, pr["dmg"], owner, knock=(pr["vx"] * 0.05, pr["vy"] * 0.05), crit=bool(pr.get("crit")))
                        if pr.get("bounce", 0) > 0:
                            pr["bounce"] -= 1
                            nxt = min((o for o in self.mobs if not o.dead and o.id not in pr["hit"] and math.hypot(o.x - pr["x"], o.y - pr["y"]) < 420),
                                      key=lambda o: (o.x - pr["x"]) ** 2 + (o.y - pr["y"]) ** 2, default=None)
                            if nxt:
                                sp = math.hypot(pr["vx"], pr["vy"]) or 700
                                dx, dy = norm(nxt.x - pr["x"], nxt.y - pr["y"])
                                pr["vx"], pr["vy"] = dx * sp, dy * sp
                                pr["a"] = math.atan2(dy, dx)
                                pr["life"] = max(pr["life"], 0.6)
                                break
                            alive = False
                            break
                        if pr["pierce"] <= 0:
                            alive = False
                            break
                        pr["pierce"] -= 1
            if alive:
                keep.append(pr)
        self.proj = keep

    def update_zones(self, dt):
        keep = []
        for z in self.zones:
            z["t"] -= dt
            owner = z["owner"]
            if z["k"] in (0, 2, 4):        # archer rain / player poison / cryo blizzard
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                            if z["k"] in (2, 4):
                                m.slow = max(m.slow, 1.2)
                            self.hurt_mob(m, z["dmg"], owner)
            elif z["k"] == 3:              # boss slime puddle (hurts & slows players)
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for p in self.players.values():
                        if not p.dead and math.hypot(p.x - z["x"], p.y - z["y"]) < z["r"]:
                            p.slow_t = max(p.slow_t, 1.0)
                            self.hurt_player(p, z["dmg"])
            elif z["k"] == 5:              # vortex black hole (pulls mobs in & shreds)
                pull = z.get("pull", 250)
                for m in self.mobs:
                    if m.dead:
                        continue
                    dx, dy = z["x"] - m.x, z["y"] - m.y
                    d = math.hypot(dx, dy)
                    if 8 < d < z["r"] + m.r:
                        pf = pull * (0.35 if m.boss else 1.0) * dt
                        m.x = clamp(m.x + dx / d * pf, 20, C.ARENA_W - 20)
                        m.y = clamp(m.y + dy / d * pf, 20, C.ARENA_H - 20)
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                            m.slow = max(m.slow, 0.8)
                            self.hurt_mob(m, z["dmg"], owner)
                if z["t"] <= 0 and z.get("boom_dmg"):
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] * 1.15 + m.r:
                            dx, dy = norm(m.x - z["x"], m.y - z["y"])
                            self.hurt_mob(m, z["boom_dmg"], owner, knock=(dx * 240, dy * 240), crit=True)
                    self.fx.append(dict(k="boom", x=int(z["x"]), y=int(z["y"]), r=int(z["r"] * 1.15), big=1))
                    self.fx.append(dict(k="nova", x=int(z["x"]), y=int(z["y"]), r=int(z["r"] * 1.15)))
                    self.shake = max(self.shake, 0.5)
            elif z["k"] == 6:              # autonomous turret
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    best, bd = None, z.get("range", 420)
                    for m in self.mobs:
                        if not m.dead:
                            d = math.hypot(m.x - z["x"], m.y - z["y"])
                            if d < bd:
                                best, bd = m, d
                    if best and owner:
                        a = math.atan2(best.y - z["y"], best.x - z["x"])
                        ca, sa = math.cos(a), math.sin(a)
                        self.proj.append(dict(id=self.new_id(), k=z.get("proj", "bullet"),
                                              x=z["x"] + ca * 16, y=z["y"] + sa * 16,
                                              vx=ca * 820, vy=sa * 820, life=0.75, r=7,
                                              dmg=z["dmg"], owner=owner, pierce=1, hit=set(), splash=0, a=a))
            elif z["k"] == 7:              # chrono time-stop dome
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                            m.slow = max(m.slow, 1.5)
                            if not m.boss:
                                m.stun = max(m.stun, 0.35)
                    for q in self.players.values():
                        if not q.dead and math.hypot(q.x - z["x"], q.y - z["y"]) < z["r"]:
                            q.haste_t = max(q.haste_t, 0.6)
                if z["t"] <= 0:
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                            self.hurt_mob(m, z["dmg"], owner, crit=True)
                    self.fx.append(dict(k="nova", x=int(z["x"]), y=int(z["y"]), r=z["r"]))
                    self.shake = max(self.shake, 0.22)
            elif z["k"] == 8 and z["t"] <= 0:  # spear_rain spectral sky spear
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                        m.stun = max(m.stun, z.get("stun", 0.7) * (0.25 if m.boss else 1))
                        self.hurt_mob(m, z["dmg"], owner)
                self.fx.append(dict(k="spear_hit", x=int(z["x"]), y=int(z["y"]), r=z["r"]))
            elif z["k"] == 9 and owner and not owner.dead:  # orbit_burst spinning blades around owner
                z["x"], z["y"] = owner.x, owner.y
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - owner.x, m.y - owner.y) < z["r"] + m.r:
                            self.hurt_mob(m, z["dmg"], owner)
            elif z["k"] == 10:             # holy_pillar (heals allies + burns enemies)
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for q in self.players.values():
                        if not q.dead and math.hypot(q.x - z["x"], q.y - z["y"]) < z["r"]:
                            amt = min(q.mhp - q.hp, q.mhp * z.get("heal", 0.06))
                            q.hp += amt
                            if amt > 0:
                                self.fx.append(dict(k="heal", x=int(q.x), y=int(q.y), v=int(amt)))
                    for m in self.mobs:
                        if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                            self.hurt_mob(m, z["dmg"], owner)
            elif z["k"] == 11 and z["t"] <= 0:  # special: meteor storm (hurts BOTH players & mobs!)
                for q in self.players.values():
                    if not q.dead and math.hypot(q.x - z["x"], q.y - z["y"]) < z["r"]:
                        self.hurt_player(q, z["dmg"] * 1.4)
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                        m.hp -= z["dmg"] * (8.0 if m.boss else 4.0)
                        if m.hp <= 0:
                            m.dead = True
                            self.fx.append(dict(k="die", x=int(m.x), y=int(m.y), m=m.ki))
                self.fx.append(dict(k="boom", x=int(z["x"]), y=int(z["y"]), r=z["r"], big=1))
                self.shake = max(self.shake, 0.25)
            elif z["k"] == 12:             # special: gold rush lucky zone
                z["acc"] += dt
                while z["acc"] >= z["tick"]:
                    z["acc"] -= z["tick"]
                    for q in self.players.values():
                        if not q.dead and math.hypot(q.x - z["x"], q.y - z["y"]) < z["r"]:
                            q.rage_t = max(q.rage_t, 1.2)
                            self.coins.append(dict(id=self.new_id(), x=z["x"] + random.uniform(-70, 70),
                                                   y=z["y"] + random.uniform(-70, 70), v=15, h=0, life=16.0))
            elif z["k"] == 1 and z["t"] <= 0:  # k=1 meteor / star / mine
                for m in self.mobs:
                    if not m.dead and math.hypot(m.x - z["x"], m.y - z["y"]) < z["r"] + m.r:
                        dx, dy = norm(m.x - z["x"], m.y - z["y"])
                        self.hurt_mob(m, z["dmg"], owner, knock=(dx * 150, dy * 150))
                self.fx.append(dict(k="boom", x=int(z["x"]), y=int(z["y"]), r=z["r"], big=1))
                self.shake = max(self.shake, 0.25)
            if z["t"] > 0 and (owner is None or owner.id in self.players):
                keep.append(z)
        self.zones = keep

    # ------------------------------------------------------------ monsters
    def pick_target(self, m):
        if m.taunt is not None and m.taunt_t > 0:
            p = self.players.get(m.taunt)
            if p and not p.dead:
                return p
        best, bd = None, 1e18
        for p in self.players.values():
            if p.dead:
                continue
            d = (p.x - m.x) ** 2 + (p.y - m.y) ** 2
            if d < bd:
                best, bd = p, d
        return best

    def update_mobs(self, dt):
        # spatial grid for separation
        cell = 64
        grid = {}
        for m in self.mobs:
            grid.setdefault((int(m.x // cell), int(m.y // cell)), []).append(m)
        decay = math.exp(-dt * 8)
        for m in self.mobs:
            if m.dead:
                continue
            m.hit = max(0.0, m.hit - dt)
            m.atk_cd = max(0.0, m.atk_cd - dt)
            m.taunt_t = max(0.0, m.taunt_t - dt)
            m.slow = max(0.0, m.slow - dt)
            m.wob += dt * 6
            m.retarget -= dt
            if m.retarget <= 0 or m.target is None or m.target.dead:
                m.target = self.pick_target(m)
                m.retarget = 0.4
            if m.boss:
                self.update_boss(m, dt)
                continue
            vx = vy = 0.0
            if m.stun > 0:
                m.stun -= dt
            elif m.target:
                dx, dy = norm(m.target.x - m.x, m.target.y - m.y)
                sp = m.speed * (0.5 if m.slow > 0 else 1)
                vx, vy = dx * sp, dy * sp
                if m.k == "bat":
                    vx += math.cos(m.wob) * 90
                    vy += math.sin(m.wob * 1.3) * 90
            # separation
            sx = sy = 0.0
            cx, cy = int(m.x // cell), int(m.y // cell)
            for gx in (cx - 1, cx, cx + 1):
                for gy in (cy - 1, cy, cy + 1):
                    for o in grid.get((gx, gy), ()):
                        if o is m or o.boss:
                            continue
                        dx, dy = m.x - o.x, m.y - o.y
                        d2 = dx * dx + dy * dy
                        rr = m.r + o.r
                        if 0 < d2 < rr * rr:
                            d = math.sqrt(d2)
                            push = (rr - d) / rr
                            sx += dx / d * push
                            sy += dy / d * push
            vx += sx * 160 + m.kx
            vy += sy * 160 + m.ky
            m.kx *= decay
            m.ky *= decay
            m.x = clamp(m.x + vx * dt, m.r, C.ARENA_W - m.r)
            m.y = clamp(m.y + vy * dt, m.r, C.ARENA_H - m.r)
            # contact damage
            if m.stun <= 0 and m.atk_cd <= 0:
                for p in self.players.values():
                    if not p.dead and math.hypot(p.x - m.x, p.y - m.y) < m.r + C.PLAYER_RADIUS:
                        if self.hurt_player(p, m.dmg):
                            m.atk_cd = C.MOB_ATTACK_CD
                        break

    def boss_bullet(self, m, a, sp, dmg, life, k="boss", r=12, slow=0):
        self.proj.append(dict(id=self.new_id(), k=k, x=m.x, y=m.y, vx=math.cos(a) * sp, vy=math.sin(a) * sp,
                              life=life, r=r, dmg=dmg, owner=None, pierce=0, hit=set(), splash=0, slow=slow, a=a))

    def update_boss(self, m, dt):
        B, b, bd = C.BOSS, m.boss, self.bdef
        rage = m.hp < m.mhp * B["rage_at"]
        if m.stun > 0:
            m.stun -= dt
            return
        tgt = m.target
        if b.state == "move":
            if tgt:
                dx, dy = norm(tgt.x - m.x, tgt.y - m.y)
                sp = m.speed * (1.3 if rage else 1) * (0.5 if m.slow > 0 else 1)
                m.x = clamp(m.x + dx * sp * dt, m.r, C.ARENA_W - m.r)
                m.y = clamp(m.y + dy * sp * dt, m.r, C.ARENA_H - m.r)
            b.atk_t -= dt
            if b.atk_t <= 0 and tgt:
                b.atk_t = bd["attack_every"] * (0.65 if rage else 1)
                choices = list(bd["attacks"])
                weights = [bd["attacks"][k] * (0 if k in ("slime_split", "demon_legion") and len(self.mobs) > 90 else 1) for k in choices]
                atk = random.choices(choices, weights=weights)[0]
                alive = [p for p in self.players.values() if not p.dead] or [tgt]
                bcol = bd["color"]
                # ===== 1. SLIME KING (Toxic Acid & Splitting) =====
                if atk == "slime_bounce":
                    s = B["bounce"]
                    b.state, b.hops, b.t = "bounce", s["hops"] + (1 if rage else 0), 0.0
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "acid_puddle":
                    s = B["puddle"]
                    for i in range(s["count"] + (2 if rage else 0)):
                        x = clamp(tgt.x + random.uniform(-220, 220), 60, C.ARENA_W - 60)
                        y = clamp(tgt.y + random.uniform(-220, 220), 60, C.ARENA_H - 60)
                        self.zones.append(dict(k=3, x=x, y=y, r=s["radius"], t=s["dur"], T=s["dur"], acc=0.0,
                                               tick=s["tick"], dmg=s["dmg"] * m.dmg, owner=None))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "slime_split":
                    hp, dmg = self.scale()
                    cnt = 5 + (2 if rage else 0)
                    for i in range(cnt):
                        a = i * TAU / cnt
                        sx = clamp(m.x + math.cos(a) * 115, 30, C.ARENA_W - 30)
                        sy = clamp(m.y + math.sin(a) * 115, 30, C.ARENA_H - 30)
                        self.mobs.append(Mob(self.new_id(), "slime", sx, sy, hp * 0.9, dmg))
                        self.boss_bullet(m, a, 240, 0.7 * m.dmg, 2.2, k="boss")
                    self.fx.append(dict(k="slam", x=int(m.x), y=int(m.y), r=140, col="#51cf66"))
                # ===== 2. GOBLIN WARLORD (Brutal Charge, Axe Fan & Seismic Stomp) =====
                elif atk == "warlord_charge":
                    s = B["charge"]
                    dx, dy = norm(tgt.x - m.x, tgt.y - m.y)
                    x2 = clamp(m.x + dx * s["len"], m.r, C.ARENA_W - m.r)
                    y2 = clamp(m.y + dy * s["len"], m.r, C.ARENA_H - m.r)
                    b.state, b.t = "windup", s["delay"]
                    b.charge = (m.x, m.y, x2, y2)
                    self.tele.append(dict(k=1, x=m.x, y=m.y, x2=x2, y2=y2, w=s["width"], t=s["delay"], T=s["delay"], src=m, col="#ff6b35"))
                elif atk == "axe_fan":
                    s = B["axe"]
                    base = math.atan2(tgt.y - m.y, tgt.x - m.x)
                    cnt = s["count"] + (2 if rage else 0)
                    for i in range(cnt):
                        a = base + (i - (cnt - 1) / 2) * (s["spread"] / max(1, cnt - 1))
                        self.boss_bullet(m, a, s["speed"], s["dmg"] * m.dmg, s["life"], k="axe", r=16)
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "war_stomp":
                    for wi, (rad, dly) in enumerate([(155, 0.72), (275, 1.12), (395, 1.52)]):
                        self.tele.append(dict(k=0, x=m.x, y=m.y, r=rad, t=dly, T=dly, dmg=1.35 * m.dmg, src=m, col="#ff922b"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                # ===== 3. PUMPKIN DEMON (Cursed Bombs, Phantom Blink & Spectral Wisps) =====
                elif atk == "pumpkin_bomb":
                    s = B["bomb"]
                    for i in range(s["count"] + (2 if rage else 0)):
                        p = alive[i % len(alive)]
                        x = clamp(p.x + random.uniform(-180, 180), 50, C.ARENA_W - 50)
                        y = clamp(p.y + random.uniform(-180, 180), 50, C.ARENA_H - 50)
                        self.tele.append(dict(k=0, x=x, y=y, r=s["radius"], t=s["delay"], T=s["delay"],
                                              dmg=s["dmg"] * m.dmg, src=m, bomb=s["shards"], col="#ff922b", fx="boom"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "cursed_blink":
                    ox, oy = m.x, m.y
                    ang = random.uniform(0, TAU)
                    m.x = clamp(tgt.x + math.cos(ang) * 145, m.r, C.ARENA_W - m.r)
                    m.y = clamp(tgt.y + math.sin(ang) * 145, m.r, C.ARENA_H - m.r)
                    self.fx.append(dict(k="blink_fx", x1=int(ox), y1=int(oy), x2=int(m.x), y2=int(m.y), r=115))
                    self.tele.append(dict(k=0, x=m.x, y=m.y, r=175, t=0.72, T=0.72, dmg=1.55 * m.dmg, src=m, bomb=8, col="#cc5de8"))
                elif atk == "lantern_wisp":
                    s = B["ring"]
                    for ri in range(2 if rage else 1):
                        off = random.uniform(0, TAU)
                        for i in range(s["count"]):
                            self.boss_bullet(m, off + i * TAU / s["count"], s["speed"] * (1 - 0.25 * ri), s["dmg"] * m.dmg, s["life"], k="fire")
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                # ===== 4. ANCIENT FROST DRAGON (Cryo Breath, Glacier Prison & Ice Shatter) =====
                elif atk == "frost_breath":
                    s = B["breath"]
                    b.state, b.t, b.acc = "breath", s["time"], 0.0
                    b.aim = math.atan2(tgt.y - m.y, tgt.x - m.x) - s["spread"] / 2
                    b.sweep = s["spread"] / s["time"]
                    self.fx.append(dict(k="nova", x=int(m.x), y=int(m.y), r=140))
                elif atk == "glacier_prison":
                    for i in range(3 + (2 if rage else 0)):
                        p = alive[i % len(alive)]
                        gx = clamp(p.x + random.uniform(-190, 190), 60, C.ARENA_W - 60)
                        gy = clamp(p.y + random.uniform(-190, 190), 60, C.ARENA_H - 60)
                        self.tele.append(dict(k=0, x=gx, y=gy, r=115, t=0.9, T=0.9, dmg=1.35 * m.dmg, src=m, col="#74d9f7", fx="nova"))
                        self.zones.append(dict(k=4, x=gx, y=gy, r=110, t=4.2, T=4.2, acc=0.0, tick=0.45, dmg=0.35 * m.dmg, owner=None))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "ice_shatter":
                    cnt = 14 + (4 if rage else 0)
                    off = random.uniform(0, TAU)
                    for i in range(cnt):
                        self.boss_bullet(m, off + i * TAU / cnt, 340, 0.8 * m.dmg, 2.8, k="ice", r=12, slow=1.6)
                    self.fx.append(dict(k="nova", x=int(m.x), y=int(m.y), r=180))
                # ===== 5. ABYSSAL DEMON OVERLORD (Abyss Lasers, Hell Chains & Demon Legion) =====
                elif atk == "abyss_laser":
                    s = B["laser"]
                    cnt = s["beams"] + (2 if rage else 0)
                    off = math.atan2(tgt.y - m.y, tgt.x - m.x)
                    for i in range(cnt):
                        a = off + i * TAU / cnt
                        x2 = m.x + math.cos(a) * s["len"]
                        y2 = m.y + math.sin(a) * s["len"]
                        self.tele.append(dict(k=2, x=m.x, y=m.y, x2=x2, y2=y2, w=s["width"],
                                              t=s["delay"], T=s["delay"], dmg=s["dmg"] * m.dmg, src=m, col="#be4bdb"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "hell_chains":
                    for i in range(5 + (2 if rage else 0)):
                        p = alive[i % len(alive)]
                        hx = clamp(p.x + random.uniform(-150, 150), 40, C.ARENA_W - 40)
                        hy = clamp(p.y + random.uniform(-150, 150), 40, C.ARENA_H - 40)
                        dly = 0.72 + i * 0.14
                        self.tele.append(dict(k=0, x=hx, y=hy, r=86, t=dly, T=dly, dmg=1.55 * m.dmg, src=m, col="#da77f2", fx="spear_hit"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "demon_legion":
                    hp, dmg = self.scale()
                    cnt = 4 + (2 if rage else 0)
                    for i in range(cnt):
                        a = i * TAU / cnt
                        self.mobs.append(Mob(self.new_id(), "orc", clamp(m.x + math.cos(a) * 120, 30, C.ARENA_W - 30),
                                             clamp(m.y + math.sin(a) * 120, 30, C.ARENA_H - 30), hp, dmg))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                # ===== 6. MOLTEN MAGMA BEHEMOTH (Meteor Rain, Magma Eruption & Lava Wave) =====
                elif atk == "meteor_rain":
                    for i in range(5 + (3 if rage else 0)):
                        p = alive[i % len(alive)]
                        mx = clamp(p.x + random.uniform(-230, 230), 50, C.ARENA_W - 50)
                        my = clamp(p.y + random.uniform(-230, 230), 50, C.ARENA_H - 50)
                        dly = 0.85 + i * 0.14
                        self.tele.append(dict(k=0, x=mx, y=my, r=105, t=dly, T=dly, dmg=1.6 * m.dmg, src=m, col="#ff5d1f", fx="boom"))
                        self.zones.append(dict(k=1, x=mx, y=my, r=92, t=dly, T=dly, acc=0.0, tick=99.0, dmg=0, owner=None))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "magma_eruption":
                    for i in range(6 + (2 if rage else 0)):
                        ang = i * TAU / (6 + (2 if rage else 0)) + random.uniform(-0.2, 0.2)
                        dist = random.uniform(120, 310)
                        ex = clamp(m.x + math.cos(ang) * dist, 50, C.ARENA_W - 50)
                        ey = clamp(m.y + math.sin(ang) * dist, 50, C.ARENA_H - 50)
                        self.tele.append(dict(k=0, x=ex, y=ey, r=95, t=0.82, T=0.82, dmg=1.45 * m.dmg, src=m, col="#ff922b", fx="boom"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "lava_wave":
                    base = math.atan2(tgt.y - m.y, tgt.x - m.x)
                    for wv in range(3):
                        for i in range(-2, 3):
                            self.boss_bullet(m, base + i * 0.22, 320 + wv * 55, 0.85 * m.dmg, 2.4, k="fire", r=14)
                    self.fx.append(dict(k="boom", x=int(m.x), y=int(m.y), r=150, big=1))
                # ===== 7. TEMPEST ELECTRO RAIJU (Lightning Storm, Thunder Dash & Electro Spiral) =====
                elif atk == "lightning_storm":
                    for i in range(6 + (3 if rage else 0)):
                        p = alive[i % len(alive)]
                        lx = clamp(p.x + random.uniform(-160, 160), 40, C.ARENA_W - 40)
                        ly = clamp(p.y + random.uniform(-160, 160), 40, C.ARENA_H - 40)
                        dly = 0.58 + i * 0.12
                        self.tele.append(dict(k=0, x=lx, y=ly, r=74, t=dly, T=dly, dmg=1.45 * m.dmg, src=m, col="#339af0", fx="zap"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "thunder_dash":
                    pts = [[int(m.x), int(m.y)]]
                    for _ in range(3 if rage else 2):
                        ang = random.uniform(0, TAU)
                        nx = clamp(tgt.x + math.cos(ang) * 170, m.r, C.ARENA_W - m.r)
                        ny = clamp(tgt.y + math.sin(ang) * 170, m.r, C.ARENA_H - m.r)
                        self.tele.append(dict(k=2, x=m.x, y=m.y, x2=nx, y2=ny, w=40, t=0.62, T=0.62, dmg=1.45 * m.dmg, src=m, col="#4dabf7"))
                        m.x, m.y = nx, ny
                        pts.append([int(nx), int(ny)])
                    self.fx.append(dict(k="slash_chain", pts=pts))
                elif atk == "electro_orb":
                    b.state, b.t, b.acc = "spiral", 1.9, 0.0
                    b.spin = random.uniform(0, TAU)
                    self.fx.append(dict(k="zap", x=int(m.x), y=int(m.y)))
                # ===== 8. ELDRITCH VOID LEVIATHAN (Black Hole Vortex, Void Rift & Astral Barrage) =====
                elif atk == "vortex_pull":
                    for p in self.players.values():
                        if not p.dead and math.hypot(p.x - m.x, p.y - m.y) < 540:
                            dx2, dy2 = norm(m.x - p.x, m.y - p.y)
                            p.x = clamp(p.x + dx2 * 165, 24, C.ARENA_W - 24)
                            p.y = clamp(p.y + dy2 * 165, 24, C.ARENA_H - 24)
                    self.zones.append(dict(k=5, x=m.x, y=m.y, r=210, t=1.6, T=1.6, acc=0.0, tick=99.0, dmg=0, owner=None))
                    self.tele.append(dict(k=0, x=m.x, y=m.y, r=245, t=0.95, T=0.95, dmg=1.8 * m.dmg, src=m, bomb=10, col="#7048e8"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "void_rift":
                    for i in range(4 + (2 if rage else 0)):
                        a = random.uniform(0, TAU)
                        rx = clamp(tgt.x + random.uniform(-140, 140), 60, C.ARENA_W - 60)
                        ry = clamp(tgt.y + random.uniform(-140, 140), 60, C.ARENA_H - 60)
                        self.tele.append(dict(k=2, x=rx - math.cos(a) * 320, y=ry - math.sin(a) * 320,
                                              x2=rx + math.cos(a) * 320, y2=ry + math.sin(a) * 320,
                                              w=36, t=0.9, T=0.9, dmg=1.6 * m.dmg, src=m, col="#845ef7"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "astral_barrage":
                    s = B["barrage"]
                    for i in range(s["count"] + (3 if rage else 0)):
                        p = alive[i % len(alive)]
                        off = 0 if i < len(alive) else 230
                        x = clamp(p.x + random.uniform(-off, off), 40, C.ARENA_W - 40)
                        y = clamp(p.y + random.uniform(-off, off), 40, C.ARENA_H - 40)
                        d = s["delay"] + random.uniform(0, 0.45)
                        self.tele.append(dict(k=0, x=x, y=y, r=s["radius"], t=d, T=d, dmg=s["dmg"] * m.dmg, src=m, col="#9775fa"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                # ===== 9. FALLEN CELESTIAL SERAPH (Judgment Cross-Grid, Heaven Spears & Cathedral Pillars) =====
                elif atk == "cross_grid":
                    span = 680
                    for off in ([-110, 0, 110] if rage else [-80, 80]):
                        self.tele.append(dict(k=2, x=clamp(tgt.x - span, 10, C.ARENA_W - 10), y=clamp(tgt.y + off, 10, C.ARENA_H - 10),
                                              x2=clamp(tgt.x + span, 10, C.ARENA_W - 10), y2=clamp(tgt.y + off, 10, C.ARENA_H - 10),
                                              w=34, t=1.05, T=1.05, dmg=1.65 * m.dmg, src=m, col="#ffd43b"))
                        self.tele.append(dict(k=2, x=clamp(tgt.x + off, 10, C.ARENA_W - 10), y=clamp(tgt.y - span, 10, C.ARENA_H - 10),
                                              x2=clamp(tgt.x + off, 10, C.ARENA_W - 10), y2=clamp(tgt.y + span, 10, C.ARENA_H - 10),
                                              w=34, t=1.05, T=1.05, dmg=1.65 * m.dmg, src=m, col="#ffd43b"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "heaven_spears":
                    for i in range(6 + (3 if rage else 0)):
                        p = alive[i % len(alive)]
                        sx = clamp(p.x + random.uniform(-210, 210), 40, C.ARENA_W - 40)
                        sy = clamp(p.y + random.uniform(-210, 210), 40, C.ARENA_H - 40)
                        dly = 0.78 + i * 0.12
                        self.zones.append(dict(k=8, x=sx, y=sy, r=82, t=dly, T=dly, acc=0.0, tick=99.0, dmg=0, owner=None))
                        self.tele.append(dict(k=0, x=sx, y=sy, r=82, t=dly, T=dly, dmg=1.55 * m.dmg, src=m, col="#ffe066", fx="spear_hit"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "judgment_pillar":
                    for i in range(3 + (1 if rage else 0)):
                        p = alive[i % len(alive)]
                        px = clamp(p.x + random.uniform(-160, 160), 60, C.ARENA_W - 60)
                        py = clamp(p.y + random.uniform(-160, 160), 60, C.ARENA_H - 60)
                        self.zones.append(dict(k=10, x=px, y=py, r=115, t=3.2, T=3.2, acc=0.0, tick=0.5, dmg=0.45 * m.dmg, owner=None))
                        self.tele.append(dict(k=0, x=px, y=py, r=115, t=0.85, T=0.85, dmg=1.5 * m.dmg, src=m, col="#ffd43b", fx="spear_hit"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                # ===== 10. NEBULA STAR-EATER OVERLORD (Galaxy Spiral, Supernova Nova & Star Collapse) =====
                elif atk == "galaxy_spiral":
                    b.state, b.t, b.acc = "spiral", B["spiral"]["time"], 0.0
                    b.spin = random.uniform(0, TAU)
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
                elif atk == "supernova_nova":
                    pts = []
                    for i in range(6 + (2 if rage else 0)):
                        a = i * TAU / (6 + (2 if rage else 0)) + random.uniform(-0.15, 0.15)
                        sx = clamp(m.x + math.cos(a) * 240, 50, C.ARENA_W - 50)
                        sy = clamp(m.y + math.sin(a) * 240, 50, C.ARENA_H - 50)
                        self.tele.append(dict(k=0, x=sx, y=sy, r=115, t=0.95, T=0.95, dmg=1.75 * m.dmg, src=m, bomb=6, col="#ff4f8b"))
                        pts.append([int(sx), int(sy)])
                    self.fx.append(dict(k="genesis_fx", x=int(m.x), y=int(m.y), r=260, pts=pts))
                elif atk == "star_collapse":
                    cnt = 6 + (2 if rage else 0)
                    for i in range(cnt):
                        a = i * TAU / cnt
                        sx = clamp(tgt.x + math.cos(a) * 190, 50, C.ARENA_W - 50)
                        sy = clamp(tgt.y + math.sin(a) * 190, 50, C.ARENA_H - 50)
                        self.tele.append(dict(k=0, x=sx, y=sy, r=92, t=0.85 + i * 0.1, T=0.85 + i * 0.1, dmg=1.6 * m.dmg, src=m, col="#00f5d4", fx="boom"))
                    self.fx.append(dict(k="roar", x=int(m.x), y=int(m.y)))
        elif b.state == "bounce":
            s = B["bounce"]
            b.t -= dt
            if b.t <= 0:
                if b.hops > 0 and tgt:
                    b.hops -= 1
                    b.t = s["delay"] + 0.15
                    dx, dy = tgt.x - m.x, tgt.y - m.y
                    d = math.hypot(dx, dy)
                    step = min(d, 300)
                    tx = clamp(m.x + (dx / d * step if d > 1 else 0), m.r, C.ARENA_W - m.r)
                    ty = clamp(m.y + (dy / d * step if d > 1 else 0), m.r, C.ARENA_H - m.r)
                    self.tele.append(dict(k=0, x=tx, y=ty, r=s["radius"], t=s["delay"], T=s["delay"],
                                          dmg=s["dmg"] * m.dmg, src=m, hop=True))
                else:
                    b.state = "move"
        elif b.state == "breath":
            s = B["breath"]
            b.t -= dt
            b.acc += dt
            b.aim += b.sweep * dt
            while b.acc >= s["every"]:
                b.acc -= s["every"]
                for off in (-0.12, 0, 0.12):
                    self.boss_bullet(m, b.aim + off, s["speed"], s["dmg"] * m.dmg, s["life"], k="ice", r=11, slow=1.5)
            if b.t <= 0:
                b.state = "move"
        elif b.state == "spiral":
            s = B["spiral"]
            bk = "ice" if bd["key"] == "dragon" else "boss"
            b.t -= dt
            b.acc += dt
            while b.acc >= s["every"]:
                b.acc -= s["every"]
                b.spin += 0.23 * (1.3 if rage else 1)
                arms = s["arms"] + (1 if rage else 0)
                for k in range(arms):
                    self.boss_bullet(m, b.spin + k * TAU / arms, s["speed"], s["dmg"] * m.dmg, s["life"], k=bk, slow=1.0 if bk == "ice" else 0)
            if b.t <= 0:
                b.state = "move"
        elif b.state == "windup":
            b.t -= dt
            if b.t <= 0:
                b.state, b.t = "charge", B["charge"]["time"]
                b.hitset = set()
        elif b.state == "charge":
            x1, y1, x2, y2 = b.charge
            T = B["charge"]["time"]
            b.t -= dt
            f = clamp(1 - b.t / T, 0, 1)
            m.x, m.y = x1 + (x2 - x1) * f, y1 + (y2 - y1) * f
            for p in self.players.values():
                if p.id not in b.hitset and not p.dead and math.hypot(p.x - m.x, p.y - m.y) < m.r + C.PLAYER_RADIUS + 10:
                    if self.hurt_player(p, B["charge"]["dmg"] * m.dmg):
                        b.hitset.add(p.id)
            if b.t <= 0:
                b.state = "move"
                self.shake = max(self.shake, 0.3)
        # contact damage
        if m.atk_cd <= 0:
            for p in self.players.values():
                if not p.dead and math.hypot(p.x - m.x, p.y - m.y) < m.r + C.PLAYER_RADIUS:
                    if self.hurt_player(p, m.dmg):
                        m.atk_cd = C.MOB_ATTACK_CD
                    break

    def update_tele(self, dt):
        keep = []
        for t in self.tele:
            t["t"] -= dt
            if t["src"].dead:
                continue
            if t["t"] <= 0:
                if t["k"] == 0:
                    if t.get("hop"):
                        t["src"].x, t["src"].y = t["x"], t["y"]
                    for p in self.players.values():
                        if not p.dead and math.hypot(p.x - t["x"], p.y - t["y"]) < t["r"] + C.PLAYER_RADIUS * 0.5:
                            self.hurt_player(p, t["dmg"])
                    if t.get("bomb"):
                        n = t["bomb"]
                        for i in range(n):
                            a = i * TAU / n + 0.3
                            self.proj.append(dict(id=self.new_id(), k="boss", x=t["x"], y=t["y"], vx=math.cos(a) * 260,
                                                  vy=math.sin(a) * 260, life=1.8, r=10, dmg=t["dmg"] * 0.45, owner=None,
                                                  pierce=0, hit=set(), splash=0, a=a))
                    fxk = t.get("fx")
                    if fxk == "zap":
                        self.fx.append(dict(k="zap", x=int(t["x"]), y=int(t["y"])))
                    elif fxk == "spear_hit":
                        self.fx.append(dict(k="spear_hit", x=int(t["x"]), y=int(t["y"]), r=t["r"]))
                    elif fxk == "nova":
                        self.fx.append(dict(k="nova", x=int(t["x"]), y=int(t["y"]), r=t["r"]))
                    elif fxk == "boom":
                        self.fx.append(dict(k="boom", x=int(t["x"]), y=int(t["y"]), r=t["r"], big=1))
                    else:
                        self.fx.append(dict(k="slam", x=int(t["x"]), y=int(t["y"]), r=t["r"], col=t.get("col")))
                    self.shake = max(self.shake, 0.3)
                elif t["k"] == 2:          # Elemental Boss laser beam
                    for p in self.players.values():
                        if not p.dead and seg_dist(p.x, p.y, t["x"], t["y"], t["x2"], t["y2"]) < t["w"] / 2 + C.PLAYER_RADIUS:
                            self.hurt_player(p, t["dmg"])
                    self.fx.append(dict(k="laser", x1=int(t["x"]), y1=int(t["y"]), x2=int(t["x2"]), y2=int(t["y2"]), w=t["w"], col=t.get("col") or "#be4bdb"))
                    self.shake = max(self.shake, 0.35)
                continue
            keep.append(t)
        self.tele = keep

    def update_coins(self, dt):
        """Gold (h=0), hearts (h=1), XP gems (h=2) and magnet cores (h=3) on the ground."""
        keep = []
        alive = [p for p in self.players.values() if not p.dead]
        puller = self.players.get(self.magnet_pull)
        if puller is None or puller.dead:
            self.magnet_pull = puller = None
        gems = 0
        for c in self.coins:
            h = c["h"]
            c["life"] -= dt
            taken = False
            if puller is not None and h in (0, 2):        # magnet core: everything flies to the puller
                dx, dy = puller.x - c["x"], puller.y - c["y"]
                d = math.hypot(dx, dy) or 1
                step = min(d, C.MAGNET_CORE_PULL * dt)
                c["x"] += dx / d * step
                c["y"] += dy / d * step
                c["life"] = max(c["life"], 1.0)
            for p in alive:
                dx, dy = p.x - c["x"], p.y - c["y"]
                d = math.hypot(dx, dy)
                if d < C.PICKUP_RADIUS:
                    if h == 1:
                        amt = min(p.mhp - p.hp, p.mhp * C.HEART_HEAL)
                        p.hp += amt
                        self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
                    elif h == 2:
                        self.gain_xp(p, c["v"])
                        self.fx.append(dict(k="gem", id=p.id))
                    elif h == 3:
                        self.magnet_pull = p.id
                        self.fx.append(dict(k="magnet", id=p.id, x=int(p.x), y=int(p.y)))
                    elif h == 4:  # Survivor.io Supply Crate -> Meat / Magnet / Screen-Clear Bomb / Gold!
                        roll = random.random()
                        if roll < 0.30:
                            amt = min(p.mhp - p.hp, p.mhp * 0.50)
                            p.hp += amt
                            self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=int(amt)))
                            self.fx.append(dict(k="banner", text="🍖 Thùng Tiếp Tế: Thịt Hồi 50% Máu!", small=1))
                        elif roll < 0.55:
                            self.magnet_pull = p.id
                            self.fx.append(dict(k="magnet", id=p.id, x=int(p.x), y=int(p.y)))
                            self.fx.append(dict(k="banner", text="🧲 Thùng Tiếp Tế: Nam Châm Hút Toàn Bản Đồ!", small=1))
                        elif roll < 0.80:
                            for m in self.mobs:
                                if not m.dead and not m.boss and math.hypot(m.x - p.x, m.y - p.y) < 750:
                                    self.hurt_mob(m, m.mhp * 2, p, crit=True)
                            self.fx.append(dict(k="boom", x=int(p.x), y=int(p.y), r=420, big=1))
                            self.fx.append(dict(k="banner", text="💣 BOM HỦY DIỆT! Quét sạch quái xung quanh!", small=1))
                            self.shake = max(self.shake, 0.45)
                        else:
                            p.gold += 80 * p.goldf
                            self.fx.append(dict(k="banner", text="💰 Thùng Tiếp Tế: +80 Vàng!", small=1))
                    elif h == 5:  # Elite Lucky Chest -> Free Upgrade + Gold!
                        p.gold += c["v"] * p.goldf
                        p.pending.append(self.roll_upgrades(p))
                        self.fx.append(dict(k="lvl", id=p.id, lv=p.lvl))
                        self.fx.append(dict(k="banner", text="🎁 Rương Tinh Anh: +1 Lõi Miễn Phí & Vàng!", small=1))
                        self.fx.append(dict(k="banner", text=f"{p.name} nhặt Lõi Nam Châm! Hút toàn bộ kinh nghiệm!", small=1))
                    else:
                        p.gold += c["v"] * p.goldf
                        self.fx.append(dict(k="coin", id=p.id))
                    taken = True
                    break
                radius = p.xp_magnet if h == 2 else p.magnet
                if d < radius and h != 3:
                    sp = 520 if h != 2 else 420 + 300 * (1 - d / radius)
                    c["x"] += dx / d * sp * dt
                    c["y"] += dy / d * sp * dt
                    break
            if not taken and c["life"] > 0:
                keep.append(c)
                if h == 2:
                    gems += 1
        self.coins = keep
        self.gem_count = gems
        if puller is not None and not any(c["h"] in (0, 2) for c in self.coins):
            self.magnet_pull = None

    # ------------------------------------------------------------ snapshot
    def snapshot(self):
        players = []
        for p in self.players.values():
            flags = (1 if p.dash_t > 0 else 0) | (2 if p.invuln > 0 else 0) | (4 if p.whirl_t > 0 else 0) \
                | (8 if p.fort_t > 0 else 0) | (16 if p.hurt_t > 0 else 0) \
                | (32 if p.shield_up else 0) | (64 if p.rage_t > 0 else 0)
            players.append(dict(i=p.id, n=p.name, c=p.char, hid=p.hero_id, h=p.hair, x=int(p.x), y=int(p.y), hp=int(math.ceil(p.hp)),
                                mhp=int(p.mhp), a=round(p.a, 2), d=1 if p.dead else 0, rt=round(p.dead_t, 1),
                                f=flags, s=int(p.score), g=int(p.gold), w=p.look[0], ar=p.look[1],
                                lv=p.lvl, xp=round(p.xp / p.xp_next, 2), xpv=int(p.xp), xpn=int(p.xp_next), up=p.pending[0] if p.pending else None,
                                np=len(p.pending), u=p.ups, ev=p.evolved[1] if p.evolved else "", cb=p.combo, pet=p.pet_id or "",
                                cd=[round(p.atk_cd * p.aspd / p.d["attack"]["cd"], 2),
                                    round(p.dash_cd / (p.d["dash_cd"] * p.cdr), 2),
                                    round(p.sk_cd / (p.d["skill"]["cd"] * p.cdr), 2), round(p.sk_cd, 1),
                                    round(p.sk2_cd / (p.d["skill2"]["cd"] * p.cdr), 2), round(p.sk2_cd, 1)]))
        mobs, boss = [], None
        for m in self.mobs:
            if m.dead:
                continue
            fl = (1 if m.hit > 0 else 0) | (2 if m.stun > 0 else 0) | (4 if m.slow > 0 else 0) | (8 if m.elite else 0)
            mobs.append([m.id, m.ki, int(m.x), int(m.y), int(100 * m.hp / m.mhp), fl])
            if m.boss:
                b = m.boss
                boss = dict(id=m.id, hp=int(m.hp), mhp=int(m.mhp), lv=b.level,
                            rage=1 if m.hp < m.mhp * C.BOSS["rage_at"] else 0, st=b.state)
        snap = dict(
            t="s", ph=self.phase, tm=round(self.timer, 1), el=round(self.elapsed, 1), sh=round(self.shake, 2),
            md=self.mode, wv=self.wave, chp=int(self.crystal_hp), cmhp=int(self.crystal_mhp),
            p=players, m=mobs, b=boss, lv=self.level, won=1 if (self.won or self.victory_t is not None) else 0,
            ch=[int(self.chest["x"]), int(self.chest["y"]), 1 if self.chest["open"] else 0, round(self.chest["t"], 2)] if self.chest else None,
            cn=[self.cine["k"], round(self.cine["t"], 2), self.cine["T"], int(self.cine["x"]), int(self.cine["y"])] if self.cine else None,
            bs=None if self.boss_spawned else round(self.bdef["spawn_at"] - self.elapsed, 1),
            pz=[[p.name, round(C.PICK_TIMEOUT - p.pick_t)] for p in self.players.values() if p.pending] if self.paused else [],
            pr=[[pr["id"], PROJ_KINDS.index(pr["k"]), int(pr["x"]), int(pr["y"]), round(pr["a"], 2)] for pr in self.proj],
            co=[[c["id"], int(c["x"]), int(c["y"]), c["h"], 0 if c["h"] != 2 else (1 if c["v"] < 2 else 2 if c["v"] < 5 else 3 if c["v"] < 15 else 4)]
                for c in self.coins],
            z=[[z["k"], int(z["x"]), int(z["y"]), z["r"], round(z["t"], 2), z["T"]] for z in self.zones],
            te=[[t["k"], int(t["x"]), int(t["y"]), t.get("r", 0), int(t.get("x2", 0)), int(t.get("y2", 0)),
                 t.get("w", 0), round(t["t"], 2), t["T"], t.get("col", "")] for t in self.tele],
            fx=self.fx,
        )
        self.fx = []
        return snap
