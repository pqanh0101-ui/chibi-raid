"""Persistent accounts, gacha and leaderboard, stored as JSON in ../data/ (+ optional GitHub Gist cloud sync & HMAC signed auto-restore)."""
import base64
import hashlib
import hmac
import json
import os
import random
import secrets
import threading
import time
import urllib.request

import config as C
import heroes as H

DATA_DIR = os.environ.get("DATA_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
ACC_FILE = os.path.join(DATA_DIR, "accounts.json")
LB_FILE = os.path.join(DATA_DIR, "leaderboard.json")
BACKUP_SECRET = os.environ.get("STORE_SECRET", "chibi-raid-persist-v1-2026-pqanh").encode("utf-8")
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
GIST_TOKEN = os.environ.get("GIST_TOKEN", "").strip()
GIST_ID = os.environ.get("GIST_ID", "").strip()
_DB_LOCK = threading.Lock()


def _pg_connect():
    if not DATABASE_URL:
        return None
    try:
        import psycopg2
        conn = psycopg2.connect(DATABASE_URL, connect_timeout=6)
        conn.autocommit = True
        return conn
    except Exception:
        return None


def _pg_load():
    conn = _pg_connect()
    if not conn:
        return None, None
    try:
        with conn.cursor() as cur:
            cur.execute("CREATE TABLE IF NOT EXISTS kv_store (k TEXT PRIMARY KEY, v TEXT NOT NULL)")
            cur.execute("SELECT k, v FROM kv_store WHERE k IN ('accounts', 'leaderboard')")
            rows = dict(cur.fetchall())
        conn.close()
        accs = json.loads(rows["accounts"]) if "accounts" in rows else None
        lb = json.loads(rows["leaderboard"]) if "leaderboard" in rows else None
        return accs, lb
    except Exception:
        try:
            conn.close()
        except Exception:
            pass
        return None, None


def _pg_save(accounts, lb):
    if not DATABASE_URL:
        return
    with _DB_LOCK:
        conn = _pg_connect()
        if not conn:
            return
        try:
            acc_s = json.dumps(accounts, ensure_ascii=False)
            lb_s = json.dumps(lb, ensure_ascii=False)
            with conn.cursor() as cur:
                cur.execute("CREATE TABLE IF NOT EXISTS kv_store (k TEXT PRIMARY KEY, v TEXT NOT NULL)")
                cur.execute("INSERT INTO kv_store (k, v) VALUES ('accounts', %s) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v", (acc_s,))
                cur.execute("INSERT INTO kv_store (k, v) VALUES ('leaderboard', %s) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v", (lb_s,))
            conn.close()
        except Exception:
            try:
                conn.close()
            except Exception:
                pass


def _gist_load():
    if not (GIST_TOKEN and GIST_ID):
        return None, None
    try:
        req = urllib.request.Request(
            f"https://api.github.com/gists/{GIST_ID}",
            headers={"Authorization": f"token {GIST_TOKEN}", "Accept": "application/vnd.github+json", "User-Agent": "chibi-raid"},
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        files = data.get("files") or {}
        accs = json.loads(files["accounts.json"]["content"]) if "accounts.json" in files else None
        lb = json.loads(files["leaderboard.json"]["content"]) if "leaderboard.json" in files else None
        return accs, lb
    except Exception:
        return None, None


def _gist_save(accounts, lb):
    if not (GIST_TOKEN and GIST_ID):
        return
    try:
        payload = json.dumps({
            "files": {
                "accounts.json": {"content": json.dumps(accounts, ensure_ascii=False)},
                "leaderboard.json": {"content": json.dumps(lb, ensure_ascii=False)},
            }
        }).encode("utf-8")
        req = urllib.request.Request(
            f"https://api.github.com/gists/{GIST_ID}",
            data=payload,
            method="PATCH",
            headers={
                "Authorization": f"token {GIST_TOKEN}",
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json",
                "User-Agent": "chibi-raid",
            },
        )
        with urllib.request.urlopen(req, timeout=10):
            pass
    except Exception:
        pass


def _load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _save(path, data):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    os.replace(tmp, path)


GIFTS = [("gift_all_500k_v1", 500000)]


class Store:
    def __init__(self):
        pg_acc, pg_lb = _pg_load()
        cloud_acc, cloud_lb = (pg_acc, pg_lb) if pg_acc is not None else _gist_load()
        local_acc = _load(ACC_FILE, {})
        local_lb = _load(LB_FILE, {"allTime": [], "lastMatch": []})
        if isinstance(pg_acc, dict):
            self.accounts = pg_acc
        else:
            self.accounts = cloud_acc if isinstance(cloud_acc, dict) and len(cloud_acc) >= len(local_acc) else local_acc
        self.lb = cloud_lb if isinstance(cloud_lb, dict) and cloud_lb.get("allTime") else local_lb
        self.dirty = False
        self._last_cloud_sync = 0.0
        for acc in self.accounts.values():
            if self._apply_gifts(acc):
                self.dirty = True
        self.flush()

    @staticmethod
    def sign_backup(acc):
        """Create a tamper-proof HMAC-signed backup string for auto-restoring after Render restarts."""
        raw = json.dumps(acc, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        sig = hmac.new(BACKUP_SECRET, raw, hashlib.sha256).hexdigest()[:24]
        return sig + "." + base64.b64encode(raw).decode("ascii")

    def restore_backup(self, blob):
        if not isinstance(blob, str) or "." not in blob:
            return None
        try:
            sig, b64 = blob.split(".", 1)
            raw = base64.b64decode(b64.encode("ascii"))
            expect = hmac.new(BACKUP_SECRET, raw, hashlib.sha256).hexdigest()[:24]
            if not hmac.compare_digest(sig, expect):
                return None
            acc = json.loads(raw.decode("utf-8"))
            if not isinstance(acc, dict) or not acc.get("name"):
                return None
            key = (acc.get("user") or acc["name"]).strip().lower()
            if key not in self.accounts:
                self._apply_gifts(acc)
                self.accounts[key] = acc
                self.mark()
                return acc
            return self.accounts[key]
        except Exception:
            return None

    @staticmethod
    def _apply_gifts(acc):
        got = acc.setdefault("gifts", [])
        changed = False
        for gid, gold in GIFTS:
            if gid not in got:
                acc["gold"] = acc.get("gold", 0) + gold
                got.append(gid)
                changed = True
        is_anh = acc.get("user", acc.get("name", "")).strip().lower() == "ánh" or acc.get("name", "").strip().lower() == "ánh"
        ur_ids = set(H.HERO_IDS_BY_RANK[8])
        if is_anh:
            if "gift_ur_v1" not in got:
                heroes = acc.setdefault("heroes", {})
                unowned = [hid for hid in H.HERO_IDS_BY_RANK[8] if hid not in heroes]
                pick = random.choice(unowned or H.HERO_IDS_BY_RANK[8])
                cur = heroes.get(pick, 0)
                if cur == 0:
                    heroes[pick] = 1
                elif cur < 5:
                    heroes[pick] = cur + 1
                else:
                    acc["gold"] = acc.get("gold", 0) + H.HERO_RANKS[8]["dup_gold"]
                got.append("gift_ur_v1")
                changed = True
        else:
            if "revoke_ur_v1" not in got:
                heroes = acc.setdefault("heroes", {})
                for hid in list(heroes.keys()):
                    if hid in ur_ids:
                        del heroes[hid]
                        changed = True
                if acc.get("hero") in ur_ids:
                    acc["hero"] = None
                    changed = True
                got.append("revoke_ur_v1")
                changed = True
        if acc.get("unlock", 1) < 10:
            acc["unlock"] = 10
            changed = True
        u_low = acc.get("user", acc.get("name", "")).strip().lower()
        n_low = acc.get("name", "").strip().lower()
        if ("anh26464864" in (u_low, n_low)) and "gift_anh26464864_5m" not in got:
            acc["gold"] = acc.get("gold", 0) + 5000000
            got.append("gift_anh26464864_5m")
            changed = True
        if ("vipboy852" in (u_low, n_low)) and "gift_vipboy852_200k" not in got:
            acc["gold"] = acc.get("gold", 0) + 200000
            got.append("gift_vipboy852_200k")
            changed = True
        if "gift_starter_6_blanks" not in got:
            inv = acc.setdefault("inv", [])
            nuid = acc.get("nextUid", 1)
            for slot, sdef in C.GEAR_SLOTS.items():
                if len(inv) >= C.MAX_INVENTORY:
                    break
                base_main = max(3, round(random.randint(5, 7) * sdef["scale"]))
                base_name = C.ITEM_NAMES[slot][0][0]
                inv.append(dict(uid=nuid, slot=slot, r=0, lv=0, baseMain=base_main, baseName=base_name,
                                name=f"Phôi {sdef['name']} +0", main=base_main, subs={}))
                nuid += 1
            acc["nextUid"] = nuid
            got.append("gift_starter_6_blanks")
            changed = True
        return changed

    # ---------- persistence ----------
    def mark(self):
        self.dirty = True

    def flush(self):
        if self.dirty:
            _save(ACC_FILE, self.accounts)
            _save(LB_FILE, self.lb)
            self.dirty = False
            if DATABASE_URL:
                snap_acc = json.loads(json.dumps(self.accounts, ensure_ascii=False))
                snap_lb = json.loads(json.dumps(self.lb, ensure_ascii=False))
                threading.Thread(target=_pg_save, args=(snap_acc, snap_lb), daemon=True).start()
            elif GIST_TOKEN and GIST_ID and time.time() - self._last_cloud_sync >= 10:
                self._last_cloud_sync = time.time()
                snap_acc = json.loads(json.dumps(self.accounts, ensure_ascii=False))
                snap_lb = json.loads(json.dumps(self.lb, ensure_ascii=False))
                threading.Thread(target=_gist_save, args=(snap_acc, snap_lb), daemon=True).start()

    # ---------- accounts ----------
    @staticmethod
    def _hash_pw(password, salt):
        return hashlib.pbkdf2_hmac("sha256", str(password).encode("utf-8"), salt.encode("utf-8"), 100000).hex()

    def login(self, name, token=None, password=None, action="auto", backup=None):
        """Returns (account, token) or (None, error message).
        action: 'register' | 'login' | 'auto' (session token reconnect)."""
        name = " ".join(str(name or "").split())[:16]
        if len(name) < 2:
            return None, "Tên tài khoản phải có ít nhất 2 ký tự."
        key = name.lower()
        if key not in self.accounts and backup:
            # Auto-restore verified account backup if Render container restarted!
            self.restore_backup(backup)
        acc = self.accounts.get(key)
        pw = str(password or "")

        if action == "register":
            if len(pw) < 4:
                return None, "Mật khẩu phải có ít nhất 4 ký tự."
            if acc is not None:
                return None, "Tên tài khoản đã tồn tại! Hãy chuyển sang tab Đăng Nhập."
            salt = secrets.token_hex(8)
            acc = dict(user=name, name=name, nickSet=False, token=secrets.token_hex(12), pwSalt=salt, pwHash=self._hash_pw(pw, salt),
                       gold=C.START_GOLD, tickets=C.START_TICKETS,
                       inv=[], eq={k: None for k in C.GEAR_SLOTS}, pity=0, heroPity=0, heroes={},
                       best=0, matches=0, nextUid=1, unlock=10)
            self._apply_gifts(acc)
            self.accounts[key] = acc
            self.mark()
            self.flush()
            return acc, acc["token"]

        if action == "login":
            if len(pw) < 4:
                return None, "Vui lòng nhập mật khẩu (tối thiểu 4 ký tự)."
            if acc is None:
                return None, "Tài khoản không tồn tại! Hãy chuyển sang tab Đăng Ký để tạo mới."
            if not acc.get("pwHash"):
                # Legacy account (created before password system): claim & set password seamlessly!
                salt = secrets.token_hex(8)
                acc["pwSalt"] = salt
                acc["pwHash"] = self._hash_pw(pw, salt)
                self._apply_gifts(acc)
                self.mark()
                return acc, acc["token"]
            expect = self._hash_pw(pw, acc.get("pwSalt", ""))
            if not hmac.compare_digest(expect, acc["pwHash"]):
                return None, "Sai mật khẩu! Vui lòng kiểm tra lại."
            if self._apply_gifts(acc):
                self.mark()
            return acc, acc["token"]

        # action == "auto" (saved session token reconnect or bot)
        if acc is None:
            return None, ""
        if acc["token"] != token:
            return None, ""
        if self._apply_gifts(acc):
            self.mark()
        return acc, acc["token"]

    def set_nick(self, acc, nick):
        nick = " ".join(str(nick or "").split())[:16]
        if len(nick) < 2:
            return None, "Tên người chơi phải có ít nhất 2 ký tự."
        acc["name"] = nick
        acc["nickSet"] = True
        self._apply_gifts(acc)
        self.mark()
        self.flush()
        return f"✨ Đã đặt tên người chơi: {nick}!", None

    @staticmethod
    def calc_power(acc):
        """Calculate total Combat Power (Lực Chiến) from Heroes, Gear, Equipped Pet, and Talents."""
        # 1. Heroes: count + rank strength (E..UUUR) + star/level + strongest hero bonus
        RANK_PWR = [120, 220, 380, 650, 1100, 2000, 3600, 6500, 14000, 28000, 55000]
        heroes = acc.get("heroes") or {}
        hero_pwr = 0
        best_hero_p = 0
        top_hero_name = "Kiếm Sĩ"
        top_hero_rank = ""
        for hid, stars in heroes.items():
            hd = H.GACHA_HEROES.get(hid)
            if not hd:
                continue
            ri = hd.get("rankIdx", 0)
            st = max(1, int(stars or 1))
            p = int(RANK_PWR[min(ri, len(RANK_PWR) - 1)] * (1.0 + (st - 1) * 0.35)) + 150
            hero_pwr += p
            if p > best_hero_p:
                best_hero_p = p
                top_hero_name = hd["name"]
                top_hero_rank = H.HERO_RANKS[min(ri, len(H.HERO_RANKS) - 1)]["rank"]
        hero_pwr += int(best_hero_p * 0.25)

        # 2. Gear: total item count in bag + strong equipped gear bonus
        inv = acc.get("inv") or []
        eq_uids = set(uid for uid in (acc.get("eq") or {}).values() if uid)
        gear_pwr = len(inv) * 80
        eq_count = 0
        eq_max_lv = 0
        for it in inv:
            lv = int(it.get("lv", 0) or 0)
            r = int(it.get("r", 0) or 0)
            main_v = float(it.get("main", 0) or 0)
            subs_n = len(it.get("subs") or {})
            if it.get("uid") in eq_uids:
                eq_count += 1
                if lv > eq_max_lv:
                    eq_max_lv = lv
                gear_pwr += int(main_v * 28 + (lv * lv) * 35 + (r + 1) * 450 + subs_n * 220)
            else:
                gear_pwr += lv * 25 + r * 60

        # 3. Pet: equipped pet (base atk + star tier + enhancement level) + owned pets collection
        pets = acc.get("pets") or []
        pstars = acc.get("petStars") or {}
        penh = acc.get("petEnh") or {}
        pet_pwr = len(pets) * 200
        eq_pet = acc.get("pet")
        pet_label = ""
        if eq_pet and eq_pet in C.PETS:
            pd = C.PETS[eq_pet]
            ps = max(1, int(pstars.get(eq_pet, 1) or 1))
            pe = max(0, int(penh.get(eq_pet, 0) or 0))
            pet_pwr += int(pd["atk"] * 900 * (1.0 + (ps - 1) * 0.45) * (1.0 + pe * 0.15))
            pet_label = f"{pd['icon']} {pd['name']} {ps}★" + (f" +{pe}" if pe > 0 else "")

        # 4. Talents bonus
        tal_pwr = sum(int(v or 0) for v in (acc.get("talents") or {}).values()) * 120

        total = hero_pwr + gear_pwr + pet_pwr + tal_pwr
        return dict(
            total=total,
            heroes=hero_pwr,
            gear=gear_pwr,
            pet=pet_pwr,
            talent=tal_pwr,
            heroCount=len(heroes),
            topHero=f"[{top_hero_rank}] {top_hero_name}" if top_hero_rank else top_hero_name,
            eqCount=eq_count,
            eqMaxLv=eq_max_lv,
            invCount=len(inv),
            petLabel=pet_label,
        )

    def power_leaderboard(self, limit=25):
        rows = []
        for acc in self.accounts.values():
            name = acc.get("name") or acc.get("user")
            if not name:
                continue
            pw = self.calc_power(acc)
            rows.append(dict(
                name=name,
                power=pw["total"],
                heroCount=pw["heroCount"],
                topHero=pw["topHero"],
                eqCount=pw["eqCount"],
                eqMaxLv=pw["eqMaxLv"],
                invCount=pw["invCount"],
                petLabel=pw["petLabel"],
            ))
        rows.sort(key=lambda r: (-r["power"], r["name"].lower()))
        return rows[:limit]

    @staticmethod
    def profile(acc):
        acc.setdefault("user", acc.get("name", ""))
        acc.setdefault("nickSet", True)
        acc.setdefault("unlock", 10)
        acc.setdefault("heroes", {})
        acc.setdefault("heroPity", 0)
        acc.setdefault("pets", [])
        acc.setdefault("petStars", {pid: 1 for pid in acc.get("pets", [])})
        acc.setdefault("petEnh", {})
        acc.setdefault("petCrystal", 0)
        acc.setdefault("pet", None)
        acc.setdefault("talents", {})
        acc.setdefault("qstats", {"kills": 0, "bosses": 0, "pulls": 0, "bestLvl": 1})
        acc.setdefault("qclaimed", [])
        acc.setdefault("codes", [])
        acc.setdefault("forgeHits", 0)
        pw = Store.calc_power(acc)
        acc["power"] = pw["total"]
        acc["powerDetail"] = pw
        acc.setdefault("frenzyLeft", 0)
        for sl in C.GEAR_SLOTS:
            acc["eq"].setdefault(sl, None)
        return {k: acc[k] for k in ("user", "name", "nickSet", "gold", "tickets", "inv", "eq", "pity", "heroPity", "heroes",
                                    "pets", "petStars", "petEnh", "petCrystal", "pet", "talents", "qstats", "qclaimed", "best", "matches", "unlock",
                                    "forgeHits", "frenzyLeft")}

    @staticmethod
    def gear_stats(acc):
        s = dict(atk=0.0, hp=0.0, crit=0.0, spd=0.0, cdr=0.0, gold=0.0, xp=0.0)
        inv = {it["uid"]: it for it in acc["inv"]}
        for slot, sdef in C.GEAR_SLOTS.items():
            it = inv.get(acc["eq"].get(slot))
            if not it:
                continue
            s[sdef["stat"]] += it["main"]
            for k, v in it["subs"].items():
                s[k] += v
        # Permanent Talents
        tl = acc.get("talents") or {}
        for k, td in C.TALENTS.items():
            s[k] = s.get(k, 0.0) + tl.get(k, 0) * td["val"]
        # Pet passive bonuses (scaled by Pet Stars 1★..5★ AND Enhancement +0..+20!)
        pet = C.PETS.get(acc.get("pet"))
        if pet:
            pid = acc.get("pet")
            stars = (acc.get("petStars") or {}).get(pid, 1)
            enh = (acc.get("petEnh") or {}).get(pid, 0)
            sm = [1.0, 1.35, 1.75, 2.25, 3.0][max(0, min(4, stars - 1))] * (1 + 0.12 * enh)
            if pet["kind"] == "gold":
                s["gold"] += round(25 * sm)
            elif pet["kind"] == "homing":
                s["crit"] += round(12 * sm)
            elif pet["kind"] == "jackpot":
                s["atk"] += round(25 * sm)
                s["hp"] += round(20 * sm)
                s["gold"] += round(35 * sm)
            elif pet["kind"] == "laser":
                s["atk"] += round(15 * sm)
                s["hp"] += round(15 * sm)
            else:
                s["atk"] += round(6 * sm)
                s["hp"] += round(6 * sm)
        return s

    # ---------- ForgeTax blacksmith system (10k blanks, dynamic level odds, 10 hits -> 7 rainbow safe auto-strikes!) ----------
    @staticmethod
    def forge_odds(lv):
        """Return (great, success, keep, damage, shatter) percentages summing to 100.
        Shatter rate: min 0% (+0..+4) -> max 30% (+29), non-linear curve."""
        lv = max(0, min(29, int(lv)))
        if lv <= 4:
            shatter = 0
        else:
            u = (lv - 4) / 25.0
            shatter = min(30, max(1, round(30 * (u ** 1.35))))
        t = lv / 29.0
        great = max(5, round(20 - 15 * t))
        damage = min(26, round(5 + 21 * (t ** 1.1)))
        keep = max(8, round(15 - 5 * t))
        success = max(14, 100 - (great + keep + damage + shatter))
        diff = 100 - (great + success + keep + damage + shatter)
        keep += diff
        return dict(great=great, success=success, keep=keep, damage=damage, shatter=shatter)

    def buy_blank(self, acc, slot):
        if slot not in C.GEAR_SLOTS:
            return None, "Loại phôi không hợp lệ."
        if len(acc["inv"]) >= C.MAX_INVENTORY:
            return None, "Kho đồ đầy, hãy bán bớt đồ cũ."
        cost = 10000
        if acc["gold"] < cost:
            return None, f"Cần {cost:,} vàng để mua 1 phôi trang bị."
        acc["gold"] -= cost
        sdef = C.GEAR_SLOTS[slot]
        base_main = max(3, round(random.randint(5, 7) * sdef["scale"]))
        base_name = C.ITEM_NAMES[slot][0][0]
        item = dict(uid=acc["nextUid"], slot=slot, r=0, lv=0, baseMain=base_main, baseName=base_name,
                    name=f"Phôi {sdef['name']} +0", main=base_main, subs={})
        acc["nextUid"] += 1
        acc["inv"].append(item)
        self.mark()
        return item, None

    def forge_strike(self, acc, uid):
        it = next((i for i in acc["inv"] if i["uid"] == uid), None)
        if not it:
            return None, "Không tìm thấy trang bị."
        lv = it.get("lv", 0)
        if lv >= 30:
            it["frenzyLeft"] = 0
            self.mark()
            return None, "Trang bị đã đạt cấp tối đa +30 Thần Khí Tối Thượng!"

        in_frenzy = it.get("frenzyLeft", 0) > 0
        tax = 0 if in_frenzy else 1000
        if acc["gold"] < tax:
            return None, f"Không đủ vàng đóng Thuế Rèn ({tax:,} vàng)!"
        acc["gold"] -= tax

        odds = self.forge_odds(lv)
        roll = random.uniform(0, 100)
        if roll < odds["great"]:
            outcome = "great"
        elif roll < odds["great"] + odds["success"]:
            outcome = "success"
        elif roll < odds["great"] + odds["success"] + odds["keep"]:
            outcome = "keep"
        elif roll < odds["great"] + odds["success"] + odds["keep"] + odds["damage"]:
            outcome = "damage"
        else:
            outcome = "shatter"

        ward_used = False
        shattered = False
        delta = 0
        frenzy_triggered = False

        if in_frenzy:
            it["frenzyLeft"] = max(0, it.get("frenzyLeft", 0) - 1)
        else:
            it["forgeHits"] = it.get("forgeHits", 0) + 1
            if it["forgeHits"] >= 10:
                it["forgeHits"] = 0
                it["frenzyLeft"] = 7
                frenzy_triggered = True

        if outcome == "great":
            delta = random.choice([2, 3])
        elif outcome == "success":
            delta = 1
        elif outcome == "keep":
            delta = 0
        elif outcome == "damage":
            delta = -1
        elif outcome == "shatter":
            if in_frenzy:
                # Protected by 7-hit Rainbow Ward -> never shatters!
                ward_used = True
                delta = 0
            else:
                shattered = True

        if shattered:
            acc["inv"].remove(it)
            if acc["eq"].get(it["slot"]) == uid:
                acc["eq"][it["slot"]] = None
            self.mark()
            return dict(outcome=outcome, shattered=True, wardUsed=False, inFrenzy=in_frenzy,
                        frenzyTriggered=False, frenzyLeft=0,
                        forgeHits=0, oldLv=lv, newLv=0, tax=tax, name=it["name"]), None

        new_lv = max(0, min(30, lv + delta))
        if new_lv >= 30:
            it["frenzyLeft"] = 0
        it["lv"] = new_lv
        new_r = min(4, new_lv // 5)
        it["r"] = max(it.get("r", 0), new_r) if delta < 0 else new_r
        sdef = C.GEAR_SLOTS[it["slot"]]
        base_main = it.setdefault("baseMain", max(3, round(it["main"] / max(1.0, 1 + lv * 0.3))))
        # Strong exponential scaling so high-level gear is dramatically stronger!
        it["main"] = max(1, round(base_main * (1 + new_lv * 0.35 + new_lv * new_lv * 0.045)))
        need_subs = C.RARITIES[it["r"]]["subs"]
        subs = it.setdefault("subs", {})
        while len(subs) < need_subs:
            avail = [k for k in C.SUBSTATS if k not in subs]
            if not avail:
                break
            k = random.choice(avail)
            lo, hi = C.SUBSTATS[k]["range"]
            subs[k] = random.randint(lo, hi)
        if delta > 0 and subs:
            sk = random.choice(list(subs.keys()))
            subs[sk] = min(45, subs[sk] + delta)
        tier_name = C.ITEM_NAMES[it["slot"]][it["r"]][0]
        it["name"] = f"{tier_name} +{new_lv}" if new_lv > 0 else f"Phôi {sdef['name']} +0"
        self.mark()
        return dict(outcome=outcome, shattered=False, wardUsed=ward_used, inFrenzy=in_frenzy,
                    frenzyTriggered=frenzy_triggered, frenzyLeft=it.get("frenzyLeft", 0),
                    forgeHits=it.get("forgeHits", 0), oldLv=lv, newLv=new_lv, tax=tax, item=it), None

    # ---------- pets (dungeon boss drops 1★..5★ only, no gold purchase!), talents, quests, giftcodes ----------
    def buy_or_equip_pet(self, acc, pid):
        if pid is None:
            acc["pet"] = None
            self.mark()
            return "Đã cất thú cưng.", None
        pd = C.PETS.get(pid)
        if not pd:
            return None, "Thú cưng không tồn tại."
        pets = acc.setdefault("pets", [])
        if pid in pets:
            acc["pet"] = None if acc.get("pet") == pid else pid
            self.mark()
            return f"Đã {'trang bị' if acc['pet'] == pid else 'cất'} {pd['name']}!", None
        return None, "🐾 Pet không bán bằng vàng — hãy đánh Phó Bản (Ải Boss) để săn rơi Pet 1★ → 5★!"

    def enhance_pet(self, acc, pid):
        pd = C.PETS.get(pid)
        if not pd or pid not in (acc.get("pets") or []):
            return None, "Bạn chưa sở hữu thú cưng này!"
        pe = acc.setdefault("petEnh", {})
        cur = pe.get(pid, 0)
        if cur >= 20:
            return None, f"{pd['name']} đã đạt cường hóa tối đa +20!"
        cost = 3 + cur * 2
        if acc.get("petCrystal", 0) < cost:
            return None, f"Cần {cost} 💎 Tinh Thể Cường Hóa (đánh ải Boss hoặc mua tại 🏪 Cửa Hàng)!"
        acc["petCrystal"] -= cost
        pe[pid] = cur + 1
        self.mark()
        return f"✨ Cường hóa thành công {pd['name']} lên +{cur + 1} (+{(cur + 1) * 12}% sức mạnh Pet)!", None

    def shop_buy(self, acc, item_id):
        if item_id == "pet_egg":
            cost = 100000
            if acc["gold"] < cost:
                return None, f"Cần {cost:,} vàng để mua 🥚 Trứng Pet Bí Ẩn!"
            acc["gold"] -= cost
            stars = random.choices([1, 2, 3, 4, 5], weights=[34, 30, 20, 11, 5])[0]
            pid = random.choice([k for k, v in C.PETS.items() if not v.get("exclusive")])
            pd = C.PETS[pid]
            pets = acc.setdefault("pets", [])
            pstars = acc.setdefault("petStars", {k: 1 for k in pets})
            cur = pstars.get(pid, 0)
            star_txt = "★" * stars
            if pid not in pets:
                pets.append(pid)
                pstars[pid] = stars
                if not acc.get("pet"):
                    acc["pet"] = pid
                self.mark()
                return f"🥚 Nở trứng thành công! Nhận Pet MỚI: {pd['icon']} {pd['name']} ({star_txt})!", None
            elif stars > cur:
                pstars[pid] = stars
                self.mark()
                return f"🥚 Trứng nở {pd['icon']} {pd['name']} ({star_txt}) — Đột phá sao từ {cur}★ → {stars}★!", None
            else:
                crys = stars * 3
                acc["petCrystal"] = acc.get("petCrystal", 0) + crys
                self.mark()
                return f"🥚 Trứng nở trùng {pd['icon']} {pd['name']} ({star_txt}) → Quy đổi +{crys} 💎 Tinh Thể Cường Hóa Pet!", None
        if item_id == "crystal_1":
            cost, qty = 3000, 1
            if acc["gold"] < cost:
                return None, f"Cần {cost:,} vàng."
            acc["gold"] -= cost
            acc["petCrystal"] = acc.get("petCrystal", 0) + qty
            self.mark()
            return f"💎 Đã mua +{qty} Tinh Thể Cường Hóa Pet!", None
        if item_id == "crystal_10":
            cost, qty = 27000, 10
            if acc["gold"] < cost:
                return None, f"Cần {cost:,} vàng."
            acc["gold"] -= cost
            acc["petCrystal"] = acc.get("petCrystal", 0) + qty
            self.mark()
            return f"💎 Đã mua +{qty} Tinh Thể Cường Hóa Pet!", None
        if item_id == "ticket_1":
            cost, qty = 1500, 1
            if acc["gold"] < cost:
                return None, f"Cần {cost:,} vàng."
            acc["gold"] -= cost
            acc["tickets"] += qty
            self.mark()
            return f"🎫 Đã mua +{qty} Vé Triệu Hồi Tướng!", None
        if item_id == "ticket_10":
            cost, qty = 13500, 10
            if acc["gold"] < cost:
                return None, f"Cần {cost:,} vàng."
            acc["gold"] -= cost
            acc["tickets"] += qty
            self.mark()
            return f"🎫 Đã mua +{qty} Vé Triệu Hồi Tướng!", None
        if isinstance(item_id, str) and item_id.startswith("blank_"):
            slot = item_id[6:]
            it, err = self.buy_blank(acc, slot)
            if err:
                return None, err
            return f"⚒️ Đã mua {it['name']} (vào Tiệm Rèn để đập lên +30)!", None
        return None, "Vật phẩm không tồn tại trong cửa hàng."

    @staticmethod
    def _roll_pet_drop(acc, level):
        """Dungeon clear Pet drop: chance & 1★..5★ star weights scale with dungeon tier (Normal/Hard/Hell)."""
        tier = C.BOSSES[level].get("tier", "normal") if 0 <= level < len(C.BOSSES) else "normal"
        stage = C.BOSSES[level].get("stage", 1) if 0 <= level < len(C.BOSSES) else 1
        drop_chance = (0.35 + stage * 0.02) if tier == "normal" else ((0.55 + stage * 0.02) if tier == "hard" else (0.75 + stage * 0.02))
        if random.random() >= drop_chance:
            return None
        star_weights = [48, 30, 14, 6, 2] if tier == "normal" else ([25, 32, 25, 13, 5] if tier == "hard" else [10, 20, 30, 25, 15])
        stars = random.choices([1, 2, 3, 4, 5], weights=star_weights)[0]
        pid = random.choice([k for k, v in C.PETS.items() if not v.get("exclusive")])
        pd = C.PETS[pid]
        pets = acc.setdefault("pets", [])
        pstars = acc.setdefault("petStars", {k: 1 for k in pets})
        cur = pstars.get(pid, 0)
        if pid not in pets:
            pets.append(pid)
            pstars[pid] = stars
            if not acc.get("pet"):
                acc["pet"] = pid
            return dict(id=pid, name=pd["name"], stars=stars, newStars=stars, status="new")
        if stars > cur:
            pstars[pid] = stars
            return dict(id=pid, name=pd["name"], stars=stars, newStars=stars, status="upgrade")
        if cur < 5:
            pstars[pid] = cur + 1
            return dict(id=pid, name=pd["name"], stars=stars, newStars=cur + 1, status="starup")
        acc["gold"] += 3000
        return dict(id=pid, name=pd["name"], stars=stars, newStars=5, status="dup_gold", gold=3000)

    def upgrade_talent(self, acc, tid):
        td = C.TALENTS.get(tid)
        if not td:
            return None, "Thiên phú không hợp lệ."
        tl = acc.setdefault("talents", {})
        cur = tl.get(tid, 0)
        if cur >= td["max"]:
            return None, "Thiên phú đã đạt cấp tối đa!"
        cost = td["base"] + cur * td["step"]
        if acc["gold"] < cost:
            return None, f"Cần {cost} vàng để nâng cấp."
        acc["gold"] -= cost
        tl[tid] = cur + 1
        self.mark()
        return f"✨ Nâng {td['name']} lên Cấp {cur + 1}!", None

    def claim_quest(self, acc, qid):
        q = next((x for x in C.QUESTS if x["id"] == qid), None)
        if not q:
            return None, "Nhiệm vụ không tồn tại."
        claimed = acc.setdefault("qclaimed", [])
        if qid in claimed:
            return None, "Bạn đã nhận thưởng nhiệm vụ này rồi."
        qs = acc.setdefault("qstats", {})
        val = acc.get("matches", 0) if q["stat"] == "matches" else qs.get(q["stat"], 0)
        if val < q["goal"]:
            return None, "Chưa hoàn thành nhiệm vụ."
        claimed.append(qid)
        acc["gold"] += q["gold"]
        acc["tickets"] += q["tickets"]
        self.mark()
        return f"🎁 Nhận thưởng [{q['name']}]: +{q['gold']} vàng & +{q['tickets']} vé!", None

    def redeem_code(self, acc, code):
        c = " ".join(str(code or "").strip().upper().split())
        if c not in C.GIFTCODES:
            return None, "Mã quà tặng không đúng hoặc đã hết hạn."
        used = acc.setdefault("codes", [])
        if c in used:
            return None, "Bạn đã sử dụng mã này rồi!"
        gold, tks, desc = C.GIFTCODES[c]
        used.append(c)
        acc["gold"] += gold
        acc["tickets"] += tks
        self.mark()
        reward_txt = f"+{gold:,} vàng" + (f" & +{tks} vé" if tks > 0 else "")
        return f"🎉 {desc} ({reward_txt})", None

    @staticmethod
    def hero_mult(acc, hero_id):
        if not hero_id or hero_id not in H.GACHA_HEROES:
            return 1.0
        stars = acc.get("heroes", {}).get(hero_id, 1)
        return H.GACHA_HEROES[hero_id]["mult"] * (1 + 0.1 * max(0, stars - 1))

    def equip(self, acc, uid):
        for it in acc["inv"]:
            if it["uid"] == uid:
                slot = it["slot"]
                acc["eq"][slot] = None if acc["eq"].get(slot) == uid else uid
                self.mark()
                return True
        return False

    def salvage(self, acc, uids):
        uids = set(uids)
        eq = set(acc["eq"].values())
        gained, keep = 0, []
        for it in acc["inv"]:
            if it["uid"] in uids and it["uid"] not in eq:
                gained += C.RARITIES[it["r"]]["salvage"]
            else:
                keep.append(it)
        acc["inv"] = keep
        acc["gold"] += gained
        self.mark()
        return gained

    # ---------- gacha ----------
    def _roll_rarity(self, acc, floor=0):
        acc["pity"] += 1
        if acc["pity"] >= C.PITY_LEGEND:
            floor = max(floor, 3)
        weights = [r["weight"] if i >= floor else 0 for i, r in enumerate(C.RARITIES)]
        r = random.choices(range(len(C.RARITIES)), weights=weights)[0]
        if r >= 3:
            acc["pity"] = 0
        return r

    def _make_item(self, acc, r):
        slot = random.choice(list(C.GEAR_SLOTS))
        sdef = C.GEAR_SLOTS[slot]
        rar = C.RARITIES[r]
        subs = {}
        for k in random.sample(list(C.SUBSTATS), rar["subs"]):
            lo, hi = C.SUBSTATS[k]["range"]
            subs[k] = random.randint(lo, hi)
        lo, hi = rar["main"]
        main = max(1, round(random.randint(lo, hi) * sdef["scale"]))
        item = dict(uid=acc["nextUid"], slot=slot, r=r, name=random.choice(C.ITEM_NAMES[slot][r]),
                    main=main, subs=subs)
        acc["nextUid"] += 1
        return item

    def gacha(self, acc, n, use_tickets):
        """Returns (items, error)."""
        n = 10 if n == 10 else 1
        if len(acc["inv"]) + n > C.MAX_INVENTORY:
            return None, "Kho đồ đầy, hãy phân giải bớt."
        if use_tickets:
            if acc["tickets"] < n:
                return None, "Không đủ vé gacha."
            acc["tickets"] -= n
        else:
            cost = C.GACHA_COST_10 if n == 10 else C.GACHA_COST_1
            if acc["gold"] < cost:
                return None, "Không đủ vàng."
            acc["gold"] -= cost
        rarities = [self._roll_rarity(acc) for _ in range(n)]
        if n == 10 and max(rarities) < C.TEN_PULL_MIN_RARITY:
            rarities[random.randrange(n)] = C.TEN_PULL_MIN_RARITY
        items = [self._make_item(acc, r) for r in rarities]
        acc["inv"].extend(items)
        qs = acc.setdefault("qstats", {})
        qs["pulls"] = qs.get("pulls", 0) + n
        self.mark()
        return items, None

    # ---------- hero gacha (50 heroes E..SSS) ----------
    def _roll_hero_rank(self, acc, floor=0):
        acc["heroPity"] = acc.get("heroPity", 0) + 1
        if acc["heroPity"] >= H.HERO_PITY_S:
            floor = max(floor, 5)   # S or better
        weights = [r["weight"] if i >= floor else 0 for i, r in enumerate(H.HERO_RANKS)]
        ri = random.choices(range(len(H.HERO_RANKS)), weights=weights)[0]
        if ri >= 5:
            acc["heroPity"] = 0
        return ri

    def gacha_hero(self, acc, n, use_tickets, vip=False):
        """Returns (pulls, error). Each pull: dict(id, isNew, stars, dupGold)."""
        n = 10 if n == 10 else 1
        acc.setdefault("heroes", {})
        if vip:
            cost = H.VIP_HERO_COST_10 if n == 10 else H.VIP_HERO_COST_1
            if acc["gold"] < cost:
                return None, "Không đủ vàng."
            acc["gold"] -= cost
            ranks = random.choices(range(len(H.HERO_RANKS)), weights=H.VIP_HERO_WEIGHTS, k=n)
        else:
            if use_tickets:
                if acc["tickets"] < n:
                    return None, "Không đủ vé gacha."
                acc["tickets"] -= n
            else:
                cost = H.HERO_GACHA_COST_10 if n == 10 else H.HERO_GACHA_COST_1
                if acc["gold"] < cost:
                    return None, "Không đủ vàng."
                acc["gold"] -= cost
            ranks = [self._roll_hero_rank(acc) for _ in range(n)]
            if n == 10 and max(ranks) < H.HERO_TEN_MIN_RANK:
                ranks[random.randrange(n)] = H.HERO_TEN_MIN_RANK
        pulls = []
        for ri in ranks:
            hid = random.choice(H.HERO_IDS_BY_RANK[ri])
            cur = acc["heroes"].get(hid, 0)
            dup_gold = 0
            if cur == 0:
                acc["heroes"][hid] = 1
                is_new, stars = True, 1
            elif cur < 5:
                acc["heroes"][hid] = cur + 1
                is_new, stars = False, cur + 1
            else:
                dup_gold = H.HERO_RANKS[ri]["dup_gold"]
                acc["gold"] += dup_gold
                is_new, stars = False, 5
            pulls.append(dict(id=hid, isNew=is_new, stars=stars, dupGold=dup_gold))
        qs = acc.setdefault("qstats", {})
        qs["pulls"] = qs.get("pulls", 0) + n
        self.mark()
        return pulls, None

    def _find_acc(self, key):
        if not key:
            return None
        k = str(key).lower()
        acc = self.accounts.get(k)
        if acc is not None:
            return acc
        for a in self.accounts.values():
            if (a.get("user") or "").lower() == k or (a.get("name") or "").lower() == k:
                return a
        return None

    # ---------- match results ----------
    def settle_match(self, outcome):
        """outcome: dict(players=[...sorted by score desc], win, level, time).
        Adds rewards to each account and returns {key: reward dict}."""
        results, win, level = outcome["players"], outcome["win"], outcome["level"]
        boss = C.BOSSES[level]
        rewards = {}
        multi = len(results) >= 2
        all_time = self.lb["allTime"]
        for place, r in enumerate(results):
            acc = self._find_acc(r["key"])
            if not acc:
                continue
            gold, tickets = r["gold"], 0
            bonus = int(r["score"] * C.SCORE_TO_GOLD)
            if not win:
                pg, pt = 0, 0
            elif multi and place < len(C.PLACE_REWARDS):
                pg, pt = C.PLACE_REWARDS[place]
            elif not multi:
                pg, pt = C.SOLO_REWARD
            else:
                pg, pt = 0, 0
            wg, wt = (r.get("chestGold", 0), r.get("chestTickets", 0)) if win else (0, 0)
            unlocked = None
            if win:
                acc.setdefault("unlock", 10)
                if not C.BOSSES[level].get("special") and level + 2 > acc["unlock"] and level + 2 <= len(C.BOSSES) and not C.BOSSES[level + 1].get("special"):
                    acc["unlock"] = level + 2
                    unlocked = level + 2
            record = False
            prev = next((e for e in all_time if e["name"].lower() == r["key"]), None)
            if r["score"] > 0 and (prev is None or r["score"] > prev["score"]):
                if prev:
                    all_time.remove(prev)
                all_time.append(dict(name=acc["name"], score=r["score"], char=r["char"], lv=level + 1, date=time.strftime("%d/%m/%Y")))
                all_time.sort(key=lambda e: -e["score"])
                del all_time[C.LEADERBOARD_SIZE:]
                if any(e["name"] == acc["name"] and e["score"] == r["score"] for e in all_time):
                    record = True
                    tickets += C.RECORD_TICKET
            tickets += pt + wt
            total_gold = gold + bonus + pg + wg
            acc["gold"] += total_gold
            acc["tickets"] += tickets
            acc["best"] = max(acc["best"], r["score"])
            acc["matches"] += 1
            qs = acc.setdefault("qstats", {})
            qs["kills"] = qs.get("kills", 0) + r.get("kills", 0)
            qs["bestLvl"] = max(qs.get("bestLvl", 1), r.get("lvl", 1))
            pet_drop = None
            crystals = 0
            if win:
                qs["bosses"] = qs.get("bosses", 0) + 1
                pet_drop = self._roll_pet_drop(acc, level)
                tier = C.BOSSES[level].get("tier", "normal") if 0 <= level < len(C.BOSSES) else "normal"
                stage = C.BOSSES[level].get("stage", 1) if 0 <= level < len(C.BOSSES) else 1
                crystals = (2 + stage // 2) if tier == "normal" else ((8 + stage) if tier == "hard" else (20 + stage * 2))
                acc["petCrystal"] = acc.get("petCrystal", 0) + crystals
            rewards[r["key"]] = dict(place=place + 1, pickedGold=gold, scoreGold=bonus, placeGold=pg, winGold=wg,
                                     gold=total_gold, tickets=tickets, record=record, unlocked=unlocked,
                                     petDrop=pet_drop, crystals=crystals)
        self.lb["lastMatch"] = [dict(name=r["name"], score=r["score"], char=r["char"]) for r in results]
        self.mark()
        return rewards

    def settle_br(self, s):
        acc = self._find_acc(s["key"])
        if not acc:
            return
        acc["gold"] += s["gold"]
        acc["tickets"] += s["tickets"]
        acc["matches"] += 1
        self.mark()
