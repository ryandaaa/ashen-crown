# Ashen Crown — serah terima 22 Desember 2026

Buka [AGENTS.md](AGENTS.md), [DECISIONS.md](DECISIONS.md) dan [GAME_DESIGN.md](GAME_DESIGN.md) sebelum melanjutkan. Jika berpindah harness, cukup minta agen membaca AGENTS.md dari root proyek. Repo ada di GitHub (`ryandaaa/ashen-crown`, privat). Setiap pekerjaan di-commit setelah dicek dengan tes dan screenshot.

## Jalur rilis (22 Desember 2026)

- Bab VI: ruang ossuary diperpanjang dari nave dengan dua layar batu yang sungguh memutus jalur lurus; bukaannya bergantian di selatan lalu utara. Kael mengambil lampu, membawa cahaya (pedang, dash dan petir tidak aktif selama dibawa), menggantungnya pada braket untuk melawan regu tar/penjerat/prajurit dan regu galah/prajurit/batang besi/pemanah. Pemanah kedua menjaga jalan sebelum lampu digantung; layar batu memotong garis bidikan dan dampak panah, bukan sekadar gambar, sehingga Guard dan lintasan terlindung berguna. Dua kisi terbuka setelah masing-masing regu selesai, bukan karena menunggu timer. Lampu yang dibawa terlihat di tangan dan cahaya berpindah ke braket saat diletakkan; penanda, batu nisan dan bukaan persis di posisi logika. Dua belas tahap dengan save/reload/mati/backup; checkpoint choir dan pengungkapan Isidor yang lama tetap. 236 tes lulus termasuk pengujian dampak panah tertutup/terbuka, tidak menggandakan pemanah, dan lampu tersimpan. Rute robot VI 36,2 detik dari 28,3 (bukan durasi manusia), seluruh kampanye IV–XII tanpa kematian pada robot. Build mandiri, kontrol keyboard/mouse dari pengambilan lampu hingga tangga choir, pertarungan asli, pemulihan dua save, percobaan lintasan tertutup, dan emulasi joystick sentuh hingga menggantung lampu lulus. Screenshot desktop/sentuh memastikan lampu dan bukaan terlihat; cek polish nanti untuk overlap sesaat notifikasi panjang dengan objektif di layar HP landscape. Regresi browser umum offline, sembilan entri kampanye dan kredit, nested-path/backup, serta cermin choir dengan dial yang salah, reload dan latch terbuka semuanya lulus. HP fisik dan durasi manusia belum diukur. Berikutnya Bab XI (robot 28,3 detik), lalu X (31,4), tanpa filler.

## Jalur rilis (21 Desember 2026)

- Bab XII: setelah penyangga gerbang lama, rumah penjaga runtuh membuat dua lintasan sungguhan yang bertemu di portcullis. Galeri utara memiliki pemanah dengan garis bidikan terkunci, pantulan parry dan kolisi tembakan pada reruntuhan; jalur selatan punya perisai, jaring, galah. Pilihan dan regu yang sudah selesai diingat saat reload/mati/backup. Kisi portcullis benar-benar tertutup sampai Kael mengambil rantai, menahan Guard dan menariknya dengan berjalan ke ratchet lantai. Berdiam diri tidak menambah tarikan; meninggalkan rantai tanpa Guard atau keluar jalur melepasnya. Tinggi kisi mengikuti tarikan, palang terkunci tersimpan, save lama setelah portcullis tetap terbuka. Duel Aled, pedangnya, pengungkapan raja dan akhir cerita tidak berubah. Kabut bilge yang sebelumnya salah muncul di koordinat bab lain sekarang terbatas pada kapal; mekanisme diberi lampu lokal dan screenshot memastikan perbedaan tertutup/terangkat. 230 tes otomatis lulus, tes fokus diulang setelah toleransi ratchet disesuaikan (termasuk dampak panah tertutup/terbuka). Simulasi XII 33,2 detik dari 24,8 (bukan durasi manusia) dan seluruh rute IV–XII tanpa kematian. Build mandiri dan browser fokus keyboard/mouse kedua jalur, kedua regu, checkpoint asli yang dibuka kembali, tarikan dan lintasan kisi, emulasi joystick sentuh + Guard lulus. Tes browser kampanye sembilan entri dan kredit, nested-path/backup, kedua penyangga lama, serta browser umum lulus berurutan. Browser umum sempat timeout seed/overshoot prompt Mira pada host lambat; pengulangan memakai clock langkah kecil untuk pendekatan Mira dan waktu startup 120 detik, tanpa perubahan gameplay. Belum mengukur durasi pemain manusia atau HP fisik. Berikutnya perluas VI lalu XI (masing-masing robot 28,3 detik), tanpa filler.

- Bab IX: jalan suplai utara diperpanjang dari titik tepung hingga penggilingan. Tembok batu memiliki bukaan utara yang benar-benar dapat dilalui; alur beku mempunyai jembatan papan di sisi selatan, dan keduanya memblokir jalur lurus serta dash. Dua regu tetap berjaga di halaman tepung dan dekat pagar suplai (perisai/batang besi, kemudian penjerat/galah). Setelah keduanya dibereskan, palang fisik harus diangkat dari dekat untuk membuka jalan ke penggilingan. Tujuh tahap dan posisi pemulihan tersimpan termasuk backup dan kematian; save lama setelah penggilingan tidak mengulangi rute, sled dan percakapan Mathis tetap. 227 tes otomatis lulus; rute robot Bab IX 32,5 detik dari 23,6 (bukan durasi manusia), seluruh kampanye IV–XII ke akhir tanpa kematian pada simulasi. Build offline, kontrol keyboard/mouse melalui kedua regu, kolisi, kedua lintasan, pemulihan checkpoint, palang, dan emulasi joystick sentuh + Guard di jembatan lulus. Screenshot memeriksa perbedaan batu bersalju, tepian air, papan dan pagar kayu. Browser umum offline, sembilan entri kampanye dan kredit, nested-path/backup, serta tes sled lama dengan reload juga lulus (batas startup lokal dinaikkan). Durasi manusia dan HP fisik belum diukur. Berikutnya perluas XII (24,8 detik pada robot) lalu VI/XI. Jangan pakai filler atau mengubah urutan pengungkapan.

- Bab II: patroli pembuka kini mempunyai pengintai sungguhan berlari menuju tanduk isyarat, dengan gerak dan knockback nyata. Pemain dapat mencegatnya dengan serangan pedang/petir; hanya jika pengintai sampai ke tanduk, tepat dua penjaga tambahan datang sekali. Jejak kuda berbelok di bahu utara celah batu yang benar-benar memutus jalan lama. Regu punggung bukit (tiga prajurit, dua pemanah) berjaga di sisi timur; turun ke prasasti sebelum dialog sumpah yang asli. Dua checkpoint baru bisa diekspor dan dipulihkan setelah mati/muat ulang; save shrine/awakened lama tidak mengulang tugas. Lingkungan dan kanopi diperbaiki agar celah, jalur, tanduk, dan pemain terlihat; tidak ada perubahan dialog, kuburan, duel atau pengungkapan cincin. 224 tes otomatis lulus, mencakup pencegatan nyata, sinyal satu kali, celah, jalur pulang dan backup. Browser fokus menggunakan kontrol untuk kedua hasil pengintai, pertarungan, reload, dan turun ke prasasti; emulasi sentuh memeriksa kolisi serta bahu utara. Kedua rute alur air lama dan duel Varric lulus lagi; build mandiri, browser umum offline, rute kampanye, kredit dan nested-path/backup juga lulus; tes alur air membuka save yang dihasilkan game di konteks file baru karena reload file:// headless tidak konsisten. Belum ada pengukuran durasi pemain manusia atau HP fisik. Berikutnya perdalam Bab IX terlebih dahulu (rute robot 23,6 detik, terpendek dari IV–XII), lalu Bab XII (24,8 detik); jangan pakai filler. Angka ini hanya pembanding robot, bukan durasi manusia.


- Bab I Eastwatch: setelah jembatan Emberfall, rute suplai berbentuk putaran nyata ke utara sebelum halaman penjaga lama. Dua kelompok tetap (masing-masing tiga prajurit dan dua pemanah) menjaga tanggul dan lapangan persediaan. Lima tembok batu rendah benar-benar memotong garis peringatan dan benturan anak panah; Kael bisa berlindung, memutari tembok, atau memantulkan tembakan terbuka. Pagar kayu miring punya kolisi fisik; Flash Step dari arah yang tepat meruntuhkan bagian yang retak, lalu pemain keluar dan turun melalui sisi timur pagar tanpa kembali ke jalur tadi. Empat tahap baru dapat diekspor dan dipulihkan setelah mati/muat ulang; save lama yang sudah masuk halaman penjaga atau menghadapi kapten tidak mengulangnya. Urutan Mira, kurir, lonceng, kapten dan pengungkapan surat tetap. 219 tes otomatis lulus, termasuk ray clipping, damage di tempat berlindung/terbuka, rute turun di peta seeded, save dan kematian. Build mandiri, kontrol keyboard/mouse melalui dua regu dan gerbang, pemulihan checkpoint, emulasi joystick + Flash Step, watchyard/gerobak/kapten lama, ward mouse/sentuh, rute kampanye dan kredit, browser umum offline, serta nested-path/backup lulus. Pada mesin ini tes ward awal kena batas startup 9 detik; versi tes dengan toleransi 90 detik dan jeda clock aman lulus tanpa perubahan gameplay. Tidak ada klaim durasi manusia; HP fisik belum diuji. Berikutnya perluas pendekatan Bab II sebelum pindah ke bab lanjut paling pendek.


- Bab III: setelah palang tol, dua bagian jalan batu lama benar-benar putus oleh pasang. Kael masuk Salt Court di utara, bertarung dan menahan Guard sambil mendorong troli muatan ke pelat pemberat yang membuka pagar. Setelah regu sisi timur selesai, Kael turun ke Dry Dock di selatan, menghadapi penjaga galah/perisai, melepas jembatan kayu, menyeberangi celah air dan membersihkan pendaratan. Empat kelompok penjaga ditempatkan terpisah; tidak ada timer atau pengulangan gelombang. Geometri tanah dan kolisi mengikuti celah air, posisi troli dan keadaan pagar/jembatan tersimpan, save lama setelah dinding tidak mengulangnya. Uji robot keenam urutan rantai berjalan tanpa teleport atau softlock (223–384 detik untuk Bab III, sekitar 36,5 detik untuk causeway pada urutan pertama). 213 tes dalam suite penuh, ditambah tes backup baru; tes checkpoint kematian dan restore, build standalone, kontrol keyboard/mouse pada keseluruhan Salt Court/Dry Dock, serta emulasi sentuh dengan Guard dan joystick bersamaan lulus. Browser umum offline, rute kampanye, kredit dan pengujian paket web di nested-path dengan ekspor/impor save juga lulus. Durasi pemain manusia dan HP fisik tetap belum terverifikasi. Berikutnya tambah ruang dan encounter substansial Bab I–II sebelum lanjut memperbesar Bab IV–XII; jangan mengembalikan filler derek/dermaga.


- Bab III gudang: lingkaran diam 20 detik dan 9 gelombang berulang diganti dua pengunci kayu yang terhubung tali ke katrol pintu air. Tebas pengunci inlet, naik melalui bukaan tangga loteng yang diperlebar, tebas pengunci di dek (serangan dari bawah tidak bisa mencapainya), lalu turun ke halaman banjir untuk menyalurkan petir ke rantai. Tiga regu ditempatkan menurut lokasi, bukan musuh identik yang muncul lagi; kemajuan pengunci/regu tersimpan dan save lama tetap kompatibel. Uji robot semua enam urutan rantai selesai tanpa teleport; rute robot 189–307 detik, lebih singkat setelah pengulangan dihapus (D1 sekitar 16 detik). Jadi target waktu manusia belum terverifikasi; langkah berikutnya perlu lokasi dan encounter autentik yang lebih besar, bukan mengembalikan timer atau gelombang salinan. 210 tes otomatis lulus, build mandiri, pengujian keyboard/mouse kedua pengunci, restore checkpoint, pertarungan dan sambar rantai; tes joystick dan tombol pedang emulasi sentuh; browser umum offline, rute kampanye, kredit, nested-path, backup dan reload lulus. Browser umum memakai batas startup 90 detik. Pengujian HP fisik belum dilakukan.

- Bab II: jalan dari prasasti menuju pelataran Varric kini terputus oleh alur air fisik. Jembatan papan utara dijaga pemanah yang bisa diparry, sedangkan lintasan batu selatan membelok di atas air. Setelah lintasan dan pengintai selesai, penjaga perisai mengadang pelataran; dua checkpoint baru dapat diekspor, dan save awakened lama tidak mengulang tugas. Urutan kuburan, duel, dan pengungkapan signet tetap. 207 tes unit lulus; build, kedua lintasan dengan keyboard Chromium offline, checkpoint pelataran, duel Varric lama, browser umum, rute kampanye sampai kredit, serta nested-path/backup/emulasi sentuh lulus. Pada mesin ini browser umum menggunakan batas startup 90 detik dan batas interlude 180 detik (pengujian saja, bukan perubahan gameplay). Durasi manusia dan HP fisik tetap belum diverifikasi.

- Bab I Eastwatch: ambush generik setelah jembatan diganti halaman penjaga dengan regu yang punya posisi tetap, lalu gerbang fisik terpisah. Pemain mendorong gerobak berbobot ke pelat untuk melonggarkan gerbang, melewati bukaan dan baru menghadapi kapten. Tiga checkpoint baru bisa diekspor; save lama dan pengungkapan surat tetap. `npm run test:eastwatch` menguji kontrol dan reload.

- Bab IV: tiga muatan bergerak melintasi dek seiring oleng kapal. Kael dapat menahan muatan dengan Guard, atau mengikatnya ketika geraknya melambat; muatan yang tidak diam dapat mendorongnya. Posisi muatan yang sudah diikat disimpan, dan urutan perjalanan menuju ruang peta dan pengakuan Danek tetap. `npm run test:rolling-cargo` menguji lintasan dan reload.

- Bab VIII: pertahanan panji tidak lagi berdasarkan 9 detik diam. Hadda membawa panji ke parit rendah dan perlindungan gerobak. Ia menurunkan panji dan berhenti kalau Kael menjauh atau lawan menghalangi jalur. Buka jalan, dampingi Hadda, lalu lanjut dari checkpoint parit bila reload. Pengakuan Hadda dan posisi beat lama tetap. `npm run test:banner` menguji pengawalan, reload dan penyelesaian encounter melalui kontrol sungguhan di Chromium offline. 201 tes otomatis lulus; durasi pemain manusia belum terverifikasi.

- Bab VII: dua saluran emas memutus lantai vault. Seberangi tulang sempit dengan Guard atau ayun trestle lebar dari tuas di sisi lain. Posisi lintasan tersimpan untuk reload; beat penyangga lama tetap bisa dilanjutkan. Pembacaan ledger dan pengakuan Corvin tidak berubah.

- Bab V: bara yang dibawa dari pondok bisa padam di pelana terbuka. Guard melindunginya; jalur di balik tembok lebih panjang tapi terlindung. Kalau padam, nyalakan lagi di tungku di tengah rute tanpa mengulang encounter. Penyalaan suar dan dialog Sabin tidak dipindah. `npm run test:embers` menguji mekanik dan checkpoint di Chromium offline.

- Bab XII: penahanan Gerbang Barat tidak lagi ditentukan timer. Pasang dua penyangga untuk menahan gerbang tetap terbuka sambil menangani penjaga. Penyangga bisa dipasang dalam urutan mana saja, kondisi tiap penyangga tersimpan, dan setelah keduanya terkunci batu berhenti berjatuhan. Duel Aled dan ketukan di pintu raja tidak berubah. `npm run test:gate-braces` memeriksa penyangga dan reload di Chromium offline.

- Bab VI: dua cermin di tangga paduan suara benar-benar membelokkan cahaya ke relung berbeda. Sejajarkan kedua cermin supaya sinar menunjukkan kait pintu, lalu buka pintunya. Arah cermin disimpan dan checkpoint sirkuit lama dimigrasikan. `npm run test:relay` memeriksa lintasan cahaya, tombol interaksi dan reload checkpoint di Chromium offline.

- Bab XI: lorong gubernur sekarang punya tiga celah di bawah tenda kain, bergantian sisi jalan. Lampu menunjukkan batas yang sungguh menghalangi Kael; keluar dari jalur terang tidak membutuhkan damage, pertempuran, atau menunggu. Selesaikan ketiga lintasan untuk mencapai checkpoint perintah asli. Save layout 2 lama tetap masuk di lorong yang sama. `npm run test:awnings` memeriksa lintasan di Chromium offline; bukan pengukuran durasi manusia.

- Bab X: di jalan Brask, kaitkan palang capstan dan berjalan searah jarum jam mengikuti pijakan kuningan. Putaran mengangkat kisi dengan roda bergerigi; berdiri diam, memotong lewat tengah, atau berjalan terbalik tidak mengangkatnya. Pemeriksaan mesin menguji ketiga kondisi tersebut. `npm run test:capstan` memakai keyboard di Chromium offline dan memuat ulang checkpoint setelahnya; layout 2 dan urutan cerita tetap. Ini bukan verifikasi durasi bermain manusia.

- Bab IX: membawa persediaan bukan lagi prompt tunggal. Kaitkan kereta gandum, lewati pagar penahan angin dan dinding batu, lalu bongkar muatan di pelataran. Angin menggeser kereta di jalur terbuka; Guard menstabilkannya. Dua titik berlindung menjadi checkpoint, dan save layout 2 lama tetap bisa dilanjutkan. `npm run test:grain` memakai kontrol sungguhan untuk menarik kereta serta menguji simpan/muat. Rute bot lengkap tetap jauh di bawah target durasi manusia.


- Bab III: membuka pintu air kini mengirim gelombang balik ke arah dermaga. Batas alur ditandai sebelum buih tiba; Guard menahan dorongan, dash atau sisi alur menghindarinya, dan gelombang juga menyapu penjaga di air. Ini menggantikan rombongan pertama di jalur pulang, bukan menambah musuh. Save lama dan rute ke kapal Ilse tetap bisa dipakai. `npm run test:backwash` menguji tanda dan Guard di build offline.
- Bab I: pertahanan lonceng memakai pemanah sungguhan yang menandai jalur tembakan tetap. Pemanah dapat diserbu, tembakannya bisa dihindari, atau dikembalikan dengan parry; pantulan di dalam lingkaran mempercepat pengisian ward. Jumlah lawan turun dari 10 ke 8, checkpoint dan rangkaian cerita tetap. `npm run test:ward` memeriksa telegraf dan pantulan di build offline. Ini perubahan mekanik, bukan bukti durasi 15 menit.


- Bab II: setelah setengah nyawa, Varric menambahkan tebasan terarah, bukan sekadar mempercepat serangan lama. Jalur dikunci sebelum serangan, bisa disilang dengan dash atau diparry, dan bentuk yang dirender sesuai batas damage. Duel, dialog menyerah, dan checkpoint lama tidak diubah. `npm run test:varric` menguji fase ini dari save lama di build offline Chromium. Perubahan ini memperdalam duel, belum memenuhi target durasi Bab II.

- [Release checklist](docs/RELEASE_CHECKLIST.md) memisahkan RC yang bisa diuji dari rilis final. Jangan ubah nama paket menjadi final sebelum bukti playtest dan target durasi terpenuhi. Tidak ada publikasi.
- Bab IV–XII diperluas tanpa mengubah urutan wahyu bible. Satu arsiran perjalanan kini punya beberapa ruang/landmark, mekanik titik interaksi yang tersimpan, rute tanpa senjata, escort, serangan lingkungan dan duel Aled yang bisa diparry. Versi layout baru memigrasikan checkpoint dari ekspor sebelumnya.
- Menu Journey bisa ekspor/impor save dengan konfirmasi sebelum mengganti checkpoint. Pencatat waktu aktif menghitung langkah simulasi dengan input tertahan (termasuk Guard tanpa gerakan), tidak menghitung dialog, pause, dan menunggu tanpa input. Gunakan sebagai catatan tambahan saja, bukan bukti durasi manusia. Opsi pindah instalasi tidak bergantung pada browser mempertahankan storage `file://`. Paket hosting dan offline terpisah, dengan font lokal dan atribusi; rilis ini memakai audio sintetis.
- [Runner kampanye](scripts/campaign-runner.mjs) bisa mengulang jalur Bab IV–XII dengan pergerakan dan damage nyata tanpa teleport atau penghapusan musuh. Ini verifikasi alur, **bukan** durasi manusia. Untuk iterasi berikutnya, Bab I–III tetap perlu jalur yang lebih dalam dan data durasi; setelah itu lanjut revisi per bab pada bagian IV–XII yang baru. Utamakan set piece, bukan memperpanjang perjalanan atau menambah musuh identik.

## Status serah terima

- Pemilik mengganti urutan kerja: lanjut langsung ke Bab XII tanpa menunggu playtest di tengah. Lihat [DECISIONS.md](DECISIONS.md). Tidak ada keputusan release publik atau perubahan izin audio.
- Pipeline Bab I–III dan Bread Before Midnight dipertahankan. Pintu masuk Bab II → III memainkan memori Varric sekali. Bab III → IV menyambung dari perahu Ilse; simpanan Ironhold yang sudah tamat bisa lanjut di tangga penyeberangan.
- [Beat sheet lanjutan](docs/CAMPAIGN_4_12.md) dan implementasi awal Bab IV–XII sudah tersambung sampai pintu raja, memori terakhir, dan kredit. Sembilan lokasi punya palet/lingkungan sendiri, memakai ulang sprite yang ada. Termasuk cuaca, beberapa keluarga musuh, bagian tanpa senjata, tugas bertahan, dan checkpoint per objektif. Belum setara polish produksi Bab I–III atau paket rilis.
- Draf penanaman ulang Bab I, jumlah gelombang Bab III dan pilihan subtitle tetap untuk tinjauan pemilik. Tidak diubah dalam milestone lanjutan ini.

## Verifikasi milestone kampanye

- `npm test`: 165 lulus, termasuk simulasi kerusakan mesin nyata untuk semua pertempuran lanjutan, checkpoint/mati, mode tanpa senjata dan urutan sampai kredit.
- `npm run build`: lulus, termasuk HTML mandiri. `npm run test:campaign`: Chromium offline memuat kesembilan bab, memeriksa kontrol ponsel di Bab XI, menyimpan/memuat checkpoint Bab IV, dan membuka kredit akhir. Screenshot adegan awal diperiksa pada Bab IV, VI, XI dan XII; bukan verifikasi visual setiap pertarungan.
- Robot tidak mengukur waktu manusia. Target 15 menit main murni per bab belum terverifikasi atau tercapai hanya karena alurnya tersambung. Berikutnya perdalam encounter dan layout yang terlalu pendek, uji dari awal ke akhir di perangkat nyata, lalu ulangi polish aset dan audio sebelum rilis.

## Yang sudah bisa dimainkan

- **Bab 1, The King's Road** dan **Bab 2, The Broken Oath:** revisi naratif lengkap. Penanaman ulang dari bible bagian 9 sudah dipasang (naskah draf, menunggu tinjauan pemilik): kurir melihat dua pedang Kael, Kael bisa menaruh pedang Odile di pintu rumah roti setelah Bab 1 (`swordLeft`, pedang tergambar di pintu yang tertutup), sosok di jendela cottage berkapur dekat sumur menutup daun jendela saat Kael pertama lewat (`shutterClosed`), dan baris terakhir Mira *"Everyone in Emberfall knows which doors to knock on."*
- **Selingan 1, Bread Before Midnight:** dimainkan sebagai Odile, kini tiga gang dengan bayangan, satu patroli lentera per gang, dan barisan pasukan yang harus ditunggu di persimpangan pasar sebelum momen Kael. Gang kedua dan ketiga punya muka jalan sendiri (tukang tong, pembuat lilin). Robot 65 sampai 98 detik.
- **Bab 3, The Ferryman's Price:** dari jalan pesisir Eastwatch sampai lanjut ke memori Ilse, lalu Bab IV. Semua aset final terpasang: Tarshield, Rodbearer dengan batang besi, dan Crossbowman di atap pos tol, loteng, gantry, dek kapal dan bibir kolam. Lockkeeper fase 3 memecahkan perisainya (0,8 detik tak bisa diserang) lalu memakai serangan putar; pukulan berat di fase 2 kini berhenti di awal fase 3. Palang tol, papan titian dan pintu air berubah gambar sesuai kemajuan tugas. Prompt dinding peringatan menampilkan nama yang dibaca. Tepi halaman pelabuhan kini mengikuti diagonal peta.
- **Audio:** `src/audio.js` memutar berkas dari `public/audio/bgm/` dan `public/audio/sfx/` (nama di `docs/AUDIO.md`) dengan crossfade, juga saat game dibuka sebagai berkas lokal (`file://`, lewat elemen audio biasa). Berkas yang belum ada memakai suara sintetis.
- **Kredit:** menu Esc `Credits`, teks dari `docs/CREDITS.md`.

Kunci simpanan `ashen-v1` (semua opsional, simpanan lama tetap jalan): `area`, `ironholdStage`, `chainsCut`, tugas Ironhold, `interludes`, `interludePending`, `bakehouseRevisited`, `swordLeft`, `shutterClosed`.

## Baseline Bab I–III sebelum penyambungan kampanye

- `npm test`: 159 tes lulus, termasuk pemain robot Bab 3 dan Selingan 1.
- `npm run build`: berhasil. `npm run test:browser`: lulus berulang kali, termasuk audio lewat `file://` dengan berkas MP3 sunyi.
- `npm run perf` (alat baru, Chromium tanpa GPU, jadi angka relatif): setelah cache cahaya dan kilat pukulan, lalu cache goyangan pohon dan sorot cahaya: pada simulasi CPU 4x lebih lambat, Emberfall 19 ke 34 fps, Hutan 12 ke 20 fps, pasang air dan Lockkeeper sekitar 25 fps. Di laptop normal semua area sekitar 60 fps. Tanah Ironhold kini dipotong 512 px dan dilukis saat pertama terlihat: 3 sampai 9 MB per lokasi (sebelumnya 31,5 MB sekaligus). Hasil ada di `/tmp/ashen-perf-*.json` saat dijalankan.
- Pekerjaan worker yang selesai saat worker lain masih mengedit diuji di salinan repo bersih (`git worktree`) sebelum di-commit.

## Masalah yang diketahui

1. **Derek (5) dan dermaga (6) masih banyak gelombang mirip.** Gudang kini punya tiga regu di lokasi berbeda dan pengunci fisik. Jangan kurangi lagi durasi tanpa mengganti pengulangan dengan ruang dan tindakan baru yang bermakna.
2. **Hutan masih area terberat** di laptop lemah (sekitar 20 fps pada simulasi CPU 4x). Diukur tanpa GPU; perlu dicek di perangkat sungguhan.
3. Di Selingan 1, cahaya lampu jalan di x 550 (gang 2 dan 3) masih menyentuh 24 px tepi kiri ceruk ketiga. Bersembunyi tetap berfungsi.
4. Belum ada manusia yang menamatkan Bab 3. Rasio waktu robot ke manusia belum diketahui. Pertarungan Lockkeeper fase 3 baru dites robot dan lewat halaman uji.
5. Naskah penanaman ulang Bab 1 adalah draf koordinator; pemilik belum meninjau.

## Lanjut dari sini

1. Mainkan build dari awal tanpa skip checkpoint. Ukur waktu aktif tiap bab secara terpisah dari dialog; target belum dianggap lulus.
2. Uji Bab IV–XII lewat pertarungan dan selingan lengkap, dengan kontrol sentuh dan di perangkat nyata. Perdalam tempat, encounter dan variasi suara dari temuan konkret; jangan mengulang gelombang semata untuk menaikkan durasi.
3. Tinjau naskah penanaman ulang Bab I dan jumlah gelombang Bab III. Jangan diam-diam mengubah wording, lore, atau asset licensing.
4. Tambahkan aset musik dan efek suara pemilik sesuai [docs/AUDIO.md](docs/AUDIO.md). Siapkan paket rilis gratis tanpa menerbitkannya sebelum diminta.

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
| Bab IV–XII | `src/campaignData.js`, `src/campaign.js`, `src/campaignScene.js`; checkpoint opsional `campaign` di `ashen-v1` |
| Presentasi | `src/scene.js`, `src/guidance.js`, `src/portal.js`, `src/travel.js` |
| Progres | `src/main.js`: dialog, perpindahan area, simpanan `ashen-v1`. Pertahankan simpanan lama. |

Cara kerja agen ada di `AGENTS.md`: Kiro (Claude Sonnet 5.5) untuk aset dan pekerjaan yang butuh penilaian, Agy (Gemini Helium) untuk pekerjaan berat yang sudah berspesifikasi. Selalu cek berkas di disk dan jalankan tes sendiri sebelum mempercayai laporan worker; pernah ada laporan yang salah, dan pernah ada tes regresi yang ikut terhapus saat peta diubah.

Jika mengubah alur, periksa objektif, panah, kematian, pemuatan ulang, perpindahan area, dan replay. Jalankan `npm test`, `npm run build`, lalu `npm run test:browser`.
