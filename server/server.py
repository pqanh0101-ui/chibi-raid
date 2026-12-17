"""Chibi Raid server: static files + WebSocket on one port, Python 3.8+ standard library only.

Run:  python3 server/server.py   then open http://<this-computer-ip>:8080
"""
import asyncio
import base64
import hashlib
import json
import mimetypes
import os
import socket
import struct
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config as C  # noqa: E402
import heroes as H  # noqa: E402
import br_config as B  # noqa: E402
from br_game import BRGame  # noqa: E402
from game import Game  # noqa: E402
from store import Store  # noqa: E402

PUBLIC = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public"))
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
HAIR_COLORS = ["#ff7a59", "#ffd166", "#7bdff2", "#b388ff", "#ff8fab", "#8ce99a", "#f8f9fa", "#495057"]

store = Store()
game = Game()
br_game = BRGame()
clients = {}     # pid -> Client
next_pid = [1]


# ======================================================================= WebSocket
class Client:
    def __init__(self, reader, writer):
        self.reader, self.writer = reader, writer
        self.pid = next_pid[0]
        next_pid[0] += 1
        self.acc = None
        self.char = "sword"
        self.hero_id = None
        self.hair = None   # None = the character's own hair colour
        self.closed = False

    @property
    def key(self):
        return (self.acc.get("user") or self.acc["name"]).lower() if self.acc else None

    def send(self, obj):
        if self.closed:
            return
        data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_raw(data)

    def send_raw(self, data, droppable=False):
        if self.closed:
            return
        tr = self.writer.transport
        if droppable and tr.get_write_buffer_size() > 512 * 1024:
            return  # slow client: drop this state frame
        n = len(data)
        if n < 126:
            head = struct.pack("!BB", 0x81, n)
        elif n < 65536:
            head = struct.pack("!BBH", 0x81, 126, n)
        else:
            head = struct.pack("!BBQ", 0x81, 127, n)
        try:
            self.writer.write(head + data)
        except Exception:
            self.closed = True


async def ws_read(reader):
    """Returns a text message, or None on close."""
    chunks = []
    while True:
        b1, b2 = await reader.readexactly(2)
        op, ln = b1 & 0x0F, b2 & 0x7F
        if ln == 126:
            ln = struct.unpack("!H", await reader.readexactly(2))[0]
        elif ln == 127:
            ln = struct.unpack("!Q", await reader.readexactly(8))[0]
        if ln > 1 << 20:
            return None
        mask = await reader.readexactly(4) if b2 & 0x80 else None
        data = await reader.readexactly(ln)
        if mask:
            data = bytes(b ^ mask[i & 3] for i, b in enumerate(data))
        if op == 8:
            return None
        if op == 9:   # ping: ignore, browsers rarely send it
            continue
        if op in (0, 1, 2):
            chunks.append(data)
            if b1 & 0x80:
                return b"".join(chunks).decode("utf-8", "replace")


# ======================================================================= messages
def lobby_info():
    return dict(t="lobby", ph=game.phase, tm=round(game.timer, 1), canJoin=game.can_join(), lv=game.level,
                inMatch=[dict(n=p.name, c=p.char) for p in game.players.values()],
                br=dict(ph=br_game.phase, tm=round(br_game.timer, 1), canJoin=br_game.can_join(),
                        humans=len(br_game.humans), alive=sum(1 for p in br_game.players.values() if not p.dead)),
                online=sum(1 for c in clients.values() if c.acc))


def send_profile(c):
    c.send(dict(t="profile", profile=Store.profile(c.acc), backup=Store.sign_backup(c.acc), char=c.char, hero=c.hero_id, hair=c.hair))


def handle(c, msg):
    t = msg.get("t")
    if t == "login":
        acc, tok = store.login(msg.get("name"), msg.get("token"), msg.get("password"), msg.get("action") or "auto", msg.get("backup"))
        if acc is None:
            if tok:
                c.send(dict(t="err", msg=tok, login=1))
            return
        for o in list(clients.values()):
            if o.acc is acc and o is not c:   # same account opened again (refresh / new tab): kick the old one
                leave_match(o)
                o.send(dict(t="err", msg="Tài khoản này vừa đăng nhập ở tab/thiết bị khác.", login=1, kicked=1))
                o.acc = None
                o.closed = True
                try:
                    o.writer.close()
                except Exception:
                    pass
        c.acc = acc
        if msg.get("char") in C.CHARACTERS:
            c.char = msg["char"]
        if msg.get("hair") in HAIR_COLORS or msg.get("hair") is None:
            c.hair = msg.get("hair")
        c.send(dict(t="welcome", id=c.pid, token=tok, cfg=C.client_config(), brcfg=B.br_client_config(), hairs=HAIR_COLORS))
        send_profile(c)
        c.send(lobby_info())
        return
    if not c.acc:
        return
    if t == "in":
        p = game.players.get(c.pid)
        if p:
            try:
                p.mx, p.my = float(msg.get("mx", 0)), float(msg.get("my", 0))
                p.a = float(msg.get("a", 0))
                p.ax, p.ay = float(msg.get("ax", p.x)), float(msg.get("ay", p.y))
                p.firing = bool(msg.get("f"))
                game.press_dash(p, msg.get("ds"))
                game.press_skill(p, msg.get("ss"))
                game.press_skill2(p, msg.get("s2"))
            except (TypeError, ValueError):
                pass
    elif t == "pick":
        p = game.players.get(c.pid)
        if p:
            game.pick_upgrade(p, msg.get("i"))
    elif t == "setchar":
        if c.pid not in game.players:
            hid = msg.get("hero")
            if hid and hid in H.GACHA_HEROES and hid in c.acc.get("heroes", {}):
                c.hero_id = hid
                c.char = H.GACHA_HEROES[hid]["cls"]
            elif msg.get("char") in C.CHARACTERS:
                c.hero_id = None
                c.char = msg["char"]
            if "hair" in msg and (msg.get("hair") in HAIR_COLORS or msg.get("hair") is None):
                c.hair = msg.get("hair")
            send_profile(c)
    elif t == "join":
        if c.pid in game.players:
            return
        if not game.can_join():
            c.send(dict(t="err", msg="Trận đang tổng kết, chờ vài giây rồi vào lại nhé."))
            return
        level = 0
        if game.phase == "idle":
            try:
                level = int(msg.get("lv", 1)) - 1
            except (TypeError, ValueError):
                level = 0
            if not (0 <= level < len(C.BOSSES) and C.BOSSES[level].get("special")):
                level = max(0, min(level, c.acc.get("unlock", 1) - 1, len(C.BOSSES) - 1))
        inv = {it["uid"]: it for it in c.acc["inv"]}
        look = [inv[c.acc["eq"][s]]["r"] if c.acc["eq"].get(s) in inv else -1 for s in ("weapon", "armor")]
        hm = Store.hero_mult(c.acc, c.hero_id)
        mode = msg.get("mode", "raid")
        if mode not in ("raid", "endless", "bossrush", "defense"):
            mode = "raid"
        if mode in ("endless", "bossrush", "defense"):
            level = 0
        game.add_player(c.pid, c.key, c.acc["name"], c.char, c.hair, Store.gear_stats(c.acc), look, level, c.hero_id, hm, mode=mode, pet_id=c.acc.get("pet"))
        c.send(dict(t="joined"))
        broadcast_lobby()
    elif t == "br_join":
        if c.pid in game.players or c.pid in br_game.humans:
            return
        if not br_game.can_join():
            c.send(dict(t="err", msg="Trận Sinh Tồn đang diễn ra, chờ trận kết thúc nhé!"))
            return
        br_game.add_human(c.pid, c.key, c.acc["name"], c.hair)
        c.send(dict(t="br_joined"))
        broadcast_lobby()
    elif t == "br_in":
        p = br_game.players.get(c.pid)
        if p and not p.dead:
            try:
                p.mx, p.my = float(msg.get("mx", 0)), float(msg.get("my", 0))
                p.a = float(msg.get("a", 0))
                p.firing = bool(msg.get("f"))
            except (TypeError, ValueError):
                pass
    elif t == "br_act":
        p = br_game.players.get(c.pid)
        if p and not p.dead:
            a = msg.get("a")
            if a == "reload":
                br_game.start_reload(p)
            elif a == "pick":
                br_game.manual_pickup(p)
            elif a == "heal":
                br_game.start_use(p, "heal")
            elif a == "soda":
                br_game.start_use(p, "soda")
            elif a == "slot":
                br_game.switch_slot(p, msg.get("i"))
            elif a == "frag":
                br_game.throw_grenade(p)
    elif t == "leave":
        leave_match(c)
        broadcast_lobby()
    elif t == "equip":
        if c.pid not in game.players and store.equip(c.acc, msg.get("uid")):
            send_profile(c)
    elif t == "salvage":
        uids = msg.get("uids") or []
        if isinstance(uids, list):
            g = store.salvage(c.acc, uids)
            c.send(dict(t="toast", msg=f"Phân giải nhận {g} vàng"))
            send_profile(c)
    elif t == "gacha":
        c.send(dict(t="err", msg="Đã bỏ Gacha trang bị — hãy vào ⚒️ Tiệm Rèn (ForgeTax) để mua phôi và đập đồ lên +15!"))
    elif t == "gacha_hero":
        pulls, err = store.gacha_hero(c.acc, msg.get("n"), bool(msg.get("ticket")), vip=bool(msg.get("vip")))
        if err:
            c.send(dict(t="err", msg=err))
        else:
            c.send(dict(t="gacha_hero", pulls=pulls))
            send_profile(c)
    elif t == "lb":
        c.send(dict(t="lb", powerLB=store.power_leaderboard(25)))
    elif t == "pet":
        res, err = store.buy_or_equip_pet(c.acc, msg.get("id"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "enhance_pet":
        res, err = store.enhance_pet(c.acc, msg.get("id"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "shop_buy":
        res, err = store.shop_buy(c.acc, msg.get("id"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "talent":
        res, err = store.upgrade_talent(c.acc, msg.get("id"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "quest":
        res, err = store.claim_quest(c.acc, msg.get("id"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "code":
        res, err = store.redeem_code(c.acc, msg.get("code"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "set_nick":
        res, err = store.set_nick(c.acc, msg.get("name"))
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "buy_blank":
        it, err = store.buy_blank(c.acc, msg.get("slot"))
        if err:
            c.send(dict(t="err", msg=err))
        else:
            send_profile(c)
            c.send(dict(t="blank_ok", item=it))
    elif t == "forge_strike":
        res, err = store.forge_strike(c.acc, msg.get("uid"))
        if err:
            c.send(dict(t="err", msg=err))
        else:
            send_profile(c)
            c.send(dict(t="forge_res", res=res))
    elif t == "forge_shuffle":
        res, err = store.forge_shuffle(c.acc)
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "forge_ward":
        res, err = store.forge_ward(c.acc)
        c.send(dict(t="err" if err else "toast", msg=err or res))
        if not err:
            send_profile(c)
    elif t == "slot_reward":
        wv = max(0, min(50, int(msg.get("wave", 0))))
        won = bool(msg.get("won"))
        diff = msg.get("diff", "normal")
        dmul = 1.5 if diff == "hell" else (1.25 if diff == "hard" else 1.0)
        dname = "Địa Ngục" if diff == "hell" else ("Khó" if diff == "hard" else "Thường")
        gold = min(5000, int((wv * 100 + (200 if won else 0)) * dmul))
        tk = min(10, int((wv // 5 + (1 if won else 0)) * (2 if diff == "hell" else 1)))
        pet_msg = ""
        if won and wv >= 20:
            pets = c.acc.setdefault("pets", [])
            pstars = c.acc.setdefault("petStars", {k: 1 for k in pets})
            if "slotking" not in pets:
                pets.append("slotking")
                pstars["slotking"] = 5
                c.acc["pet"] = "slotking"
                pet_msg = " · 👑 NHẬN PET ĐỘC QUYỀN 5★: THẦN TÀI HOÀNG KIM!"
            else:
                pstars["slotking"] = 5
                c.acc["petCrystal"] = c.acc.get("petCrystal", 0) + 15
                pet_msg = " · 👑 Đã có Thần Tài Hoàng Kim → +15 💎 Tinh Thể Pet!"
        if gold > 0 or pet_msg:
            c.acc["gold"] += gold
            c.acc["tickets"] += tk
            store.mark()
            send_profile(c)
            c.send(dict(t="toast", msg=f"🎰 Slotbound [{dname}] Đợt {wv}: +{gold:,} vàng" + (f" · +{tk} vé gacha" if tk else "") + pet_msg))


def leave_match(c):
    p = game.remove_player(c.pid)
    if p and c.acc and game.phase == "playing":
        c.acc["gold"] += int(p.gold)   # keep the gold picked up so far
        store.mark()
    br_game.remove_human(c.pid)


def broadcast_lobby():
    info = json.dumps(lobby_info(), ensure_ascii=False, separators=(",", ":")).encode()
    for c in clients.values():
        if c.acc:
            c.send_raw(info)


# ======================================================================= HTTP
def http_response(writer, code, body, ctype="text/plain; charset=utf-8"):
    reason = {200: "OK", 404: "Not Found", 400: "Bad Request"}.get(code, "OK")
    writer.write(f"HTTP/1.1 {code} {reason}\r\nContent-Type: {ctype}\r\nContent-Length: {len(body)}\r\n"
                 f"Cache-Control: no-cache\r\nConnection: close\r\n\r\n".encode() + body)


async def on_connect(reader, writer):
    try:
        raw = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 10)
    except Exception:
        writer.close()
        return
    lines = raw.decode("latin1").split("\r\n")
    try:
        method, path, _ = lines[0].split(" ", 2)
    except ValueError:
        writer.close()
        return
    headers = {}
    for ln in lines[1:]:
        if ":" in ln:
            k, v = ln.split(":", 1)
            headers[k.strip().lower()] = v.strip()
    if headers.get("upgrade", "").lower() == "websocket":
        await ws_session(reader, writer, headers)
        return
    path = path.split("?", 1)[0]
    if path == "/healthz":
        http_response(writer, 200, b"ok")
        await writer.drain()
        writer.close()
        return
    if path == "/":
        path = "/index.html"
    full = os.path.realpath(os.path.join(PUBLIC, path.lstrip("/")))
    if not full.startswith(PUBLIC) or not os.path.isfile(full):
        http_response(writer, 404, b"Not found")
    else:
        with open(full, "rb") as f:
            body = f.read()
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype.endswith("javascript"):
            ctype += "; charset=utf-8"
        http_response(writer, 200, body, ctype)
    try:
        await writer.drain()
    finally:
        writer.close()


async def ws_session(reader, writer, headers):
    key = headers.get("sec-websocket-key", "")
    accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
    writer.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                  f"Sec-WebSocket-Accept: {accept}\r\n\r\n").encode())
    sock = writer.get_extra_info("socket")
    if sock is not None:
        try:
            sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        except OSError:
            pass
    c = Client(reader, writer)
    clients[c.pid] = c
    try:
        while True:
            text = await ws_read(reader)
            if text is None:
                break
            try:
                msg = json.loads(text)
            except ValueError:
                continue
            if isinstance(msg, dict):
                handle(c, msg)
    except (asyncio.IncompleteReadError, ConnectionError, OSError):
        pass
    finally:
        c.closed = True
        clients.pop(c.pid, None)
        leave_match(c)
        broadcast_lobby()
        try:
            writer.close()
        except Exception:
            pass


# ======================================================================= loops
async def game_loop():
    dt = 1.0 / C.TICK_HZ
    last = time.perf_counter()
    lobby_t = 0.0
    prev_phase = game.phase
    prev_br = br_game.phase
    while True:
        now = time.perf_counter()
        elapsed = min(0.1, now - last)
        last = now
        try:
            in_match = list(game.players)
            results = game.update(elapsed)
            if results is not None:
                rewards = store.settle_match(results)
                for r in results["players"]:
                    c = clients.get(r["id"])
                    if c:
                        c.send(dict(t="results", results=results["players"], win=results["win"], level=results["level"],
                                    time=results["time"], reward=rewards.get(r["key"]), you=r["id"]))
                        send_profile(c)
                store.flush()
            if game.players or game.phase != "idle":
                snap = json.dumps(game.snapshot(), ensure_ascii=False, separators=(",", ":")).encode()
                for pid in game.players:
                    c = clients.get(pid)
                    if c:
                        c.send_raw(snap, droppable=True)
            if game.phase == "idle" and prev_phase == "results":
                for pid in in_match:
                    c = clients.get(pid)
                    if c:
                        c.send(dict(t="back"))
                        send_profile(c)
        except Exception:
            import traceback
            traceback.print_exc()
        # ---- Battle Royale loop ----
        br_humans = list(br_game.humans)
        br_settled = br_game.update(elapsed)
        if br_settled:
            for s in br_settled:
                store.settle_br(s)
                c = clients.get(s["id"])
                if c:
                    c.send(dict(t="br_results", res=s))
                    send_profile(c)
            store.flush()
        if br_game.humans or br_game.phase != "idle":
            bsnap = json.dumps(br_game.snapshot(), ensure_ascii=False, separators=(",", ":")).encode()
            for pid in list(br_game.humans):
                c = clients.get(pid)
                if c:
                    c.send_raw(bsnap, droppable=True)
        if br_game.phase == "idle" and prev_br == "results":
            for pid in br_humans:
                c = clients.get(pid)
                if c:
                    c.send(dict(t="back"))
                    send_profile(c)
        if game.phase != prev_phase or br_game.phase != prev_br:
            broadcast_lobby()
            prev_phase = game.phase
            prev_br = br_game.phase
        lobby_t += elapsed
        if lobby_t >= 0.5:
            lobby_t = 0
            if game.phase == "countdown" or br_game.phase == "countdown":
                broadcast_lobby()
        await asyncio.sleep(max(0.0, dt - (time.perf_counter() - now)))


async def save_loop():
    n = 0
    while True:
        await asyncio.sleep(5)
        store.flush()
        n += 1
        if n % 5 == 0:   # keep idle lobby connections alive behind hosting proxies
            for c in list(clients.values()):
                c.send({"t": "ping"})


def local_ips():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return sorted(ips) or ["127.0.0.1"]


async def main():
    port = int(os.environ.get("PORT", C.PORT))
    server = await asyncio.start_server(on_connect, "0.0.0.0", port)
    print("=" * 52)
    print("  CHIBI RAID server đang chạy!")
    print(f"  Máy này:        http://localhost:{port}")
    for ip in local_ips():
        print(f"  Máy khác (LAN): http://{ip}:{port}")
    print("  Nhấn Ctrl+C để tắt.")
    print("=" * 52, flush=True)
    asyncio.ensure_future(game_loop())
    asyncio.ensure_future(save_loop())
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        store.flush()
        print("\nĐã lưu dữ liệu. Tạm biệt!")
