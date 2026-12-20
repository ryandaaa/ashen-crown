# Ashen Crown — keputusan pemilik

Baca [progres](PROGRESS.md) untuk kondisi build dan [desain](GAME_DESIGN.md) untuk detail dunia. Catatan ini memisahkan arahan pemilik dari pilihan implementasi yang masih bisa berubah.

## Arah permainan

- RPG dunia terbuka berskala besar untuk browser. Latar fantasi abad pertengahan, pixel art 2.5D dengan pencahayaan dinamis. Pemain boleh menjelajah. Urutan cerita utama dan akhirnya tetap linear.
- Pertahankan rasa santai saat membabat musuh. Kael sejak awal cukup kuat. Tambah sedikit tuntutan mekanik melalui gerakan, timing dan cara membuka pertahanan musuh. Hindari kewajiban grinding.
- Seluruh dialog, objektif dan antarmuka game memakai bahasa Inggris. Komunikasi dengan pemilik memakai bahasa Indonesia yang santai.
- Pemilik meminta transisi portal yang terasa istimewa, panah di tanah dan misi pembuka yang lebih panjang. Versi pertama dari ketiganya sudah bisa dimainkan.
- Setelah mencoba versi tersebut, pemilik menilai cerita tiap bab masih terlalu singkat dan terasa hampa. Evaluasi lagi pembukaan dan hubungan antartokoh. Durasi ideal per bab masih terbuka.
- Pemilik menyetujui revisi naratif bab pertama dan kedua (lihat GAME_DESIGN.md). Duel dengan Varric selalu terjadi. Guard bersifat opsional setelah Varric kalah. Kedua jalur mendapat cincin yang sama.

## Cara kerja

Pemilik mengizinkan kerja mandiri dan ingin menghemat kuota ChatGPT. Sejak 19 Desember 2026, pekerjaan aset dan pekerjaan yang butuh kecerdasan diberikan ke Kiro headless dengan Claude Sonnet 5.5 high. Pekerjaan workhorse diberikan ke Agy dengan Gemini Helium high. Terapkan skill antialgorithm pada kerja kreatif semua agen. Ikuti [AGENTS.md](AGENTS.md) untuk perintah, aturan sesi dan pembagian kerja. Simpan memori proyek dalam berkas bersama agar pekerjaan bisa dilanjutkan dari harness lain.

## Kampanye penuh (disetujui 19 Desember 2026)

Pemilik menyetujui tulang punggung di [docs/MEGA_PLAN.md](docs/MEGA_PLAN.md):

- Kampanye **12 bab**, satu bab untuk tiap orang dari "dua belas yang tahu". Kedua belas anak buah Kael masih hidup dan memalsukan kematian mereka.
- Enam bulan Kael menghilang memakai **opsi A**. Kael berjalan dari desa ke desa mengantar pedang anak buahnya ke keluarga mereka. Ia membiarkan orang mengira dirinya mati karena raja yang ia layani dikira sudah mati.
- **Mira diam-diam mata-mata raja.** Kapur di lima pintu adalah tanda darinya untuk orang-orang raja.
- Ada **selingan yang dimainkan sebagai tokoh lain yang lebih lemah**. Pemilik sangat setuju.
- Pemilik setuju memperdalam rencana, bukan memperluasnya. Urutannya: [bible malam gerbang barat](docs/WEST_GATE_NIGHT.md), [beat sheet Bab 3](docs/CHAPTER_3.md), [angka sistem cuaca](docs/WEATHER_POWER.md), lalu pemilik mengukur durasi Bab 1 dan 2.
- **Target durasi: minimal 15 menit main murni per bab, dihitung tanpa dialog.** Dialog dan momen tenang menjadi tambahan di atasnya. Disetujui setelah pemilik mengukur Bab 1 dan 2 sekitar 4 menit total dengan dialog di-skip.
- **Cara jalan setelah Bab 3:** pemilik memainkan Bab 3 sekali untuk menguji formulanya. Kalau lolos, agen koordinator lanjut sendiri sampai Bab 12, yaitu menulis beat sheet tiap bab, membagi kerja ke Kiro dan Agy, mengecek, lalu commit. Pemilik ikut main di titik cek **Bab 6 dan Bab 9**, plus Bab 12 di akhir. Perubahan cerita di luar bible tetap lewat pemilik.
- **Cara menambah durasi (19 Desember 2026):** musuh biasa tetap 2 HP dan semua petir tetap 2 damage, jadi Bab 1 dan 2 tidak berubah. Durasi ditambah lewat **musuh jenis baru** yang punya cara lawan sendiri, gelombang yang lebih padat, dan tugas bertahan di tiap lokasi. Dipicu oleh uji pemain robot: Bab 3 versi pertama tamat dalam sekitar 45 detik.
- **Jeda polish (19 Desember 2026):** setelah iterasi skala naik Bab 3 yang sedang berjalan selesai, yaitu peta diperluas, musuh baru terpasang, dan asetnya masuk, berhenti menambah konten. Fase berikutnya adalah polish Bab 1 sampai 3 dan Selingan 1, termasuk playtest pemilik. Bab 4 baru dimulai setelah polish selesai.
- **Musik dan rilis (19 Desember 2026):** musik pemilik dibuat dengan Suno paket gratis, jadi hanya boleh dipakai non-komersial. Selama musik itu dipakai, rilis di itch.io harus gratis penuh: harga 0, tanpa pay-what-you-want, tanpa donasi, tanpa iklan. Kalau nanti ingin menerima uang, lagu-lagunya dibuat ulang dengan paket berbayar atau diganti. Kredit `Music made with Suno (suno.com)` dicantumkan di layar kredit dan halaman rilis. Efek suara dibuat dengan ElevenLabs paket gratis: non-komersial dan wajib mencantumkan `elevenlabs.io` di kredit dan halaman rilis. Pemilik tidak keberatan game diberi tanda AI Generated di itch.io; kode, aset, dan musik memang dibuat dengan AI.
- **Tempat rilis:** itch.io dan blog pribadi pemilik, keduanya gratis. Steam tidak direncanakan. Untuk blog, pakai berkas tunggal `dist/Ashen-Crown.html`. Halaman yang memuat game tidak boleh memasang iklan, karena musiknya berizin non-komersial.

Detail di luar poin di atas, termasuk nama tokoh baru, isi bab 4 sampai 12, dan angka, masih usulan dan boleh berubah.

## Perubahan urutan kerja (20 Desember 2026)

Pemilik meminta lanjut langsung sampai Bab 12. Playtest pemilik Bab 1–3, Selingan 1, Bab 6 dan Bab 9 tidak lagi menahan implementasi jalur kampanye. Target 15 menit main murni, batas cerita, dan aturan rilis tidak berubah. Hasil simulasi tetap bukan ukuran waktu pemain manusia.

## Masih berupa usulan

Judul The Drowned Kingdom, sistem perlengkapan, finisher dan urutan pengerjaannya pernah diusulkan. Pemilik belum memilihnya. Bab ketiga diusulkan berlatar Ironhold. Perlakukan draf adegan di [GAME_DESIGN.md](GAME_DESIGN.md) sebagai bahan pengembangan.
