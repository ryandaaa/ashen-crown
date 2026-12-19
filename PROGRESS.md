# Ashen Crown — serah terima 19 Desember 2026

Buka [AGENTS.md](AGENTS.md), [DECISIONS.md](DECISIONS.md) dan [GAME_DESIGN.md](GAME_DESIGN.md) sebelum melanjutkan. Jika berpindah harness, cukup minta agen membaca AGENTS.md dari root proyek. Seluruh memori ini tersimpan lokal dan perlu ikut disalin saat memindahkan proyek.

## Status

Prototipe browser mencakup The King’s Road dan The Broken Oath versi revisi naratif. Revisi dan sepuluh aset narasinya sudah masuk build. Tampilan di dalam game sudah dicek lewat tangkapan layar Chromium pada 19 Desember 2026 oleh Claude Code.

Yang sudah masuk kode:
- Bab 1: kurir menghitung enam pintu. Pintu keenam di rumah roti dibuka dengan F. Guard memengaruhi dialog. Percakapan di sumur bisa didengar. Serbuan memunculkan peringatan. Jendela rumah roti bicara setelah serbuan dan lagi setelah perintah raja.
- Bab 2: kuburan Kael bisa dibaca di jalur kuil ke pelataran. Duel selalu terjadi. Setelah Varric kalah, Guard memilih salam atau menurunkan pedang, dan keduanya memberi cincin. Penanda makam bisa dicabut di jalan pulang dan disimpan.

## Hasil pengecekan terakhir

- `npm test`: 45 tes lulus.
- `npm run build`: berhasil. Menghasilkan `dist/Ashen-Crown.html` yang memuat sepuluh aset `narrative_*`.
- `npm run test:browser`: lulus di Chromium offline, termasuk pintu keenam dengan dan tanpa Guard, serta penanda makam yang tetap tercabut setelah muat ulang.
- Tangkapan layar Chromium tanpa error halaman:
  - Rumah roti tampil dalam tiga tahap: tertutup (pintu keenam), celah pintu dan roti di ambang (lonceng), serta pintu terbuka dengan sosok di jendela (jembatan).
  - Makam bertuliskan KAEL dan versi setelah penandanya dicabut tampil benar.
  - Gambar tambalan muncul di kotak dialog saat Kael memeriksa makam.

Masalah yang ditemukan:
- **Kapur Mira salah posisi.** `src/scene.js` menggambar `narrative_chalk` di titik jangkar sprite, yaitu sudut bawah fondasi rumah, dengan offset tetap `(-8, -26)`. Seharusnya kapur ada di pintu. Tanda ini kecil dan hampir tak terlihat. Perlu offset pintu per jenis bangunan (cottage dan tavern).

Belum diverifikasi:
- Lapisan `narrative_window_peek` hanya tampil saat tahap `defend` (serbuan). Tahap ini tidak bisa dimuat dari simpanan, jadi belum terlihat di layar.
- Efek `narrative_knock` belum tertangkap. Dialog langsung menutup layar setelah F ditekan.
- Durasi diukur pemilik pada 19 Desember 2026: **Bab 1 dan 2 totalnya sekitar 4 menit dengan dialog di-skip**, kira-kira 2 menit per bab. Waktu dengan membaca dialog belum diukur. Target 20 sampai 30 menit per bab masih jauh.
- Lintasan permainan penuh oleh manusia belum dilakukan.

## Aset

`art/narrative.md` menandai kesepuluh berkas sebagai sudah dirender. Generatornya `python3 art/narrative.py`. Hasilnya ada di `public/art/narrative_*.png` dan sudah dimuat `src/scene.js`. Kalimat "Nothing is wired into the game yet" di `art/narrative.md` sudah usang. Pemuatan tetap opsional dengan fallback per nama.

Catatan untuk agen berikutnya: laporan Kiro sebelumnya sempat menyatakan aset belum ada. Selalu cek berkas di disk sebelum mempercayai laporan worker.

## Lanjut dari sini

1. Perbaiki posisi kapur supaya tergambar di daun pintu kelima rumah, lalu cek ulang di layar.
2. Lihat `narrative_window_peek` dan efek ketukan saat bermain langsung, atau tambahkan hook uji untuk tahap `defend`.
3. Ukur satu lintasan penuh per bab dan catat hasilnya di sini.
4. Pemilik perlu memutuskan apakah target 20 sampai 30 menit per bab dicapai dengan menambah area atau tidak.
5. Planning kampanye sudah matang dan siap dikerjakan. Belum ada kode baru untuk Bab 3.
   - `docs/MEGA_PLAN.md`: peta 12 bab. Tulang punggungnya disetujui pemilik.
   - `docs/WEST_GATE_NIGHT.md`: bible cerita, menjadi patokan semua bab.
   - `docs/CHAPTER_3.md`: beat sheet Bab 3 dan Selingan 1, termasuk naskah, aset, kode, dan kriteria selesai.
   - `docs/WEATHER_POWER.md`: angka sistem cuaca.
6. Durasi sudah diukur (lihat di atas). Pemilik memutuskan target **minimal 15 menit main murni per bab tanpa dialog**. `docs/CHAPTER_3.md` sudah disesuaikan: tiga rantai semi-terbuka, derek, Guard Sergeant, dan lari pulang lewat pelabuhan banjir. Perkiraannya sekitar 15,5 menit main ditambah 9 menit dialog.
7. Setelah pemilik memberi lampu hijau, ikuti bagian "Urutan pengerjaan" di `docs/CHAPTER_3.md`. Bagian 9 di bible berisi penanaman ulang kecil untuk Bab 1 dan 2.

## Peta kode

| Keperluan | Berkas dan catatan |
| --- | --- |
| Bab pertama | `src/road.js` menangani pembukaan aktif, kurir, pintu keenam, sumur, lonceng dan kapten. `src/story.js` menangani surat dan percakapan Mira sesudahnya. |
| Bab kedua | `src/chapter.js` menangani dialog hutan, kuburan, duel, objektif dan interaksi kedua area. `src/woods.js` berisi posisi, rintangan dan penanda makam. |
| Pertempuran | `src/engine.js`, `src/warden.js`, `src/boss.js`. |
| Presentasi | `src/scene.js` mengatur sprite, lapisan rumah, kapur, efek ketukan dan inset dialog. `src/guidance.js`, `src/portal.js` dan `src/travel.js` juga ikut. |
| Progres | `src/main.js` menjalankan dialog, perpindahan dan penyimpanan lokal `ashen-v1`. `markerPulled` menjadi bagian simpanan. Pertahankan simpanan lama. |
| Dunia | `src/world.js` menaruh rumah roti di posisi cottage lama dan mendaftarkannya sebagai bangunan. |

Jika mengubah alur, periksa objektif, panah, kematian, pemuatan ulang, kembali lewat portal dan replay. Jalankan `npm test`, `npm run build` lalu `npm run test:browser`. Tes browser hanya mencakup sebagian perjalanan.
