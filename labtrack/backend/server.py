"""
LabTrack Backend Server (Minimal HTTP + JSON/Dictionary in-memory)
Tugas 11 - Komputasi Awan dan Terdistribusi
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import json
import threading

# Hardcoded in-memory persistence using Dictionary / JSON structure (Tugas 9)
DATA = {
    "users": [
        {
            "user_id": "U01",
            "nama": "Arya Fajar",
            "nim": "103012400125",
            "peran": "Mahasiswa",
            "password": "123",
        },
        {
            "user_id": "U02",
            "nama": "Revikhasha",
            "nim": "103012400287",
            "peran": "Admin Lab",
            "password": "123",
        },
    ],
    "equipments": [
        {
            "item_id": "E01",
            "nama_alat": "Arduino Uno R3",
            "kategori": "IoT",
            "stok": 5,
        },
        {
            "item_id": "E02",
            "nama_alat": "Cisco Router 2901",
            "kategori": "Jaringan",
            "stok": 2,
        },
    ],
    "loans": [
        {
            "loan_id": "L01",
            "user_id": "U01",
            "item_id": "E01",
            "tanggal_pinjam": "2026-11-17",
            "status": "Dipinjam",
        }
    ],
}

DATA_LOCK = threading.Lock()


def next_id(items, id_key, prefix):
    """Generate sequential ID like U03, E03, L02."""
    max_num = 0
    for item in items:
        val = item.get(id_key, "")
        if val.startswith(prefix) and val[len(prefix) :].isdigit():
            max_num = max(max_num, int(val[len(prefix) :]))
    return f"{prefix}{max_num + 1:02d}"


def safe_user(user):
    """Return user dict without password."""
    return {k: v for k, v in user.items() if k != "password"}


def find_by_id(items, id_key, target_id):
    for idx, item in enumerate(items):
        if item.get(id_key) == target_id:
            return idx, item
    return -1, None


class LabTrackHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header(
            "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS"
        )
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length == 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        query = parse_qs(parsed.query)

        if path == "/api/health":
            return self._send_json(200, {"status": "ok", "app": "LabTrack"})

        with DATA_LOCK:
            if path == "/api/users":
                return self._send_json(200, [safe_user(u) for u in DATA["users"]])

            if path == "/api/equipments":
                q = query.get("q", [""])[0].strip().lower()
                items = DATA["equipments"]
                if q:
                    items = [
                        e
                        for e in items
                        if q in e["nama_alat"].lower()
                        or q in e["kategori"].lower()
                        or q in e["item_id"].lower()
                    ]
                return self._send_json(200, items)

            if path == "/api/loans":
                user_map = {u["user_id"]: u["nama"] for u in DATA["users"]}
                equip_map = {e["item_id"]: e["nama_alat"] for e in DATA["equipments"]}
                enriched = []
                for loan in DATA["loans"]:
                    enriched.append(
                        {
                            **loan,
                            "nama_peminjam": user_map.get(
                                loan["user_id"], loan["user_id"]
                            ),
                            "nama_alat": equip_map.get(
                                loan["item_id"], loan["item_id"]
                            ),
                        }
                    )
                return self._send_json(200, enriched)

        return self._send_json(404, {"error": "Endpoint tidak ditemukan"})

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        body = self._read_json_body()
        if body is None:
            return self._send_json(400, {"error": "Format JSON tidak valid"})

        with DATA_LOCK:
            if path == "/api/register":
                nama = str(body.get("nama", "")).strip()
                nim = str(body.get("nim", "")).strip()
                peran = str(body.get("peran", "Mahasiswa")).strip() or "Mahasiswa"
                password = str(body.get("password", "")).strip()

                if not nama or not nim or not password:
                    return self._send_json(
                        400, {"error": "Nama, NIM/Email, dan kata sandi wajib diisi"}
                    )
                if any(u["nim"].lower() == nim.lower() for u in DATA["users"]):
                    return self._send_json(
                        409, {"error": "NIM / Email sudah terdaftar"}
                    )

                new_user = {
                    "user_id": next_id(DATA["users"], "user_id", "U"),
                    "nama": nama,
                    "nim": nim,
                    "peran": peran,
                    "password": password,
                }
                DATA["users"].append(new_user)
                return self._send_json(201, safe_user(new_user))

            if path == "/api/login":
                nim = str(body.get("nim", "")).strip()
                password = str(body.get("password", "")).strip()
                for u in DATA["users"]:
                    if u["nim"].lower() == nim.lower() and u["password"] == password:
                        return self._send_json(200, safe_user(u))
                return self._send_json(401, {"error": "NIM/Email atau kata sandi salah"})

            if path == "/api/users":
                nama = str(body.get("nama", "")).strip()
                nim = str(body.get("nim", "")).strip()
                peran = str(body.get("peran", "Mahasiswa")).strip() or "Mahasiswa"
                password = str(body.get("password", "123")).strip() or "123"
                if not nama or not nim:
                    return self._send_json(400, {"error": "Nama dan NIM wajib diisi"})
                new_user = {
                    "user_id": next_id(DATA["users"], "user_id", "U"),
                    "nama": nama,
                    "nim": nim,
                    "peran": peran,
                    "password": password,
                }
                DATA["users"].append(new_user)
                return self._send_json(201, safe_user(new_user))

            if path == "/api/equipments":
                nama_alat = str(body.get("nama_alat", "")).strip()
                kategori = str(body.get("kategori", "")).strip()
                try:
                    stok = int(body.get("stok", 0))
                except (TypeError, ValueError):
                    return self._send_json(400, {"error": "Stok harus berupa angka"})

                if not nama_alat or not kategori or stok < 0:
                    return self._send_json(
                        400, {"error": "Nama alat, kategori, dan stok >= 0 wajib diisi"}
                    )
                new_item = {
                    "item_id": next_id(DATA["equipments"], "item_id", "E"),
                    "nama_alat": nama_alat,
                    "kategori": kategori,
                    "stok": stok,
                }
                DATA["equipments"].append(new_item)
                return self._send_json(201, new_item)

            if path == "/api/loans":
                user_id = str(body.get("user_id", "")).strip()
                item_id = str(body.get("item_id", "")).strip()
                tanggal = str(body.get("tanggal_pinjam", "")).strip()
                if not user_id or not item_id or not tanggal:
                    return self._send_json(
                        400, {"error": "Peminjam, alat, dan tanggal wajib diisi"}
                    )

                _, user = find_by_id(DATA["users"], "user_id", user_id)
                if not user:
                    return self._send_json(404, {"error": "Pengguna tidak ditemukan"})

                _, equip = find_by_id(DATA["equipments"], "item_id", item_id)
                if not equip:
                    return self._send_json(404, {"error": "Alat tidak ditemukan"})

                if equip["stok"] <= 0:
                    return self._send_json(400, {"error": "Stok alat sedang habis"})

                equip["stok"] -= 1
                new_loan = {
                    "loan_id": next_id(DATA["loans"], "loan_id", "L"),
                    "user_id": user_id,
                    "item_id": item_id,
                    "tanggal_pinjam": tanggal,
                    "status": "Dipinjam",
                }
                DATA["loans"].append(new_loan)
                return self._send_json(201, new_loan)

        return self._send_json(404, {"error": "Endpoint tidak ditemukan"})

    def do_PUT(self):
        parsed = urlparse(self.path)
        parts = [p for p in parsed.path.split("/") if p]
        body = self._read_json_body()
        if body is None:
            return self._send_json(400, {"error": "Format JSON tidak valid"})

        if len(parts) != 3 or parts[0] != "api":
            return self._send_json(404, {"error": "Endpoint tidak ditemukan"})

        resource, target_id = parts[1], parts[2]

        with DATA_LOCK:
            if resource == "users":
                _, user = find_by_id(DATA["users"], "user_id", target_id)
                if not user:
                    return self._send_json(404, {"error": "Pengguna tidak ditemukan"})
                if "nama" in body:
                    user["nama"] = str(body["nama"]).strip()
                if "nim" in body:
                    user["nim"] = str(body["nim"]).strip()
                if "peran" in body:
                    user["peran"] = str(body["peran"]).strip()
                return self._send_json(200, safe_user(user))

            if resource == "equipments":
                _, equip = find_by_id(DATA["equipments"], "item_id", target_id)
                if not equip:
                    return self._send_json(404, {"error": "Alat tidak ditemukan"})
                if "nama_alat" in body:
                    equip["nama_alat"] = str(body["nama_alat"]).strip()
                if "kategori" in body:
                    equip["kategori"] = str(body["kategori"]).strip()
                if "stok" in body:
                    try:
                        stok = int(body["stok"])
                        if stok < 0:
                            raise ValueError
                        equip["stok"] = stok
                    except (TypeError, ValueError):
                        return self._send_json(
                            400, {"error": "Stok harus berupa angka >= 0"}
                        )
                return self._send_json(200, equip)

            if resource == "loans":
                _, loan = find_by_id(DATA["loans"], "loan_id", target_id)
                if not loan:
                    return self._send_json(404, {"error": "Peminjaman tidak ditemukan"})
                new_status = str(body.get("status", "")).strip()
                if new_status and new_status != loan["status"]:
                    if loan["status"] == "Dipinjam" and new_status == "Dikembalikan":
                        _, equip = find_by_id(
                            DATA["equipments"], "item_id", loan["item_id"]
                        )
                        if equip:
                            equip["stok"] += 1
                    loan["status"] = new_status
                return self._send_json(200, loan)

        return self._send_json(404, {"error": "Endpoint tidak ditemukan"})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) != 3 or parts[0] != "api":
            return self._send_json(404, {"error": "Endpoint tidak ditemukan"})

        resource, target_id = parts[1], parts[2]
        id_map = {
            "users": "user_id",
            "equipments": "item_id",
            "loans": "loan_id",
        }
        if resource not in id_map:
            return self._send_json(404, {"error": "Endpoint tidak ditemukan"})

        with DATA_LOCK:
            idx, item = find_by_id(DATA[resource], id_map[resource], target_id)
            if idx == -1:
                return self._send_json(404, {"error": "Data tidak ditemukan"})
            if resource == "loans" and item["status"] == "Dipinjam":
                _, equip = find_by_id(DATA["equipments"], "item_id", item["item_id"])
                if equip:
                    equip["stok"] += 1
            DATA[resource].pop(idx)
            return self._send_json(200, {"deleted": target_id})

    def log_message(self, format, *args):
        print(f"[HTTP] {self.address_string()} - {format % args}")


if __name__ == "__main__":
    host, port = "0.0.0.0", 8000
    server = ThreadingHTTPServer((host, port), LabTrackHandler)
    print(f"LabTrack Backend berjalan di http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer dihentikan.")
        server.server_close()
