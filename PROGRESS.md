# Ashen Crown — serah terima 20 Desember 2026, pagi

Buka [AGENTS.md](AGENTS.md), [DECISIONS.md](DECISIONS.md) dan [GAME_DESIGN.md](GAME_DESIGN.md) sebelum melanjutkan. Jika berpindah harness, cukup minta agen membaca AGENTS.md dari root proyek. Repo ada di GitHub (`ryandaaa/ashen-crown`, privat). Setiap pekerjaan di-commit setelah dicek dengan tes dan screenshot.

## Status serah terima

- Pemilik melanjutkan di Codex. Semua pekerjaan sudah di-commit dan di-push ke `main`; tidak ada worker Kiro atau Agy yang berjalan dan tidak ada tugas setengah jadi.
- Tiga hal menunggu pemilik sebelum kerja berikutnya: tinjauan naskah penanaman ulang Bab 1 (`docs/WEST_GATE_NIGHT.md` bagian 9), playtest Bab 1 sampai 3 dan Selingan 1 (terutama jumlah gelombang Bab 3), dan keputusan apakah membuat subtitle bahasa Indonesia.
- Jika push ke GitHub gagal karena jaringan, pemilik kadang memutus Cloudflare WARP; jalankan `warp-cli connect` lalu coba lagi.

## Arah saat ini

Iterasi skala naik Bab 3 sudah selesai. Sekarang **jeda polish**: tidak ada konten baru sampai Bab 1 sampai 3 dan Selingan 1 dipolish dan dimainkan pemilik. Bab 4 baru dimulai setelah polish (lihat `DECISIONS.md`). Jumlah gelombang tidak diubah sebelum pemilik playtest.

## Yang sudah bisa dimainkan

- **Bab 1, The King's Road** dan **Bab 2, The Broken Oath:** revisi naratif lengkap. Penanaman ulang dari bible bagian 9 sudah dipasang (naskah draf, menunggu tinjauan pemilik): kurir melihat dua pedang Kael, Kael bisa menaruh pedang Odile di pintu rumah roti setelah Bab 1 (`swordLeft`, pedang tergambar di pintu yang tertutup), sosok di jendela cottage berkapur dekat sumur menutup daun jendela saat Kael pertama lewat (`shutterClosed`), dan baris terakhir Mira *"Everyone in Emberfall knows which doors to knock on."*
- **Selingan 1, Bread Before Midnight:** dimainkan sebagai Odile, kini tiga gang dengan bayangan, satu patroli lentera per gang, dan barisan pasukan yang harus ditunggu di persimpangan pasar sebelum momen Kael. Gang kedua dan ketiga punya muka jalan sendiri (tukang tong, pembuat lilin). Robot 65 sampai 98 detik.
- **Bab 3, The Ferryman's Price:** dari jalan pesisir Eastwatch sampai kartu judul `Chapter IV · The One Ship`, lalu layar kredit sekali. Semua aset final terpasang: Tarshield, Rodbearer dengan batang besi, dan Crossbowman di atap pos tol, loteng, gantry, dek kapal dan bibir kolam. Lockkeeper fase 3 memecahkan perisainya (0,8 detik tak bisa diserang) lalu memakai serangan putar; pukulan berat di fase 2 kini berhenti di awal fase 3. Palang tol, papan titian dan pintu air berubah gambar sesuai kemajuan tugas. Prompt dinding peringatan menampilkan nama yang dibaca. Tepi halaman pelabuhan kini mengikuti diagonal peta.
- **Audio:** `src/audio.js` memutar berkas dari `public/audio/bgm/` dan `public/audio/sfx/` (nama di `docs/AUDIO.md`) dengan crossfade, juga saat game dibuka sebagai berkas lokal (`file://`, lewat elemen audio biasa). Berkas yang belum ada memakai suara sintetis.
- **Kredit:** menu Esc `Credits`, teks dari `docs/CREDITS.md`.

Kunci simpanan `ashen-v1` (semua opsional, simpanan lama tetap jalan): `area`, `ironholdStage`, `chainsCut`, tugas Ironhold, `interludes`, `interludePending`, `bakehouseRevisited`, `swordLeft`, `shutterClosed`.

## Hasil pengecekan terakhir (20 Desember 2026)

- `npm test`: 159 tes lulus, termasuk pemain robot Bab 3 dan Selingan 1.
- `npm run build`: berhasil. `npm run test:browser`: lulus berulang kali, termasuk audio lewat `file://` dengan berkas MP3 sunyi.
- `npm run perf` (alat baru, Chromium tanpa GPU, jadi angka relatif): setelah cache cahaya dan kilat pukulan, lalu cache goyangan pohon dan sorot cahaya: pada simulasi CPU 4x lebih lambat, Emberfall 19 ke 34 fps, Hutan 12 ke 20 fps, pasang air dan Lockkeeper sekitar 25 fps. Di laptop normal semua area sekitar 60 fps. Tanah Ironhold kini dipotong 512 px dan dilukis saat pertama terlihat: 3 sampai 9 MB per lokasi (sebelumnya 31,5 MB sekaligus). Hasil ada di `/tmp/ashen-perf-*.json` saat dijalankan.
- Pekerjaan worker yang selesai saat worker lain masih mengedit diuji di salinan repo bersih (`git worktree`) sebelum di-commit.

## Masalah yang diketahui

1. **Gelombang Bab 3 terlalu banyak dan mirip** (gudang 9, derek 5, dermaga 6). Kurangi dan variasikan setelah playtest pemilik.
2. **Hutan masih area terberat** di laptop lemah (sekitar 20 fps pada simulasi CPU 4x). Diukur tanpa GPU; perlu dicek di perangkat sungguhan.
3. Di Selingan 1, cahaya lampu jalan di x 550 (gang 2 dan 3) masih menyentuh 24 px tepi kiri ceruk ketiga. Bersembunyi tetap berfungsi.
4. Belum ada manusia yang menamatkan Bab 3. Rasio waktu robot ke manusia belum diketahui. Pertarungan Lockkeeper fase 3 baru dites robot dan lewat halaman uji.
5. Naskah penanaman ulang Bab 1 adalah draf koordinator; pemilik belum meninjau.

## Lanjut dari sini

1. Pemilik meninjau naskah penanaman ulang di `docs/WEST_GATE_NIGHT.md` bagian 9.
2. Pemilik memainkan Bab 1 sampai 3 dan Selingan 1, mencatat waktu tanpa dialog serta bagian yang membosankan atau membingungkan.
3. Polish berdasarkan playtest: gelombang Bab 3, rasa main, visual di daftar masalah, performa hutan, lalu opsional subtitle bahasa Indonesia.
4. Pemilik membuat musik (Suno) dan efek suara (ElevenLabs) sesuai `docs/AUDIO.md`; cukup taruh berkasnya, game langsung memakainya.

## Dokumen

| Dokumen | Isi |
| --- | --- |
| `docs/MEGA_PLAN.md` | Peta 12 bab, tulang punggung disetujui |
| `docs/WEST_GATE_NIGHT.md` | Bible cerita, patokan semua bab |
| `docs/CHAPTER_3.md` | Beat sheet Bab 3 dan Selingan 1, termasuk bagian "Skala naik" |
| `docs/WEATHER_POWER.md` | Angka sistem cuaca |
| `docs/AUDIO.md` | Daftar musik dan efek suara, prompt, nama berkas, kredit |
| `docs/CREDITS.md` | Teks kredit jujur: model dan alat AI yang dipakai |
| `scripts/perf.mjs` | `npm run perf`: waktu frame per lokasi, desktop dan ponsel, dengan dan tanpa perlambatan CPU |
| `art/*.md` | Spesifikasi aset per kelompok (`narrative`, `ironhold`, `interlude`) |

## Peta kode

| Keperluan | Berkas dan catatan |
| --- | --- |
| Bab 1 | `src/road.js`, `src/story.js` |
| Bab 2 | `src/chapter.js`, `src/woods.js` |
| Bab 3 | `src/ironhold.js` (peta, tahap, tugas, gelombang), `src/ironholdart.js` (gambar Ironhold), `src/lockkeeper.js`, `src/harbor.js`, `src/tide.js` |
| Selingan | `src/interlude.js` (logika), `src/interludeScene.js` (gambar) |
| Pertempuran | `src/engine.js`, `src/weather.js`, `src/warden.js`, `src/boss.js` |
| Audio dan kredit | `src/audio.js`, `src/credits.js` |
| Presentasi | `src/scene.js`, `src/guidance.js`, `src/portal.js`, `src/travel.js` |
| Progres | `src/main.js`: dialog, perpindahan area, simpanan `ashen-v1`. Pertahankan simpanan lama. |

Cara kerja agen ada di `AGENTS.md`: Kiro (Claude Sonnet 5.5) untuk aset dan pekerjaan yang butuh penilaian, Agy (Gemini Helium) untuk pekerjaan berat yang sudah berspesifikasi. Selalu cek berkas di disk dan jalankan tes sendiri sebelum mempercayai laporan worker; pernah ada laporan yang salah, dan pernah ada tes regresi yang ikut terhapus saat peta diubah.

Jika mengubah alur, periksa objektif, panah, kematian, pemuatan ulang, perpindahan area, dan replay. Jalankan `npm test`, `npm run build`, lalu `npm run test:browser`.
