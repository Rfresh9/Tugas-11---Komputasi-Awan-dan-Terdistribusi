# LabTrack

Aplikasi web peminjaman dan pencatatan alat praktikum laboratorium kampus (Tugas 11 - Komputasi Awan dan Terdistribusi).

## Struktur Folder

- `backend/server.py` — HTTP REST API server menggunakan Python standard library (`http.server` + `json` / Dictionary in-memory).
- `frontend/` — Antarmuka web (`login.html`, `register.html`, `index.html`, `style.css`, `app.js`) yang berkomunikasi dengan backend melalui protokol HTTP (`fetch`).

## Cara Menjalankan

1. **Jalankan Backend** (port `8000`):
   ```bash
   cd backend
   python server.py
   ```
2. **Jalankan Frontend** (port `3000`):
   ```bash
   cd frontend
   python -m http.server 3000
   ```
3. Buka browser ke `http://localhost:3000/login.html`.
   - Akun default: NIM `103012400125` / Password `123` (Mahasiswa), atau `103012400287` / Password `123` (Admin Lab).
