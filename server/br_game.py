"""Authoritative Battle Royale (Surviv.io style) simulation for Chibi Raid."""
import math
import random

import br_config as B

TAU = math.tau
OBS_KINDS = ["rock", "tree", "bush", "crate", "goldcrate", "barrel", "airdrop"]
LOOT_KINDS = [
    "pistol", "smg", "vector", "shotgun", "spas", "ar", "m249", "sniper",
    "ammo", "bandage", "medkit", "soda", "frag",
    "vest1", "vest2", "vest3", "helm1", "helm2", "helm3",
    "scope2", "scope4", "scope8",
]
GUN_KEYS = ("pistol", "smg", "vector", "shotgun", "spas", "ar", "m249", "sniper")


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def norm(x, y):
    d = math.hypot(x, y)
    return (x / d, y / d) if d > 1e-6 else (0.0, 0.0)


class BRPlayer:
    def __init__(self, pid, key, name, hair, is_bot=False):
        self.id, self.key, self.name, self.hair, self.bot = pid, key, name, hair, is_bot
        self.x = random.uniform(220, B.BR_W - 220)
        self.y = random.uniform(220, B.BR_H - 220)
        self.a = random.uniform(0, TAU)
        self.mx = self.my = 0.0
        self.firing = False
        self.hp = float(B.BASE_HP)
        self.mhp = float(B.BASE_HP)
        self.lvl = 1
        self.dmg_mult = 1.0
        self.spd_mult = 1.0
        self.boost = 0.0             # 0..100 adrenaline (regen + speed)
        self.vest = 0                # 0..3
        self.helm = 0                # 0..3
        self.scope = 1               # 1, 2, 4, 8
        # 2 weapon slots: each is dict(k, mag)
        self.slots = [dict(k="fist", mag=0), dict(k="fist", mag=0)]
        self.slot = 0
        self.ammo = 24
        self.bandages = 2
        self.medkits = 0
        self.sodas = 1
        self.frags = 1               # start with 1 Frag Grenade!
        # timers
        self.atk_cd = 0.0
        self.reload_t = 0.0
        self.reload_T = 0.0
        self.use_kind = None         # "bandage" | "medkit" | "soda"
        self.use_t = 0.0
        self.use_T = 0.0
        self.hurt_t = 0.0
        self.dead = False
        self.place = 0
        self.kills = 0
        self.dmg = 0.0
        self.settled = False
        # input seqs
        self.rel_seq = self.use_seq = self.swap_seq = self.pick_seq = None
        # bot AI state
        self.bt = 0.0
        self.bdir = (0.0, 0.0)
        self.bstraf = 1

    @property
    def wep(self):
        return self.slots[self.slot]

    @property
    def wdef(self):
        return B.WEAPONS[self.wep["k"]]


class BRGame:
    def __init__(self):
        self.players = {}     # pid -> BRPlayer (both humans and bots)
        self.humans = set()   # pids of human players
        self.phase = "idle"
        self.timer = 0.0
        self.elapsed = 0.0
        self.reset_world()

    def reset_world(self):
        self.obs = []
        self.loot = []
        self.proj = []
        self.nades = []
        self.airdrop_times = [35.0, 85.0]
        self.fx = []
        self.kills_feed = []
        self.nid = 100
        self.bot_id = -1
        # safe zone
        self.zx = B.BR_W / 2
        self.zy = B.BR_H / 2
        self.zr = B.BR_W * 0.72
        self.nx, self.ny, self.nr = self.zx, self.zy, B.ZONE_PHASES[0][2]
        self.zphase = 0
        self.zstate = "wait"
        self.zt = B.ZONE_PHASES[0][0]
        self.z0 = (self.zx, self.zy, self.zr)
        self.zone_dps = B.ZONE_PHASES[0][3]
        self.zone_acc = 0.0
        self.total_players = 0

    def new_id(self):
        self.nid += 1
        return self.nid

    def can_join(self):
        return self.phase in ("idle", "countdown")

    def add_human(self, pid, key, name, hair):
        p = BRPlayer(pid, key, name, hair or "#ff7a59", is_bot=False)
        self.players[pid] = p
        self.humans.add(pid)
        if self.phase == "idle":
            self.phase = "countdown"
            self.timer = float(B.BR_COUNTDOWN)
        return p

    def remove_human(self, pid):
        self.humans.discard(pid)
        p = self.players.get(pid)
        if p and self.phase == "countdown":
            self.players.pop(pid, None)
        elif p and not p.dead and self.phase == "playing":
            self.kill_player(p, None, "rời trận")
        return p

    # ------------------------------------------------------------ map generation
    def generate_map(self):
        self.obs = []
        self.loot = []
        for kind, count in B.OBS_COUNTS.items():
            d = B.OBS_DEF[kind]
            ki = OBS_KINDS.index(kind)
            for _ in range(count):
                for _try in range(15):
                    x = random.uniform(110, B.BR_W - 110)
                    y = random.uniform(110, B.BR_H - 110)
                    if all(math.hypot(x - o["x"], y - o["y"]) > d["r"] + o["r"] + 28 for o in self.obs):
                        self.obs.append(dict(id=self.new_id(), k=kind, ki=ki, x=x, y=y, r=d["r"],
                                             hp=d["hp"], mhp=d["hp"], solid=d["solid"]))
                        break
        # scatter some loose floor loot
        for _ in range(60):
            k = random.choices(["pistol", "smg", "shotgun", "ammo", "bandage", "soda", "vest1"],
                               weights=[4, 3, 2, 6, 4, 3, 2])[0]
            self.spawn_loot(random.uniform(160, B.BR_W - 160), random.uniform(160, B.BR_H - 160), k)
        # pick final safe center
        self.nx = random.uniform(800, B.BR_W - 800)
        self.ny = random.uniform(800, B.BR_H - 800)
        self.nr = B.ZONE_PHASES[0][2]

    def spawn_loot(self, x, y, kind):
        self.loot.append(dict(id=self.new_id(), k=kind, ki=LOOT_KINDS.index(kind),
                              x=clamp(x, 40, B.BR_W - 40), y=clamp(y, 40, B.BR_H - 40)))

    def place_free(self):
        for _ in range(30):
            x = random.uniform(220, B.BR_W - 220)
            y = random.uniform(220, B.BR_H - 220)
            if all(not o["solid"] or math.hypot(x - o["x"], y - o["y"]) > o["r"] + B.PLAYER_R + 24 for o in self.obs):
                return x, y
        return B.BR_W / 2, B.BR_H / 2

    def start_match(self):
        self.reset_world()
        self.generate_map()
        # keep only humans currently in room, then add bots up to BR_TARGET
        humans = [self.players[pid] for pid in list(self.humans) if pid in self.players]
        self.players = {p.id: p for p in humans}
        names = list(B.BOT_NAMES)
        random.shuffle(names)
        need = max(0, B.BR_TARGET - len(self.players))
        for i in range(need):
            bid = self.bot_id
            self.bot_id -= 1
            b = BRPlayer(bid, f"bot_{i}", names[i % len(names)], random.choice(B.BOT_HAIRS), is_bot=True)
            self.players[bid] = b
        for p in self.players.values():
            p.x, p.y = self.place_free()
        self.total_players = len(self.players)
        self.phase = "playing"
        self.timer = 0.0
        self.elapsed = 0.0
        self.fx.append(dict(k="banner", text=f"🔫 SINH TỒN BẮT ĐẦU! {self.total_players} chiến binh!"))

    # ------------------------------------------------------------ main update
    def update(self, dt):
        """Returns list of newly eliminated/winner human settlements: [dict(...)], or None."""
        if self.phase in ("countdown", "playing", "results") and not self.humans:
            self.phase, self.timer = "idle", 0.0
            self.players.clear()
            self.reset_world()
            return None
        if self.phase == "countdown":
            self.timer -= dt
            if self.timer <= 0:
                self.start_match()
            return None
        if self.phase == "results":
            self.timer -= dt
            if self.timer <= 0:
                self.phase = "idle"
                self.players.clear()
                self.humans.clear()
                self.reset_world()
            return None
        if self.phase != "playing":
            return None

        self.elapsed += dt
        self.timer = self.elapsed
        self.update_zone(dt)
        # Air Drops!
        while self.airdrop_times and self.elapsed >= self.airdrop_times[0]:
            self.airdrop_times.pop(0)
            self.spawn_airdrop()
        for p in list(self.players.values()):
            if p.dead:
                continue
            if p.bot:
                self.update_bot(p, dt)
            self.update_player(p, dt)
        self.update_proj(dt)
        self.update_nades(dt)

        # check for newly dead humans to settle immediately, or last survivor win!
        settled = []
        alive = [p for p in self.players.values() if not p.dead]
        for p in self.players.values():
            if not p.bot and p.dead and not p.settled:
                p.settled = True
                settled.append(self.make_settlement(p))
        if len(alive) <= 1:
            if len(alive) == 1:
                w = alive[0]
                w.place = 1
                self.fx.append(dict(k="banner", text=f"🏆 {w.name} CHIẾN THẮNG SINH TỒN!"))
                if not w.bot and not w.settled:
                    w.settled = True
                    settled.append(self.make_settlement(w))
            self.phase = "results"
            self.timer = float(B.BR_RESULTS_TIME)
        elif not any(not p.dead for p in self.players.values() if not p.bot):
            # all humans are eliminated -> end match after short delay
            self.phase = "results"
            self.timer = 4.0
        return settled or None

    def make_settlement(self, p):
        pg, pt = B.BR_PLACE_REWARDS.get(p.place, (0, 0))
        kg = p.kills * B.KILL_GOLD
        return dict(id=p.id, key=p.key, name=p.name, place=p.place, total=self.total_players,
                    kills=p.kills, dmg=int(p.dmg), time=int(self.elapsed),
                    placeGold=pg, killGold=kg, gold=pg + kg, tickets=pt)

    # ------------------------------------------------------------ zone
    def update_zone(self, dt):
        if self.zphase >= len(B.ZONE_PHASES):
            pass
        else:
            wait_s, shrink_s, target_r, dps = B.ZONE_PHASES[self.zphase]
            self.zone_dps = dps
            self.zt -= dt
            if self.zstate == "wait" and self.zt <= 0:
                self.zstate = "shrink"
                self.zt = shrink_s
                self.z0 = (self.zx, self.zy, self.zr)
                self.fx.append(dict(k="banner", text=f"⚠ Vòng bo đợt {self.zphase + 1} đang thu hẹp!"))
            elif self.zstate == "shrink":
                f = clamp(1 - self.zt / max(0.1, shrink_s), 0, 1)
                self.zx = self.z0[0] + (self.nx - self.z0[0]) * f
                self.zy = self.z0[1] + (self.ny - self.z0[1]) * f
                self.zr = self.z0[2] + (self.nr - self.z0[2]) * f
                if self.zt <= 0:
                    self.zphase += 1
                    if self.zphase < len(B.ZONE_PHASES):
                        nw, _, nr, _ = B.ZONE_PHASES[self.zphase]
                        self.zstate, self.zt = "wait", nw
                        ang = random.uniform(0, TAU)
                        off = max(0, self.zr - nr) * random.uniform(0, 0.55)
                        self.nx = clamp(self.zx + math.cos(ang) * off, 200, B.BR_W - 200)
                        self.ny = clamp(self.zy + math.sin(ang) * off, 200, B.BR_H - 200)
                        self.nr = nr
        # damage outside safe zone
        self.zone_acc += dt
        if self.zone_acc >= 0.5:
            self.zone_acc -= 0.5
            for p in list(self.players.values()):
                if not p.dead and math.hypot(p.x - self.zx, p.y - self.zy) > self.zr:
                    self.hurt_player(p, self.zone_dps * 0.5, None, ignore_vest=True)

    # ------------------------------------------------------------ players & actions
    def update_player(self, p, dt):
        p.atk_cd = max(0.0, p.atk_cd - dt)
        p.hurt_t = max(0.0, p.hurt_t - dt)
        # boost regen
        if p.boost > 0:
            p.boost = max(0.0, p.boost - dt * 2.4)
            p.hp = min(p.mhp, p.hp + dt * (2.5 if p.boost > 50 else 1.4))
        # reload
        if p.reload_t > 0:
            p.reload_t -= dt
            if p.reload_t <= 0:
                w = p.wep
                wd = B.WEAPONS[w["k"]]
                need = wd["mag"] - w["mag"]
                take = min(need, p.ammo)
                w["mag"] += take
                p.ammo -= take
        # consumable channel
        if p.use_kind:
            p.use_t -= dt
            if p.use_t <= 0:
                k = p.use_kind
                p.use_kind = None
                if k == "bandage" and p.bandages > 0:
                    p.bandages -= 1
                    p.hp = min(p.mhp, p.hp + B.HEAL_BANDAGE["hp"])
                    self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=B.HEAL_BANDAGE["hp"]))
                elif k == "medkit" and p.medkits > 0:
                    p.medkits -= 1
                    p.hp = p.mhp
                    self.fx.append(dict(k="heal", x=int(p.x), y=int(p.y), v=B.HEAL_MEDKIT["hp"]))
                elif k == "soda" and p.sodas > 0:
                    p.sodas -= 1
                    p.boost = min(100.0, p.boost + B.SODA_BOOST["amt"])
                    self.fx.append(dict(k="boost", x=int(p.x), y=int(p.y)))
        # movement + obstacle collision
        nx, ny = norm(p.mx, p.my)
        sp = B.BASE_SPEED * p.spd_mult * (1.16 if p.boost > 50 else 1.08 if p.boost > 0 else 1.0)
        if p.use_kind:
            sp *= 0.45
        p.x = clamp(p.x + nx * sp * dt, B.PLAYER_R, B.BR_W - B.PLAYER_R)
        p.y = clamp(p.y + ny * sp * dt, B.PLAYER_R, B.BR_H - B.PLAYER_R)
        for o in self.obs:
            if not o["solid"]:
                continue
            dx, dy = p.x - o["x"], p.y - o["y"]
            d = math.hypot(dx, dy)
            rr = B.PLAYER_R + o["r"]
            if 0 < d < rr:
                p.x = o["x"] + dx / d * rr
                p.y = o["y"] + dy / d * rr
        # auto-pickup consumables, ammo, better vest, or gun into empty slot
        self.auto_pickup(p)
        if p.firing and p.atk_cd <= 0 and p.reload_t <= 0:
            self.fire(p)

    def auto_pickup(self, p):
        keep = []
        for lt in self.loot:
            if math.hypot(p.x - lt["x"], p.y - lt["y"]) < B.PLAYER_R + 18:
                if self.try_take(p, lt, auto=True):
                    continue
            keep.append(lt)
        self.loot = keep

    def try_take(self, p, lt, auto=False):
        k = lt["k"]
        if k == "ammo":
            p.ammo = min(180, p.ammo + 24)
            return True
        if k == "bandage":
            if p.bandages >= 10:
                return False
            p.bandages += 2
            return True
        if k == "medkit":
            if p.medkits >= 4:
                return False
            p.medkits += 1
            return True
        if k == "soda":
            if p.sodas >= 5:
                return False
            p.sodas += 1
            return True
        if k.startswith("vest"):
            lv = int(k[4])
            if lv > p.vest:
                p.vest = lv
                return True
            return False
        if k == "frag":
            if p.frags < 5:
                p.frags += 1
                return True
            return False
        if k.startswith("helm"):
            lv = int(k[-1])
            if lv > p.helm:
                p.helm = lv
                return True
            return False
        if k.startswith("scope"):
            sc = int(k[5:])
            if sc > p.scope:
                p.scope = sc
                return True
            return False
        if k in GUN_KEYS:
            # auto-pickup only into an empty (fist) slot, or if auto=False swap active slot
            wd = B.WEAPONS[k]
            for i in (0, 1):
                if p.slots[i]["k"] == "fist":
                    p.slots[i] = dict(k=k, mag=wd["mag"])
                    p.ammo = min(180, p.ammo + wd["mag"])
                    if p.wep["k"] == "fist":
                        p.slot = i
                    return True
            if not auto:
                old = p.slots[p.slot]["k"]
                p.slots[p.slot] = dict(k=k, mag=wd["mag"])
                p.ammo = min(180, p.ammo + wd["mag"])
                p.reload_t = 0.0
                if old != "fist":
                    self.spawn_loot(p.x + random.uniform(-14, 14), p.y + random.uniform(-14, 14), old)
                return True
        return False

    def manual_pickup(self, p):
        if p.dead:
            return
        best, bd = None, 54.0
        for lt in self.loot:
            if lt["k"] in GUN_KEYS:
                d = math.hypot(p.x - lt["x"], p.y - lt["y"])
                if d < bd:
                    bd, best = d, lt
        if best and self.try_take(p, best, auto=False):
            self.loot.remove(best)

    def start_reload(self, p):
        if p.dead or p.reload_t > 0 or p.ammo <= 0:
            return
        w, wd = p.wep, p.wdef
        if wd["melee"] or w["mag"] >= wd["mag"]:
            return
        p.use_kind = None
        p.reload_t = p.reload_T = wd["reload"]

    def start_use(self, p, kind):
        if p.dead or p.use_kind:
            return
        if kind == "heal":
            if p.hp >= p.mhp - 1:
                return
            if p.medkits > 0 and p.hp < 55:
                p.use_kind, p.use_t, p.use_T = "medkit", B.HEAL_MEDKIT["time"], B.HEAL_MEDKIT["time"]
            elif p.bandages > 0:
                p.use_kind, p.use_t, p.use_T = "bandage", B.HEAL_BANDAGE["time"], B.HEAL_BANDAGE["time"]
            elif p.medkits > 0:
                p.use_kind, p.use_t, p.use_T = "medkit", B.HEAL_MEDKIT["time"], B.HEAL_MEDKIT["time"]
        elif kind == "soda" and p.sodas > 0 and p.boost < 95:
            p.use_kind, p.use_t, p.use_T = "soda", B.SODA_BOOST["time"], B.SODA_BOOST["time"]

    def switch_slot(self, p, idx):
        if idx in (0, 1) and idx != p.slot:
            p.slot = idx
            p.reload_t = 0.0

    def throw_grenade(self, p):
        if p.dead or p.frags <= 0:
            return
        p.frags -= 1
        ca, sa = math.cos(p.a), math.sin(p.a)
        sp = B.GRENADE["speed"]
        self.nades.append(dict(id=self.new_id(), x=p.x + ca * 22, y=p.y + sa * 22,
                               vx=ca * sp, vy=sa * sp, t=B.GRENADE["fuse"], T=B.GRENADE["fuse"], owner=p))
        self.fx.append(dict(k="punch", id=p.id, a=round(p.a, 2)))

    def spawn_airdrop(self):
        ang = random.uniform(0, TAU)
        dist = random.uniform(0, max(120, self.zr * 0.55))
        ax = clamp(self.zx + math.cos(ang) * dist, 180, B.BR_W - 180)
        ay = clamp(self.zy + math.sin(ang) * dist, 180, B.BR_H - 180)
        od = B.OBS_DEF["airdrop"]
        self.obs.append(dict(id=self.new_id(), k="airdrop", ki=OBS_KINDS.index("airdrop"),
                             x=ax, y=ay, r=od["r"], hp=float(od["hp"]), mhp=float(od["hp"]), solid=True))
        self.fx.append(dict(k="banner", text="📦 HÒM THÍNH VỪA RƠI! Chứa M249, AWM-S, Giáp/Mũ Lv3 & Ống Ngắm 8x!"))
        self.fx.append(dict(k="boom", x=int(ax), y=int(ay), r=140))

    def explode(self, x, y, r, dmg, owner=None):
        self.fx.append(dict(k="boom", x=int(x), y=int(y), r=r))
        for q in list(self.players.values()):
            if not q.dead:
                d = math.hypot(q.x - x, q.y - y)
                if d < r + B.PLAYER_R:
                    falloff = max(0.35, 1 - d / (r + B.PLAYER_R))
                    self.hurt_player(q, dmg * falloff, owner)
        for o in list(self.obs):
            if o["hp"] > 0 and math.hypot(o["x"] - x, o["y"] - y) < r + o["r"]:
                self.hurt_obs(o, dmg * 1.2, owner)

    def update_nades(self, dt):
        keep = []
        for nd in self.nades:
            nd["t"] -= dt
            nd["x"] = clamp(nd["x"] + nd["vx"] * dt, 20, B.BR_W - 20)
            nd["y"] = clamp(nd["y"] + nd["vy"] * dt, 20, B.BR_H - 20)
            drag = math.exp(-dt * 3.2)
            nd["vx"] *= drag
            nd["vy"] *= drag
            if nd["t"] <= 0:
                self.explode(nd["x"], nd["y"], B.GRENADE["radius"], B.GRENADE["dmg"], nd["owner"])
            else:
                keep.append(nd)
        self.nades = keep

    def fire(self, p):
        w, wd = p.wep, p.wdef
        p.use_kind = None
        if wd["melee"]:
            p.atk_cd = wd["cd"]
            ca, sa = math.cos(p.a), math.sin(p.a)
            hx, hy = p.x + ca * 26, p.y + sa * 26
            self.fx.append(dict(k="punch", id=p.id, a=round(p.a, 2)))
            for o in list(self.obs):
                if o["hp"] > 0 and math.hypot(o["x"] - hx, o["y"] - hy) < o["r"] + 24:
                    self.hurt_obs(o, wd["dmg"])
            for q in list(self.players.values()):
                if q is not p and not q.dead and math.hypot(q.x - hx, q.y - hy) < B.PLAYER_R + 22:
                    self.hurt_player(q, wd["dmg"] * p.dmg_mult, p)
            return
        if w["mag"] <= 0:
            self.start_reload(p)
            return
        w["mag"] -= 1
        p.atk_cd = wd["cd"]
        self.fx.append(dict(k="shot", id=p.id, w=w["k"], a=round(p.a, 2)))
        for _ in range(wd["pellets"]):
            a = p.a + random.uniform(-wd["spread"], wd["spread"])
            ca, sa = math.cos(a), math.sin(a)
            self.proj.append(dict(id=self.new_id(), x=p.x + ca * 22, y=p.y + sa * 22,
                                  vx=ca * wd["speed"], vy=sa * wd["speed"], life=wd["life"],
                                  dmg=wd["dmg"] * p.dmg_mult, owner=p, col=wd["color"], a=a, sniper=1 if w["k"] == "sniper" else 0))
        if w["mag"] <= 0 and p.ammo > 0:
            self.start_reload(p)

    # ------------------------------------------------------------ damage & obstacles
    def hurt_obs(self, o, dmg, attacker=None):
        if o["hp"] <= 0:
            return
        o["hp"] -= dmg
        self.fx.append(dict(k="ohit", x=int(o["x"]), y=int(o["y"]), k2=o["ki"]))
        if o["hp"] <= 0:
            if o in self.obs:
                self.obs.remove(o)
            self.fx.append(dict(k="obreak", x=int(o["x"]), y=int(o["y"]), k2=o["ki"]))
            if o["k"] == "barrel":
                self.explode(o["x"], o["y"], B.BARREL_BOOM["radius"], B.BARREL_BOOM["dmg"], attacker)
            elif o["k"] == "crate":
                for _ in range(random.randint(1, 2)):
                    k = random.choices(
                        ["pistol", "smg", "vector", "shotgun", "spas", "ar", "ammo", "bandage", "soda", "frag",
                         "vest1", "vest2", "helm1", "helm2", "scope2", "scope4"],
                        weights=[3.5, 3, 2, 2.5, 1.5, 2, 5, 3.5, 2.5, 2.5, 2, 1, 2, 1, 2.8, 1.4]
                    )[0]
                    self.spawn_loot(o["x"] + random.uniform(-16, 16), o["y"] + random.uniform(-16, 16), k)
            elif o["k"] == "goldcrate":
                g = random.choices(["ar", "sniper", "m249", "spas", "vector"], weights=[3, 3, 2, 2.5, 2.5])[0]
                self.spawn_loot(o["x"] - 16, o["y"], g)
                self.spawn_loot(o["x"] + 16, o["y"], random.choice(["vest2", "vest3", "helm2", "helm3", "medkit"]))
                self.spawn_loot(o["x"], o["y"] + 16, random.choice(["scope4", "scope8", "frag", "ammo"]))
            elif o["k"] == "airdrop":
                self.spawn_loot(o["x"] - 20, o["y"], random.choice(["m249", "sniper"]))
                self.spawn_loot(o["x"] + 20, o["y"], random.choice(["vest3", "helm3"]))
                self.spawn_loot(o["x"], o["y"] - 20, "scope8")
                self.spawn_loot(o["x"], o["y"] + 20, "medkit")
                self.spawn_loot(o["x"] - 14, o["y"] + 14, "frag")

    def hurt_player(self, p, dmg, attacker, ignore_vest=False, sniper=0):
        if p.dead:
            return
        headshot = False
        if not ignore_vest:
            hs_chance = 0.30 if sniper else 0.14
            if attacker and random.random() < hs_chance:
                headshot = True
                dmg *= 1.5 * (1 - B.HELM_REDUCE[p.helm])
            else:
                dmg *= 1 - B.VEST_REDUCE[p.vest]
        p.hp -= dmg
        p.hurt_t = 0.2
        if attacker:
            attacker.dmg += dmg
        self.fx.append(dict(k="hit", x=int(p.x), y=int(p.y), v=int(dmg), hs=1 if headshot else 0))
        if p.hp <= 0:
            self.kill_player(p, attacker)

    def kill_player(self, p, attacker, reason=None):
        if p.dead:
            return
        alive_before = sum(1 for q in self.players.values() if not q.dead)
        p.dead = True
        p.hp = 0
        p.place = alive_before
        if attacker and attacker is not p:
            attacker.kills += 1
            attacker.lvl = 1 + attacker.kills
            attacker.dmg_mult = 1.0 + attacker.kills * B.BR_KILL_DMG
            attacker.spd_mult = 1.0 + attacker.kills * B.BR_KILL_SPD
            attacker.mhp = B.BASE_HP + attacker.kills * B.BR_KILL_HP
            attacker.hp = min(attacker.mhp, attacker.hp + B.BR_KILL_HEAL)
            self.fx.append(dict(k="lvl", id=attacker.id, x=int(attacker.x), y=int(attacker.y), lv=attacker.lvl))
        # drop loot!
        for sl in p.slots:
            if sl["k"] != "fist":
                self.spawn_loot(p.x + random.uniform(-22, 22), p.y + random.uniform(-22, 22), sl["k"])
        if p.vest > 0:
            self.spawn_loot(p.x + random.uniform(-20, 20), p.y + random.uniform(-20, 20), f"vest{p.vest}")
        if p.helm > 0:
            self.spawn_loot(p.x + random.uniform(-20, 20), p.y + random.uniform(-20, 20), f"helm{p.helm}")
        if p.scope > 1:
            self.spawn_loot(p.x + random.uniform(-18, 18), p.y + random.uniform(-18, 18), f"scope{p.scope}")
        if p.frags > 0:
            self.spawn_loot(p.x - 16, p.y + 14, "frag")
        self.spawn_loot(p.x, p.y, "ammo")
        if p.medkits > 0:
            self.spawn_loot(p.x + 12, p.y - 12, "medkit")
        elif p.bandages > 0:
            self.spawn_loot(p.x + 12, p.y - 12, "bandage")
        msg = f"{attacker.name} hạ {p.name} ({B.WEAPONS[attacker.wep['k']]['short']})" if attacker else f"{p.name} bị vòng bo hạ" if not reason else f"{p.name} {reason}"
        self.kills_feed.append(msg)
        del self.kills_feed[:-5]
        self.fx.append(dict(k="die", x=int(p.x), y=int(p.y), msg=msg))

    def update_proj(self, dt):
        keep = []
        for pr in self.proj:
            ox, oy = pr["x"], pr["y"]
            pr["x"] += pr["vx"] * dt
            pr["y"] += pr["vy"] * dt
            pr["life"] -= dt
            alive = pr["life"] > 0 and 0 < pr["x"] < B.BR_W and 0 < pr["y"] < B.BR_H
            if alive:
                for o in list(self.obs):
                    if o["solid"] and math.hypot(pr["x"] - o["x"], pr["y"] - o["y"]) < o["r"] + 3:
                        self.hurt_obs(o, pr["dmg"])
                        alive = False
                        break
            if alive:
                for p in list(self.players.values()):
                    if p.dead or p is pr["owner"]:
                        continue
                    if math.hypot(pr["x"] - p.x, pr["y"] - p.y) < B.PLAYER_R + 4:
                        self.hurt_player(p, pr["dmg"], pr["owner"])
                        alive = False
                        break
            if alive:
                keep.append(pr)
        self.proj = keep

    # ------------------------------------------------------------ bot AI
    def update_bot(self, p, dt):
        p.bt -= dt
        p.firing = False
        # heal when low & safe-ish
        if p.hp < 55 and not p.use_kind and (p.bandages > 0 or p.medkits > 0):
            self.start_use(p, "heal")
        elif p.boost < 30 and not p.use_kind and p.sodas > 0 and random.random() < 0.02:
            self.start_use(p, "soda")
        # switch to best gun if holding fist
        if p.wep["k"] == "fist" and p.slots[1 - p.slot]["k"] != "fist":
            self.switch_slot(p, 1 - p.slot)
        # outside safe zone -> run inside
        dz = math.hypot(p.x - self.zx, p.y - self.zy)
        if dz > self.zr * 0.85:
            p.mx, p.my = norm(self.zx - p.x, self.zy - p.y)
            p.a = math.atan2(p.my, p.mx)
            return
        # find nearest enemy
        enemy, ed = None, 540.0
        for q in self.players.values():
            if q is p or q.dead:
                continue
            d = math.hypot(q.x - p.x, q.y - p.y)
            if d < ed:
                ed, enemy = d, q
        if enemy and (p.wep["k"] != "fist" or ed < 160):
            p.a = math.atan2(enemy.y - p.y, enemy.x - p.x) + random.uniform(-0.08, 0.08)
            want = 50 if p.wep["k"] == "fist" else (180 if p.wep["k"] == "shotgun" else 310)
            ca, sa = math.cos(p.a), math.sin(p.a)
            if p.bt <= 0:
                p.bt = random.uniform(0.6, 1.4)
                p.bstraf = -p.bstraf
            fwd = 0.7 if ed > want + 40 else (-0.7 if ed < want - 40 else 0)
            p.mx = ca * fwd - sa * 0.65 * p.bstraf
            p.my = sa * fwd + ca * 0.65 * p.bstraf
            if ed < p.wdef["range"] * 0.95:
                p.firing = True
            return
        # otherwise seek gun / crate
        if p.wep["k"] == "fist" or p.ammo < 10:
            loot_tgt = min((l for l in self.loot if l["k"] in GUN_KEYS or l["k"] == "ammo"),
                           key=lambda l: (l["x"] - p.x) ** 2 + (l["y"] - p.y) ** 2, default=None)
            if loot_tgt and math.hypot(loot_tgt["x"] - p.x, loot_tgt["y"] - p.y) < 420:
                p.mx, p.my = norm(loot_tgt["x"] - p.x, loot_tgt["y"] - p.y)
                p.a = math.atan2(p.my, p.mx)
                return
            cr = min((o for o in self.obs if o["k"] in ("crate", "goldcrate")),
                     key=lambda o: (o["x"] - p.x) ** 2 + (o["y"] - p.y) ** 2, default=None)
            if cr and math.hypot(cr["x"] - p.x, cr["y"] - p.y) < 480:
                d = math.hypot(cr["x"] - p.x, cr["y"] - p.y)
                p.a = math.atan2(cr["y"] - p.y, cr["x"] - p.x)
                if d > cr["r"] + 28:
                    p.mx, p.my = norm(cr["x"] - p.x, cr["y"] - p.y)
                else:
                    p.mx = p.my = 0
                    p.firing = True
                return
        # wander toward next safe center
        if p.bt <= 0:
            p.bt = random.uniform(1.2, 2.8)
            ang = math.atan2(self.ny - p.y, self.nx - p.x) + random.uniform(-1.1, 1.1)
            p.bdir = (math.cos(ang), math.sin(ang))
        p.mx, p.my = p.bdir
        p.a = math.atan2(p.my, p.mx)

    # ------------------------------------------------------------ snapshot
    def snapshot(self):
        alive = sum(1 for p in self.players.values() if not p.dead)
        pls = []
        for p in self.players.values():
            if p.dead:
                continue
            pls.append(dict(
                i=p.id, n=p.name, h=p.hair, x=int(p.x), y=int(p.y), a=round(p.a, 2),
                hp=int(math.ceil(p.hp)), mhp=int(p.mhp), lv=p.lvl, bo=int(p.boost), v=p.vest, hl=p.helm, sc=p.scope, fg=p.frags, k=p.kills,
                s=p.slot, s0=p.slots[0]["k"], m0=p.slots[0]["mag"], s1=p.slots[1]["k"], m1=p.slots[1]["mag"],
                am=p.ammo, ba=p.bandages, me=p.medkits, so=p.sodas,
                rl=round(p.reload_t / p.reload_T, 2) if p.reload_t > 0 and p.reload_T else 0,
                uk=p.use_kind or "", uf=round(1 - p.use_t / p.use_T, 2) if p.use_kind and p.use_T else 0,
                ht=1 if p.hurt_t > 0 else 0,
            ))
        snap = dict(
            t="brs", ph=self.phase, tm=round(self.timer, 1), al=alive, tot=self.total_players,
            z=[int(self.zx), int(self.zy), int(self.zr), int(self.nx), int(self.ny), int(self.nr),
               1 if self.zstate == "shrink" else 0, int(max(0, self.zt))],
            p=pls,
            o=[[o["id"], o["ki"], int(o["x"]), int(o["y"]), o["r"], int(100 * o["hp"] / o["mhp"]) if o["mhp"] else 100]
               for o in self.obs],
            l=[[l["id"], l["ki"], int(l["x"]), int(l["y"])] for l in self.loot],
            pr=[[pr["id"], int(pr["x"]), int(pr["y"]), round(pr["a"], 2), pr["col"], pr["sniper"]] for pr in self.proj],
            nd=[[nd["id"], int(nd["x"]), int(nd["y"]), round(nd["t"], 2)] for nd in self.nades],
            kf=self.kills_feed[-4:],
            fx=self.fx,
        )
        self.fx = []
        return snap
