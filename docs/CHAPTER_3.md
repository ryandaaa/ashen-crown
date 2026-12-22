# Bab 3 — The Ferryman's Price, dan Selingan 1 — Bread Before Midnight

Beat sheet untuk bab percontohan. Kiro (kode) dan Claude (aset) bisa mengerjakan dari dokumen ini tanpa menebak cerita.

Patokan cerita ada di [WEST_GATE_NIGHT.md](WEST_GATE_NIGHT.md), dan angka cuaca di [WEATHER_POWER.md](WEATHER_POWER.md). Semua teks dalam game memakai bahasa Inggris. Status: usulan siap dikerjakan, menunggu lampu hijau pemilik.

## Yang harus dibuktikan bab ini

Bab ini cetakan untuk sembilan bab berikutnya. Kalau tiga hal ini berhasil, polanya dipakai terus:

1. Satu bab berisi minimal 15 menit main murni tanpa dialog, dan tetap terasa padat. Ditambah dialog, totalnya sekitar 25 menit.
2. Selingan dengan tokoh lemah tetap seru dan tidak merusak gaya santai.
3. Cuaca dan air membuat pertarungan terasa beda tanpa grinding.

## Ringkasan

Kael mengikuti jejak kapal raja ke Ironhold, benteng pelabuhan di ujung jalan batu yang tergenang saat pasang. Di alun-alun pelabuhan, ia menemukan dinding peringatan bertuliskan nama kedua belas anak buahnya sebagai martir raja, dan namanya sendiri dengan cat baru.

Tukang perahu yang mengenali cincin Varric ternyata Ilse Kordo, salah satu dari dua belas. Dari Ilse, Kael tahu kedua belas orang itu masih hidup, dan mayat yang ia kubur adalah penjaga kota yang gugur di sampingnya.

Untuk mengejar kapal raja, Kael harus memutus tiga rantai yang menahan pintu air laut, lalu mengalahkan penjaganya. Setiap rantai yang putus membuat air pasang naik satu tahap dan pelan-pelan menenggelamkan pelabuhan bawah. Setelah pintu air terbuka, Kael berlari kembali ke dermaga Ilse lewat pelabuhan yang sudah banjir. Di sana hampir semua musuh berdiri di air, jadi ini saat petir Kael paling berpesta. Bab ditutup di perahu Ilse, mendayung ke kapal raja di bawah badai yang datang.

## Masuk dan keluar

- **Masuk.** Setelah Bab 2 selesai dan Kael kembali ke Eastwatch, penanda di jalan pesisir utara Eastwatch memunculkan prompt `F · Take the coast road to Ironhold`. Pakai transisi perjalanan seperti di `src/travel.js`, bukan pusaran portal. Portal tetap khusus untuk Whispering Woods.
- **Keluar.** Bab selesai di perahu, lalu muncul kartu judul `Chapter IV · The One Ship`. Bab 4 belum dibuat, jadi untuk sekarang pemain kembali ke Ironhold, dan Esc menu menawarkan `Replay The Ferryman's Price`.
- **Simpanan lama.** Simpanan yang sudah menamatkan Bab 2 langsung melihat penanda jalan pesisir. Simpanan yang belum menamatkan Bab 2 tidak berubah sama sekali.

## Peta Ironhold

Peta memanjang dari barat ke timur, sama seperti dua area sekarang.

1. **Jalan batu.** Jalan sempit di atas pasir basah, dengan genangan di kiri dan kanan. Ujung barat menyambung ke jalan pesisir.
2. **Alun-alun pelabuhan.** Dinding peringatan, papan pengumuman, satu pintu berkapur, dan lilin-lilin di tanah.
3. **Rumah penyeberangan.** Rumah kayu kecil di dermaga, tempat Ilse.
4. **Pelabuhan bawah.** Bagian terendah, jadi yang pertama tenggelam saat pasang naik. Semi-terbuka, dengan tiga tempat rantai yang bebas dikunjungi dalam urutan apa pun:
   - **Gudang.** Lorong sempit di antara peti.
   - **Lapangan derek.** Derek pelabuhan dengan jembatan gantry yang bisa dinaiki.
   - **Dermaga timur.** Tempat sersan Guard berjaga.
5. **Ruang pintu air dan menara kunci.** Kolam batu besar dengan dua pintu kayu raksasa, jalan setapak, dan platform tergantung rantai.
6. **Tangga penyeberangan.** Tempat Ilse menunggu dengan perahu setelah pintu air terbuka, di samping rumah penyeberangan. Dari sini siluet kapal raja dengan tiga lentera di buritan terlihat di kejauhan.

Langit: Baseline dengan gerimis. Air pasang naik dalam tiga tahap, satu tahap setiap kali satu rantai putus, bukan mengikuti jam. **Tidak ada batas waktu yang bisa membuat pemain gagal.**

## Alur menit per menit

"Main" berarti waktu bergerak dan bertarung untuk pemain yang men-skip dialog. "Dialog" berarti waktu membaca dan momen tenang. Target pemilik: kolom Main minimal 15 menit.

| # | Segmen | Main | Dialog | Yang dilakukan pemain | Objektif di HUD | Checkpoint |
| --- | --- | --- | --- | --- | --- | --- |
| A | Jalan batu | 2 | 0,5 | Berjalan di jalan batu saat surut. Dua patroli kecil, masing-masing tiga loyalis di genangan. Satu Q mengenai satu musuh, dan listriknya menjalar ke semua di genangan yang sama. Notifikasi: `Water carries the lightning.` | `Cross the causeway to Ironhold` | Awal bab |
| B | Dinding peringatan | 0,5 | 3 | Momen tenang. Membaca tiga belas nama di dinding, opsional tetapi diarahkan. Pintu berkapur di sebelahnya tanpa komentar. Papan pengumuman opsional. | `Find the ferryman` | — |
| C | Rumah penyeberangan | 0,5 | 2,5 | Bicara dengan si tukang perahu. Menunjukkan cincin. Prompt `F · Look at her hands`. Kebenaran terbuka. | `Cut the three chains on the sea-lock` | Rumah penyeberangan |
| D1 | Gudang | 2 | — | Lorong sempit di antara peti. Loyalis dan Netter dalam dua dorongan. Putus rantai dengan Q atau tiga pukulan. | sama, dengan hitungan `0/3` | Setiap rantai putus |
| D2 | Lapangan derek | 2,5 | — | Hookman di lapangan terbuka. Kael naik gantry derek dan menyambar rantai derek. Seluruh lapangan di bawahnya tersetrum, berapa pun tinggi airnya. Gelombang susulan tiga loyalis. | sama | Setiap rantai putus |
| D3 | Dermaga timur | 2 | — | Duel kecil melawan Guard Sergeant ditambah tiga loyalis. | sama | Setiap rantai putus |
| E | Ruang pintu air | 4 | 0,5 | Duel boss melawan The Lockkeeper dalam tiga fase. | `Defeat the Lockkeeper` | Pintu ruang kunci |
| F | Lari pulang | 2 | — | Alarm berbunyi. Kael kembali ke tangga penyeberangan lewat pelabuhan yang banjir di tahap 3. Tiga kelompok loyalis, hampir semua berdiri di air. | `Get back to the ferry steps` | Menara kunci |
| G | Perahu | — | 2,5 | Kael naik perahu. Dialog sambil mendayung, tanpa kontrol berjalan, hanya `Continue`. Badai datang, dan pedang Kael makin berpercik. | — | Bab selesai |

Perkiraan untuk pemain pertama kali:
- **Main murni sekitar 15,5 menit.**
- Dialog dan momen tenang sekitar 9 menit.
- Total sekitar 24 menit.

Angka ini harus diukur ulang setelah bab jadi. Uji robot pertama menunjukkan versi awal jauh di bawah target; lihat [Skala naik](#skala-naik-revisi-19-desember-2026).

Urutan D1, D2, dan D3 bebas. Air naik setelah rantai pertama, kedua, dan ketiga putus, apa pun urutannya. Akibatnya, rantai terakhir selalu dilawan di air paling tinggi, saat petir paling kuat.

## Musuh baru

Semua loyalis memakai warna Royal Guard, sama seperti pasukan di jembatan Bab 1. Pakai ulang sprite itu dengan aksesori berbeda.

| Musuh | HP | Perilaku | Cara melawan |
| --- | --- | --- | --- |
| Loyalis biasa | 2 | Sama seperti musuh sekarang. Berusaha menjauhi genangan. | Pedang atau petir |
| Netter | 2 | Melempar jaring dari jarak 160. Kael yang kena jaring melambat 50% selama 1,5 detik. | Dash langsung memutus jaring. Petir ke Netter yang basah menjalar. |
| Hookman | 3 | Galah berkait. Setelah ancang-ancang 0,7 detik, ia menarik Kael 80 unit ke arahnya. | Parry tepat waktu mematahkan galahnya dan membuatnya terhuyung 2 detik. Serangan dari belakang langsung kena. |
| Guard Sergeant | 6 | Elite yang memakai jurus Royal Guard milik Kael. Saat menahan guard tinggi, serangan frontal tertahan. Ia mem-parry pukulan ketiga dari combo Kael. | Petir dari atas tidak bisa ditahan. Serangan dari belakang langsung kena. Jangan pakai combo penuh: dua pukulan, mundur, lalu ulangi. |

Komposisi per tempat:
- **Jalan batu (A):** dua patroli, masing-masing 3 loyalis.
- **Gudang (D1):** 3 loyalis dan 1 Netter, lalu 2 loyalis dan 1 Netter.
- **Lapangan derek (D2):** 4 loyalis dan 2 Hookman. Setelah rantai derek disambar, 3 loyalis susulan.
- **Dermaga timur (D3):** Guard Sergeant dan 3 loyalis.
- **Lari pulang (F):** tiga kelompok berisi 4 loyalis. Satu kelompok membawa 1 Hookman.

Rantai derek di D2 memakai aturan logam di [WEATHER_POWER.md](WEATHER_POWER.md), dengan radius sebesar lapangan derek. Hanya bisa sekali.

## Boss — The Lockkeeper

Perwira loyalis penjaga pintu air. Ia memakai perisai dengan aturan yang sama seperti kapten Bab 1 (`src/warden.js`): tiga pukulan frontal, serangan dari belakang, parry tepat waktu, atau petir akan membuka perisainya. HP 14.

| Fase | Kondisi ruang | Perilaku boss | Celah untuk Kael |
| --- | --- | --- | --- |
| 1 (HP 14–10) | Kolam kering | Menyerang dengan galah berkait seperti Hookman, tetapi lebih cepat. Dua Netter di jalan setapak. | Parry kaitan, lalu pukul. |
| 2 (HP 9–5) | Ia membanjiri kolam. Air setinggi lutut. | Naik ke platform yang tergantung rantai dan melempar jaring dari atas. | Q atau E ke rantai platform. Rantai menyetrum dan platform jatuh ke air, dan semua yang di air tersambar. Ia sendiri yang membanjiri ruangan, dan itu jadi kesalahannya. |
| 3 (HP 4–0) | Pintu dalam terbuka setengah. Arus mendorong pelan ke timur. | Bertarung di lantai basah dengan perisai patah. Serangan putar besar dengan lingkaran bahaya, seperti Varric. | Dash melawan arus, lalu serang. Status basah membuat petir +1 damage. |

Setelah kalah, ia tidak mati. Ia terduduk di air, dan Kael membuka pintu luar lewat engkol di menara. Lonceng alarm Ironhold berbunyi, dan segmen F dimulai.

## Skala naik (revisi 19 Desember 2026)

Versi pertama Bab 3 sudah bisa dimainkan, tetapi pemain robot di `test/ironhold-playthrough.test.js` menamatkannya dalam sekitar 45 detik, dan Selingan 1 dalam sekitar 22 detik. Penyebabnya:
- Musuh 2 HP mati oleh satu sambaran, dan Storm menyapu satu kelompok sekaligus.
- Jarak antar-titik pendek.
- Tiap lokasi hanya berisi satu atau dua dorongan musuh.

Keputusan pemilik: musuh biasa tetap 2 HP. Durasi ditambah lewat musuh jenis baru, gelombang yang lebih padat, dan tugas bertahan. Bagian ini menggantikan komposisi di "Musuh baru" dan menambah tugas di tiap lokasi. Alur cerita, dialog, dan urutan tahap tidak berubah.

### Patokan waktu

Robot bergerak dan membidik sempurna, jadi waktunya bukan waktu manusia. Sampai pemilik selesai mengukur, patokan sementaranya adalah **robot minimal 4 menit untuk Bab 3**, kira-kira setara 15 menit pemain pertama kali. Setelah pemilik main, rasio robot ke manusia diganti dengan angka nyata dan target robot disesuaikan.

### Tiga musuh baru

Ketiganya memakai warna Royal Guard. Masing-masing memaksa cara lawan yang berbeda, jadi Storm tidak lagi menyelesaikan semua masalah.

| Musuh | HP | Perilaku | Cara melawan |
| --- | --- | --- | --- |
| Tarshield | 3 | Perisai besar berlapis ter. Dari depan, pedang dan petir tertahan; petir hanya memercik. Berjalan pelan. Hantaman perisai dengan ancang-ancang 0,8 detik mendorong Kael 60 unit. | Serang dari belakang. Q (Thunder Strike) membuat perisainya terlempar ke samping selama 2 detik. Parry hantaman membuatnya terhuyung 1,5 detik. |
| Rodbearer | 2 | Menancapkan batang besi selama 1,2 detik. Batang yang berdiri menarik semua petir Kael (Q, E, R) dalam radius 150: sambaran mengenai batang, bukan musuh. Kalau Rodbearer masih hidup, ia menancapkan batang baru 6 detik setelah batang lama hilang. | Bunuh Rodbearer dengan pedang. Batang punya 3 HP dari pedang. Setelah menyerap tiga sambaran, batang melepas muatan sekali dengan aturan logam (radius 90, damage 2), jadi pemain bisa memancing musuh mendekat lalu meledakkannya. |
| Crossbowman | 2 | Berdiri di tempat tinggi (loteng, gantry, geladak kapal) yang hanya bisa dicapai lewat tangga. Menembak tiap 3 detik dengan garis peringatan di tanah 0,7 detik sebelumnya, seperti tanda panah di Bab 1. | Naik tangga lalu pukul, atau E dari bawah kalau tidak ada batang Rodbearer di dekatnya. Garis peringatannya bisa dihindari dengan dash. |

Aturan bersama:
- Tidak ada meteran HUD baru. Kemunculan pertama tiap musuh baru memberi satu notifikasi singkat: `Tar turns the lightning.`, `The rod drinks the lightning.`, dan `Crossbows on the gantry.`
- Wet status tetap berlaku. Tarshield yang basah tetap kebal petir dari depan.
- Guard Sergeant tetap seperti sebelumnya.

### Revisi pelataran derek (22 Desember 2026)

D2 mengganti gelombang tambahan dan timer putar winch dengan dua jalur tali derek. Regu di pintu masuk, penjaga gantry (termasuk dua pemanah di tempat tinggi), dan regu di bawah kait merupakan tiga kelompok berbeda. Setelah regu masuk dikalahkan, ambil salah satu ujung tali dengan F, lalu berjalan dengan Guard mengikuti jalurnya sampai cleat. Diam tidak menggerakkan tali, dan keluar dari jalur atau berjalan tanpa Guard melepaskannya. Tali barat ditarik ke utara, tali timur ke selatan; keduanya boleh diselesaikan dalam urutan mana pun, dengan regu gantry di antaranya. Setelah kedua tali terikat, kait logam bisa disambar satu kali seperti sebelumnya. Pendaratan terakhir harus dibersihkan untuk membuka rantai. Selesainya kelompok, ikatan dan muatan logam yang telah dipakai tercatat di checkpoint/backup; tali yang baru dipegang tetapi belum terikat dikembalikan ke awal ketika pemain mati atau reload. Di D3, tiga kelompok tetap di tepi dermaga, penjaga gangplank, dan penutup jalur kapal menggantikan enam gelombang salinan; fase yang bersih tersimpan sehingga mati tidak mengulang seluruh dermaga. Sebelum papan titian turun, D3 kini memiliki pelataran muat utara: dua jalur yang berbeda mengelilingi tumpukan peti dengan kolisi di koordinat render. Dua pemanah memiliki garis tembak terpotong oleh peti, dua penjaga darat mengejar. Engkol winch terlihat pada rak, dapat diambil setelah regu dikalahkan dan dibawa ke winch. Papan titian turun dengan memasang engkol, bukan tahan F tiga detik. Selesainya regu dan engkol dibawa disimpan; save lama dengan titian turun tetap bisa dimainkan. Rantai D3 hanya dapat dipotong dari geladak seperti semula. Enam urutan rantai dan tiga tahap pasang tetap berlaku. Target waktu manusia belum terukur.

### Revisi jalan masuk setelah pos tol (21 Desember 2026)

Jalan batu lama diputus dua celah pasang. Setelah palang tol terbuka, Kael masuk ke pelataran garam di utara, dengan peti dan pos penjagaan di dua sisi pagar. Tahan Guard sambil mendorong troli garam ke pelat pemberat untuk mengangkat gerbang. Setelah penjaga di sisi timur pagar selesai, turuni jalan ke dry dock di selatan; tangani pasukan berkait dan perisai, lepaskan jembatan kayu, seberangi celah air dan hadapi patroli di pendaratan. Jembatan yang belum dilepas memang tidak dapat dilewati, bukan jalan yang tertutup oleh timer. Empat kelompok punya posisi dan komposisi sendiri. Checkpoint menyimpan posisi troli, bagian yang sudah dilalui, dan keadaan jembatan. Save yang telah mencapai dinding peringatan tetap melewati bagian baru ini. Tidak ada perubahan dialog atau urutan pertemuan Ilse.

### Revisi gudang D1 (21 Desember 2026, implementasi)

Lingkaran 20 detik dan enam gelombang susulan berulang diganti dengan dua pengunci kayu yang tersambung tali pada katrol pintu air. Inlet dijaga patroli dan Netter. Potong pengunci inlet dengan pedang, dekati tangga loteng berisi pemanah dan Rodbearer, naik ke dek dan potong pengunci kedua pada elevasi yang benar. Air mengalir tanpa menunggu timer. Turun untuk melawan penjaga perisai dan Hookman di halaman; sambarkan petir ke jangkar rantai. Ketiga posisi penjagaan punya komposisi berbeda. Pengunci, kelompok yang selesai, dan keadaan air tersimpan; checkpoint loteng kembali ke kaki tangga yang aman. Save lama dengan sluice terbuka tidak dipaksa mengulang pekerjaan. Tidak ada perubahan dialog.

Perubahan ini mengurangi pengulangan, bukan menambah waktu palsu. Rute robot gudang lebih singkat, sehingga durasi Bab III harus ditambah melalui lokasi/encounter baru yang bermakna, bukan kembali ke gelombang identik atau timer. Target 15 menit pemain manusia tetap terbuka.

### Tugas di tiap lokasi rantai (rencana skala naik asli; D1 diganti revisi di atas)

Rantai tidak lagi putus hanya dengan satu Q. Tiap lokasi punya tugas pendek, dan musuh datang selama tugas itu berjalan. Tidak ada batas waktu yang bisa membuat gagal: kalau Kael mati, ia kembali ke checkpoint dan tugas yang sudah selesai tetap selesai.

| Lokasi | Tugas | Gelombang musuh |
| --- | --- | --- |
| A, jalan batu (dua kali lebih panjang) | Pos tol di tengah jalan: buka palang dengan engkol, tahan `F` 3 detik dua kali. | Patroli 1: 3 loyalis. Patroli 2: 2 loyalis dan 1 Tarshield (pengenalan). Pos tol: 2 Crossbowman di atas pos dan 3 loyalis. |
| D1, gudang | Tebas pengunci inlet dan pengunci loteng, turun dan sambar genangan. | Inlet: loyalis dan Netter. Loteng: Crossbowman dan Rodbearer. Halaman banjir: Tarshield, Hookman dan loyalis. |
| D2, lapangan derek | Putar derek supaya kaitnya tergantung di atas rantai (tahan `F` di dua engkol), lalu naik gantry dan sambar rantai derek. Kejutan listrik derek tetap terjadi sekali, berapa pun tinggi airnya. | 1: 4 loyalis dan 2 Hookman. Susulan setelah sambaran derek: 3 loyalis dan 1 Tarshield. 3: 2 Rodbearer dan 2 Crossbowman di gantry. |
| D3, dermaga timur | Rantai terkait ke kapal tambat. Bersihkan tepi dermaga, pilih pendekatan ke pelataran muat di utara, ambil engkol yang dilepas dari winch, pasang di gangplank, lalu naik geladak dan putus rantai. | 1: Guard Sergeant, 2 Tarshield, 2 loyalis. Pelataran muat: 2 Crossbowman dengan garis tembak tertahan peti, Netter, Tarshield. 2: 2 Crossbowman di geladak dan Rodbearer. 3: regu penutup jalur. |

### Boss dan lari pulang

- **The Lockkeeper:** HP tetap 14 dan perpindahan fase tetap di HP 9 dan 4. Fase 1 ditambah 1 Rodbearer di jalan setapak, yang harus dibunuh dulu supaya petir mengenai boss. Fase 2 ditambah 2 Crossbowman di rim kolam.
- **Lari pulang (F):** empat kelompok, bukan tiga. Satu kelompok berisi 1 Tarshield, satu kelompok berisi 2 Crossbowman di atap gudang, dan dua kelompok lain seperti sebelumnya. Jalur pulang melewati gudang yang sudah banjir, bukan jalan lurus.

### Peta

- Jalan batu dua kali lebih panjang, dengan pos tol di tengah.
- Pelabuhan bawah sekitar 1,5 kali lebih luas, supaya ketiga lokasi rantai terasa sebagai tempat yang berbeda.
- Gudang punya loteng, gantry derek punya dua tangga, dan kapal tambat di dermaga timur bisa dinaiki.
- Panah emas tetap menunjuk tujuan berikutnya.

### Selingan 1

Selingan tetap jeda santai, dengan target sekitar 3 menit main. Jalan kota diperpanjang menjadi tiga gang dengan bayangan, dan tiap gang berisi satu patroli. Patrolinya tetap paling banyak empat, jadi roti tidak pernah habis. Tambah satu momen kerumunan di persimpangan pasar: Odile harus menunggu barisan pasukan lewat. Tidak ada aturan gagal baru.

### Urutan pengerjaan skala naik

1. Agy memperbaiki 5 bug dari uji robot pertama, yang ditandai `todo` di `test/ironhold-playthrough.test.js`.
2. Agy membuat Tarshield, Rodbearer, dan Crossbowman di `src/harbor.js` beserta tes unitnya.
3. Kiro menggambar ketiga musuh dan bangunan tambahan (pos tol, loteng, tangga, kapal tambat, papan titian).
4. Agy memperluas peta dan menambah tugas lokasi di `src/ironhold.js`, lalu memperbarui pemain robot.
5. Robot membuktikan akses enam urutan, bukan target durasi. Target manusia 15 menit aktif per bab tanpa dialog, tanpa memperbanyak gelombang salinan, HP, bahkan waktu tunggu.
6. Pemilik main dan mengukur waktu.

## Naskah dialog

Nama penutur seperti yang tampil di layar.

### A. Jalan batu

- Loyalist: `Halt! Causeway's closed by order of the Crown.`
- Kael: `Whose crown?`
- (notifikasi setelah sambaran pertama di genangan) `Water carries the lightning.`

### B. Dinding peringatan

Judul dinding, terbaca saat mendekat: `THE KING'S MARTYRS · THEY HELD THE WEST GATE`

Tiap nama interaksi `F · Read the name`. Kael mengucapkan satu baris:

| Nama di dinding | Kael |
| --- | --- |
| Odile Brannoc | `Odile. "Bread first," she'd say, even with arrows in the wall.` |
| Lord Varric | `Varric. The stone is wrong about him.` |
| Ilse Kordo | `Ilse. Could row a barge through a keyhole.` |
| Danek Osk | `Danek. Never once lost. Never once on time.` |
| Sabin Ruel | `Sabin. He'd light a beacon in a flood if I asked.` |
| Brother Isidor | `Isidor sang us through two winters on half rations.` |
| Corvin Daal | `Corvin counted the coin twice and the men three times.` |
| Hadda Lusk | `My banner never touched the ground while Hadda held it.` |
| Mathis Orrin | `Mathis once talked a duke out of a war. Bored him out of it, mostly.` |
| Old Brask | `Brask kept the west gate thirty years. Oiled the winch every Sunday.` |
| Lucan Thel | `Lucan read our names at every muster. Someone else read his.` |
| Aled Fenn | `The boy's sword is still on my back.` |
| Kael Veyr · fell in the south | `Fresh paint. That's twice they've buried me.` |

Setelah membaca nama Varric, sekali saja:
- Kael: `If the stone is wrong about Varric, what else did they carve?`

Lilin di tanah, satu kali saat lewat:
- Candle seller: `For the martyrs, sir? A copper a candle. The king's paying for the wall, not the wax.`

Papan pengumuman, opsional:
- Notice: `MEN WANTED for the Crown's return. Paid in gold from the Paymaster's own chest. Ask at the harbour office.`
- Kael: `Royal gold, hiring swords against a royal city.`

### C. Rumah penyeberangan

- Ferrywoman: `Causeway's open till the tide turns. After that it's my boat or you swim.`
- Kael: `A friend said you'd know this ring.`
- Ferrywoman: `I know a lot of rings. Most of them are pawned by Thursday.`
- (prompt `F · Look at her hands`)
- Kael: `Left hand, the last finger, short at the joint. A barge chain took it the spring we moved the grain.`
- Ferrywoman: `You held the lantern while the surgeon cut. Then you were sick in the river.`
- Ilse: `Hello, Commander.`
- Kael: `I buried you. Under the north wall, with your sword across your chest.`
- Ilse: `You buried a gate guard named Perrin with my sword. He'd have liked that. He never got much else.`
- Kael: `And the others?`
- Ilse: `Ask me in the boat. The king's ship sails on the high tide, and the sea-lock is shut.`
- Ilse: `Three chains hold the outer gate shut. Warehouse, crane yard, east quay. Cut them and the lock tower can wind it open.`
- Ilse: `Open that gate and I'll bring the boat round to the ferry steps. You'll be alongside before they lift anchor.`
- Kael: `The lower harbour is full of men in my colours.`
- Ilse: `Your colours. Not your men.`

### D. Pelabuhan bawah

Teriakan musuh, acak dan tidak lebih dari satu tiap 6 detik:
- `For the martyr king!`
- `Keep him out of the water!`
- `Net him! Nets!`
- `That's the Commander's blade, that light—`

Saat air naik:
- Tahap 1, notifikasi: `The tide is rising.`
- Tahap 2, teriakan musuh: `Get to the crates! Off the stones!`
- Tahap 3, Kael: `They're running out of dry ground.`

### D3. Guard Sergeant

- Guard Sergeant: `You taught the whole company that high guard, Commander. Let's see if you still remember it.`
- Saat ia mem-parry pukulan ketiga, sekali saja: `Third cut, always the third. You taught us that too.`
- Kalah, Guard Sergeant: `Should have known. You never taught us the counter.`
- Kael: `I taught it to one man.`

Catatan bible: "one man" adalah Aled. Kael palsu di Bab 12 memakai counter ini.

### Rantai

- Setiap rantai putus, notifikasi: `Chain cut · 1/3`, `2/3`, `3/3`.
- Setelah rantai ketiga, Kael: `That's the last of them. Now the tower.`

### E. The Lockkeeper

- The Lockkeeper: `Commander Veyr. The Crown posted that you died in the south. I'd hate to make a liar of the Crown.`
- Kael: `The Crown's had practice.`
- Fase 2, The Lockkeeper: `Open the sluice! Let him drown in that armour!`
- Fase 2, setelah platform pertama jatuh, Kael: `You should have kept it dry.`
- Kalah, The Lockkeeper: `You won't reach him. He doesn't come ashore. Not for anyone.`
- Kael: `Then I'll go to him.`

### F. Lari pulang

- Notifikasi alarm: `Ironhold's alarm is ringing.`
- Loyalist: `He's coming back through the flood!`
- Kael, saat kelompok pertama terlihat di air: `Stay in the water. Please.`

### G. Perahu

- Ilse: `Pull your cloak tight. That isn't rain coming. That's weather.`
- Kael: `Twelve graves, Ilse. Who did I bury?`
- Ilse: `The men who held the gate beside you. Isidor dressed them in our steel before the sun was up.`
- Kael: `So they'd have names.`
- Ilse: `So we wouldn't.`
- Kael: `All of you?`
- Ilse: `All twelve. Even the boy, though he hated us for it.`
- Kael: `Bread first.`
- Ilse: `What?`
- Kael: `A bakehouse in Emberfall. Someone wouldn't open the door.`
- Ilse: `Odile never could look at you after she'd done something right.`
- Ilse: `There. Three lanterns on the stern. That's him.`
- (pedang Kael berpercik, notifikasi) `The storm answers.`
- Kartu judul: `Chapter IV · The One Ship`

## Selingan 1 — Bread Before Midnight

Dimainkan sebagai Odile pada malam gerbang barat, 3 sampai 5 menit. Ditempatkan **setelah Bab 1**, tepat setelah notifikasi `The King's Road complete` dan sebelum pemain bisa masuk Whispering Woods. Hanya otomatis sekali. Setelah itu bisa diputar ulang dari Esc menu `Interludes`.

Simpanan lama yang sudah melewati Bab 1 tidak dipaksa memainkannya. Pemainnya ditawari lewat Esc menu.

### Kontrol

- Odile mendorong gerobak roti. Kecepatannya 55% dari Kael. Tidak ada serangan, dash, atau skill.
- `Space` berarti diam di tempat. Odile merunduk, gerobak berhenti di bayangan, dan patroli yang lewat tidak melihat.
- Patroli membawa lentera dengan kerucut cahaya.
- Ketahuan tidak berarti gagal. Patroli menghampiri dan meminta satu roti, lalu Odile lanjut.
- Gerobak berisi enam roti yang terlihat di sprite. Paling banyak empat patroli, jadi roti tidak pernah habis.

### Alur

| # | Segmen | Isi |
| --- | --- | --- |
| 1 | Dapur kompi | Malam, cahaya lilin. Odile menutupi anak-anak dengan roti di gerobak. |
| 2 | Jalan kota | Dua sampai empat patroli lentera. Momen bersembunyi. |
| 3 | Persimpangan pasar | Gerobak terhenti karena pasukan lewat. Kael lewat dari belakang dengan jubah merah dan cahaya biru, memimpin penjaga kota ke barat. Prompt `F · Call his name`. Odile mulai berteriak, dan teriakannya terpotong lonceng tengah malam. |
| 4 | Gerbang sungai | Varric menerima keluarga ke perahu. Percakapan singkat. |
| 5 | Lorong gerbang barat, fajar | Gerobak kosong, kabut, perisai dan jubah berserakan tanpa darah. Prompt tahan `F · Pull`. Sarung tangan zirah dengan percik biru muncul dari bawah tumpukan. Layar gelap. |

### Dialog

- Odile: `Quiet under there. You're loaves now. Loaves don't giggle.`
- Child: `Loaves don't get squashed either.`
- Saat ketahuan patroli:
  - Patrol: `Bread? At this hour?`
  - Odile: `For the west wall. Men fight better fed.`
  - Patrol: `Then the west wall won't miss one.`
- Persimpangan pasar:
  - Watch sergeant: `Watch, on me! West gate!`
  - (prompt `F · Call his name`) Odile: `Kael—`
  - Lonceng tengah malam menenggelamkan suaranya. Kalau pemain tidak menekan F, Odile tetap diam dan lonceng berbunyi.
- Gerbang sungai:
  - Varric: `That's the last of them?`
  - Odile: `Last of the families.`
  - Varric: `Where is he?`
  - Odile: `West. With the watch.`
  - Varric: `I voted to tell him.`
  - Odile: `I know. I counted.`
  - Jika masih ada roti, Odile menyerahkan satu. Odile: `Bread first.` Varric: `Always.`
- Lorong gerbang:
  - Odile, berbisik: `Up. Come on. Bread first.`
- Layar gelap, lalu kembali ke masa kini tanpa teks tambahan.

Aturan bible yang berlaku: wajah Kael tidak terlihat. Selingan ini tidak menyebut "dua belas", kesepakatan, atau raja. Pemain tahu Odile menyelamatkan seseorang, tetapi Kael baru tahu di Bab 10.

## Aset

Spesifikasi visual ditulis Claude di `art/ironhold.md` sebelum menggambar, dengan format yang sama seperti `art/narrative.md`. Wajib membaca `~/.taste/TASTE.md` dan skill antialgorithm beserta `visuals.md`.

### Dipakai ulang

| Aset lama | Dipakai untuk |
| --- | --- |
| Air sungai, jembatan, lampu jalan, peti, tong | Pelabuhan |
| Sprite pasukan berwarna Guard dari jembatan Bab 1 | Semua loyalis |
| Aturan perisai kapten (`src/warden.js`) | The Lockkeeper |
| `narrative_chalk` | Pintu berkapur di Ironhold, setelah posisi kapur diperbaiki |
| Varric, punggung Kael | Selingan |
| Rumah-rumah Emberfall dengan palet malam | Jalan kota di selingan |

### Baru

| Nama berkas | Isi |
| --- | --- |
| `ironhold_causeway` | Ubin jalan batu dan pasir basah |
| `ironhold_buildings` | Tiga sampai empat bangunan batu pelabuhan |
| `ironhold_tide` | Lapisan air dalam tiga tingkat ketinggian |
| `ironhold_puddle` | Genangan, beberapa varian |
| `ironhold_lock` | Kolam pintu air: kering, setinggi lutut, setengah terbuka. Pintu kayu, platform, dan rantai. |
| `ironhold_tower` | Menara kunci dengan engkol |
| `ironhold_chain` | Rantai penahan pintu air di tiga tempat, utuh dan putus |
| `ironhold_crane` | Derek pelabuhan dengan gantry yang bisa dinaiki dan rantai yang bisa disambar |
| `ironhold_wall` | Dinding peringatan dengan tiga belas nama dan lilin |
| `ironhold_notice` | Papan pengumuman |
| `ironhold_boat` | Perahu dayung |
| `ironhold_ship` | Siluet kapal raja dengan tiga lentera buritan |
| `ilse` | Sprite berjalan, diam, mendayung, dan potret dialog |
| `lockkeeper` | Boss: diam, galah, lempar jaring, terduduk |
| `netter`, `hookman`, `guard_sergeant` | Aksesori di atas sprite loyalis. Sersan membawa tanda pangkat dan berdiri dengan guard tinggi. |
| `fx_net`, `fx_drizzle`, `fx_conduct` | Jaring, gerimis, dan listrik menjalar di air |
| `odile_cart` | Odile mendorong gerobak, enam tingkat isi roti |
| `patrol_lantern` | Patroli dengan kerucut cahaya |
| `capital_gate` | Lorong gerbang barat saat fajar: perisai dan jubah berserakan, tanpa darah |
| `kael_gauntlet` | Sarung tangan dengan percik biru |

## Kode

| Berkas | Isi |
| --- | --- |
| `src/weather.js` | Lihat [WEATHER_POWER.md](WEATHER_POWER.md). |
| `src/tide.js` | Tingkat air, poligon air per tingkat, cek "berdiri di air", sambaran menjalar per genangan, status basah. |
| `src/ironhold.js` | Peta, rintangan, tahapan, objektif, dan interaksi. Polanya seperti `src/woods.js` dan `src/chapter.js`. |
| `src/harbor.js` | Musuh Netter, Hookman, dan Guard Sergeant, berupa tambahan perilaku seperti `src/warden.js`. |
| `src/lockkeeper.js` | Boss tiga fase, seperti `src/boss.js`. |
| `src/interlude.js` | Kontrol Odile, patroli lentera, gerobak, dan urutan adegan selingan. |
| `src/travel.js` | Diperluas dari dua gerbang menjadi daftar area, supaya bisa ke Ironhold. |
| `src/main.js` | Kunci simpanan baru. Simpanan `ashen-v1` lama tetap terbaca. |

Kunci simpanan baru, semuanya opsional:
- `area: 'ironhold'`
- `ironholdStage`: salah satu dari `causeway`, `wall`, `ferry`, `chains`, `lock`, `run`, `boat`, `complete`
- `chainsCut`: daftar rantai yang sudah putus, misalnya `['warehouse', 'crane']`. Tingkat air dihitung dari jumlahnya.
- `interludes`: daftar selingan yang sudah dimainkan, misalnya `['bread']`

Simpanan tidak pernah menyimpan posisi di tengah perpindahan area, sama seperti aturan di `src/travel.js`.

## Urutan pengerjaan

1. Claude menulis `art/ironhold.md` sebagai daftar aset dan arah visual. Pemilik melihat lembar kontaknya.
2. Kiro membuat `src/weather.js` dan tesnya. Baseline harus identik dengan angka sekarang.
3. Kiro membuat `src/tide.js`, Netter, Hookman, dan Guard Sergeant beserta tes unit.
4. Kiro menyusun peta Ironhold dan tahapan A sampai G memakai aset sementara.
5. Claude menggambar aset. Kiro memasangnya.
6. Kiro membuat The Lockkeeper.
7. Kiro memasang dialog dari dokumen ini apa adanya. Perubahan kata harus lewat pemilik.
8. Kiro membuat selingan Bread Before Midnight.
9. Tes browser dan tangkapan layar.
10. Pemilik main satu kali dan mengukur waktu.

Perbaikan posisi kapur Mira dikerjakan sebelum langkah 5.

## Tes dan kriteria selesai

Tes unit:
- Baseline cuaca sama persis dengan konstanta lama.
- Air naik tepat tiga kali, sekali per rantai putus, dalam urutan rantai apa pun.
- Rantai derek menyetrum seluruh lapangan derek dalam urutan rantai apa pun, dan hanya sekali.
- Guard Sergeant mem-parry pukulan ketiga combo dan tidak bisa menahan petir.
- Sambaran menjalar dalam satu genangan, tidak menyeberang ke genangan lain.
- Dash memutus jaring.
- Parry mematahkan kaitan Hookman.
- The Lockkeeper berpindah fase di HP 9 dan 4.
- Rantai platform menjatuhkan platform ke air.

Tes browser:
- Simpanan Bab 2 tamat melihat prompt jalan pesisir.
- Memuat ulang di checkpoint rumah penyeberangan, setelah rantai pertama putus, di pintu ruang kunci, dan di menara kunci. Rantai yang sudah putus tetap putus.
- Bab sampai kartu judul tanpa error halaman.
- Selingan bisa diselesaikan tanpa menekan apa pun selain bergerak.
- Simpanan lama dari Bab 1 dan 2 tidak berubah perilakunya.

Bab dianggap selesai jika:
- Pemilik menamatkannya pertama kali dengan dialog di-skip dalam minimal 15 menit.
- Tidak ada batas waktu yang bisa membuat gagal, baik di bab maupun selingan.
- Tidak ada meteran baru di HUD.
- Semua teks berbahasa Inggris sesuai naskah di atas.
- Bab 1 dan 2 terasa sama seperti sebelumnya.

## Masih terbuka (kecil)

- Perlukah Bab 3 menampilkan Kael membawa dua pedang di punggungnya? Ini bergantung pada penanaman ulang di Bab 1 (lihat bagian 9 di bible).
- Nama "Perrin" untuk penjaga gerbang yang dikubur dengan pedang Ilse adalah nama kerja.
