# Ashen Crown — serah terima 19 Desember 2026, malam

Buka [AGENTS.md](AGENTS.md), [DECISIONS.md](DECISIONS.md) dan [GAME_DESIGN.md](GAME_DESIGN.md) sebelum melanjutkan. Jika berpindah harness, cukup minta agen membaca AGENTS.md dari root proyek. Repo ada di GitHub (`ryandaaa/ashen-crown`, privat). Setiap pekerjaan di-commit setelah dicek dengan tes dan screenshot.

## Arah saat ini

Iterasi skala naik Bab 3 hampir selesai. Setelah itu **jeda polish**: tidak ada konten baru sampai Bab 1 sampai 3 dan Selingan 1 dipolish dan dimainkan pemilik. Bab 4 baru dimulai setelah polish (lihat `DECISIONS.md`).

## Yang sudah bisa dimainkan

- **Bab 1, The King's Road** dan **Bab 2, The Broken Oath:** revisi naratif lengkap. Kapur Mira sekarang tergambar di daun pintu (4 dari 5 pintu dicek di layar; pintu kelima tertutup pohon pinus).
- **Selingan 1, Bread Before Midnight:** dimainkan sebagai Odile. Jalan otomatis sekali setelah Bab 1, tidak dipaksakan ke simpanan lama, bisa diputar ulang dari menu Esc `Interludes`. Tidak pernah menyimpan di tengah selingan. Aset final dari Kiro sudah di-commit; pemasangan sisa aset (kerucut lentera, Odile merunduk, barisan penjaga, isi latar) sedang dikerjakan.
- **Bab 3, The Ferryman's Price:** dari jalan pesisir Eastwatch sampai kartu judul `Chapter IV · The One Ship`. Isinya causeway dengan pos tol, dinding 13 nama, Ilse, tiga lokasi rantai dalam urutan bebas dengan tugas bertahan (engkol pos tol, lingkaran pintu air gudang, dua engkol derek, papan titian kapal), air pasang naik per rantai, boss The Lockkeeper tiga fase, lari pulang lewat pelabuhan banjir, dan adegan perahu. Aset final Ironhold terpasang.

Sistem baru: `src/weather.js` (enam langit), `src/tide.js` (air, sambaran menjalar, status basah, logam sekali pakai), `src/harbor.js` (Netter, Hookman, Guard Sergeant, Tarshield, Rodbearer dengan batang besi, Crossbowman dengan perch), `src/lockkeeper.js`, `src/ironhold.js`, `src/ironholdart.js`, `src/interlude.js`, `src/interludeScene.js`. `src/travel.js` kini punya daftar area dan dua mode perpindahan (`portal`, `road`).

Kunci simpanan `ashen-v1` yang baru (opsional, simpanan lama tetap jalan): `area`, `ironholdStage`, `chainsCut`, tugas Ironhold, `interludes`, `interludePending`.

## Hasil pengecekan terakhir (19 Desember 2026)

- `npm test`: 126 tes lulus, termasuk pemain robot (`test/ironhold-playthrough.test.js`, `test/interlude-playthrough.test.js`).
- `npm run build`: berhasil.
- `npm run test:browser`: lulus. Pemeriksaan simpanan sekarang membuka tab baru yang diisi simpanan terakhir game, karena `page.reload()` di Chromium headless kadang kembali dengan localStorage kosong. Itu masalah alat uji, bukan bug game.
- Pemain robot menamatkan Bab 3 dalam **245 sampai 329 detik** di keenam urutan rantai, tanpa macet, teleport darurat, atau musuh terjebak. Selingan 1 sekitar 20 sampai 25 detik.
- Screenshot terakhir dicek koordinator: Bab 3 per segmen, versi diperluas, dan Selingan 1.

## Masalah yang diketahui

1. **Gelombang Bab 3 terlalu banyak dan mirip.** Untuk mencapai target robot 240 detik, gudang punya 9 gelombang, derek 5, dermaga 6, dengan isi hampir sama. Kemungkinan terasa seperti grinding. Kurangi dan variasikan setelah playtest pemilik.
2. Musuh baru masih tampil dengan sprite loyalis sampai aset Kiro (sedang dikerjakan) dipasang di `src/scene.js`.
3. Kanvas tanah Ironhold sekarang 5376x1536. Tes browser makin lambat (sekitar 90 detik per putaran). Cek performa di laptop lemah dan ponsel.
4. Notifikasi `Crossbows on the gantry.` juga muncul di ruang boss, padahal di sana tidak ada gantry.
5. Tepi halaman dan dermaga pelabuhan masih lurus mengikuti layar. Nama di dinding peringatan terlalu kecil. Lockkeeper belum punya perisai patah untuk fase 3. Simbol kapur di rumah yang dicerminkan ikut terbalik.
6. Selingan 1 baru sekitar 20 detik untuk robot. Rencana tiga gang di `docs/CHAPTER_3.md` belum dikerjakan.
7. Belum ada manusia yang menamatkan Bab 3. Rasio waktu robot ke manusia belum diketahui.
8. Belum diverifikasi di layar: `narrative_window_peek` (tahap `defend`) dan efek ketukan.

## Lanjut dari sini

1. Tunggu Kiro selesai (aset Tarshield, Rodbearer, Crossbowman, pos tol, loteng, tangga, kapal tambat, papan titian, pintu air, plus sisa pemasangan aset selingan). Cek lembar kontak dan screenshot, lalu commit.
2. Pasang sprite musuh baru dan bangunan di `src/scene.js` dan `src/ironholdart.js`.
3. Pemilik memainkan Bab 1 sampai 3 dan Selingan 1, mencatat waktu tanpa dialog serta bagian yang membosankan atau membingungkan.
4. Polish berdasarkan playtest, dengan urutan usulan: gelombang Bab 3, bug dan rasa main, visual di daftar masalah, suara, penanaman ulang cerita Bab 1 dan 2 (bible bagian 9), lalu opsional subtitle bahasa Indonesia.
5. Audio: pemilik membuat musik dengan Suno dan efek suara dengan ElevenLabs sesuai `docs/AUDIO.md`, ke `public/audio/bgm/` dan `public/audio/sfx/`. Buat pemutar berkas dengan fallback ke suara sintetis, dan muat musik sebagai berkas terpisah supaya build satu-berkas tidak membengkak.
6. Layar kredit di game memakai teks `docs/CREDITS.md`.

## Dokumen

| Dokumen | Isi |
| --- | --- |
| `docs/MEGA_PLAN.md` | Peta 12 bab, tulang punggung disetujui |
| `docs/WEST_GATE_NIGHT.md` | Bible cerita, patokan semua bab |
| `docs/CHAPTER_3.md` | Beat sheet Bab 3 dan Selingan 1, termasuk bagian "Skala naik" |
| `docs/WEATHER_POWER.md` | Angka sistem cuaca |
| `docs/AUDIO.md` | Daftar musik dan efek suara, prompt, nama berkas, kredit |
| `docs/CREDITS.md` | Teks kredit jujur: model dan alat AI yang dipakai |
| `art/*.md` | Spesifikasi aset per kelompok (`narrative`, `ironhold`, `interlude`) |

## Peta kode

| Keperluan | Berkas dan catatan |
| --- | --- |
| Bab 1 | `src/road.js`, `src/story.js` |
| Bab 2 | `src/chapter.js`, `src/woods.js` |
| Bab 3 | `src/ironhold.js` (peta, tahap, tugas, gelombang), `src/ironholdart.js` (gambar Ironhold), `src/lockkeeper.js`, `src/harbor.js`, `src/tide.js` |
| Selingan | `src/interlude.js` (logika), `src/interludeScene.js` (gambar) |
| Pertempuran | `src/engine.js`, `src/weather.js`, `src/warden.js`, `src/boss.js` |
| Presentasi | `src/scene.js`, `src/guidance.js`, `src/portal.js`, `src/travel.js` |
| Progres | `src/main.js`: dialog, perpindahan area, simpanan `ashen-v1`. Pertahankan simpanan lama. |

Cara kerja agen ada di `AGENTS.md`: Kiro (Claude Sonnet 5.5) untuk aset dan pekerjaan yang butuh penilaian, Agy (Gemini Helium) untuk pekerjaan berat yang sudah berspesifikasi. Selalu cek berkas di disk dan jalankan tes sendiri sebelum mempercayai laporan worker; pernah ada laporan yang salah, dan pernah ada tes regresi yang ikut terhapus saat peta diubah.

Jika mengubah alur, periksa objektif, panah, kematian, pemuatan ulang, perpindahan area, dan replay. Jalankan `npm test`, `npm run build`, lalu `npm run test:browser`.
