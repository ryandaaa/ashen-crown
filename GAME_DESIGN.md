# Ashen Crown — panduan game dan cerita

[Arahan pemilik](DECISIONS.md) berlaku untuk pengembangan berikutnya. [Progres](PROGRESS.md) mencatat pekerjaan yang sudah selesai dan pengecekan yang sudah dijalankan.

## Yang bisa dimainkan

Kael Veyr memakai pedang dan petir. Serangan beruntun, parry dan dash membantunya mengatasi kerumunan tanpa perlu menaikkan level. Panah emas di tanah menuntun ke sasaran aktif dan mereda ketika pertempuran sudah dekat. Portal menghubungkan dua wilayah yang bisa dikunjungi kembali. Dunia terbuka penuh masih menjadi tujuan jangka panjang.

### The King’s Road

Di Emberfall, Mira menyembunyikan kurir dari ibu kota di balik gerobak apel, sebelah barat sumur. Ia memberinya roti hangat. Kael mengalahkan empat pengejar lalu membalut luka kurir dengan kain dari rumah roti. Kurir menghitung enam pintu saat masuk desa, sedangkan Mira hanya mengetuk lima.

Pintu keenam adalah rumah roti di barat. Pintu itu tertutup sampai Kael mengetuk. Dengan Guard ditahan, Kael mengetuk dengan gagang pedang dan penghuni mengenali ketukan itu. Tanpa Guard, penghuni menolak dulu, lalu tetap membuka pintu. Keduanya berakhir di tahap lonceng. Di sumur, pemain bisa mendengar percakapan warga tentang rumor kematian Kael di selatan. Tahap ini bisa diulang.

Kael membunyikan lonceng badai. Pemain mengisi lingkaran selama 16 detik sambil menghindari hujan panah dan melawan penjaga. Keluar sejenak menghentikan pengisian tanpa menghapus kemajuan. Di awal serbuan, notifikasi memperingatkan pemanah di jembatan. Setelah serbuan berakhir, jendela rumah roti terbuka dari dalam dan seseorang memanggil Kael dengan namanya. Setelah itu pemain menyeberangi jembatan ke Eastwatch. Kapten dan dua pengawal menghadang. Tiga pukulan frontal, satu serangan dari belakang, parry tepat waktu atau petir membuka perisainya selama tiga detik.

Surat memerintahkan pembukaan gerbang barat tengah malam agar tentara utara bisa masuk. Kael mengenali cacat kecil di rahang singa pada segel raja. Jika pemain kembali ke Mira, ia bertanya apakah surat itu akan dibakar. Kael memutuskan membawa surat itu dan menuju gerbang timur lewat jalan utama. Rumah roti juga bicara lagi saat pemain kembali. Dari sana pemain tahu kenapa warga takut pada seragam kerajaan.

### The Broken Oath

Di Whispering Woods, Kael melewati patroli menuju tempat ia dan Lord Varric pernah bersumpah. Prasastinya berbunyi “I give my sword to the Crown. I give my life to the people.” Menurut Kael, Varric memahat kalimat kedua dan raja menghukumnya. Memperbarui sumpah memulihkan Kael dan menggandakan kerusakan petir terhadap Varric.

Di jalur antara kuil dan pelataran, Kael menemukan kuburannya sendiri. Batu nisannya bertuliskan namanya, dan tambalan di bahu bagian dalam mantel itu miliknya. Pemain bisa membaca kuburan itu kapan saja di jalur tersebut.

Di pelataran lama, Varric mengaku menyalakan lentera selama enam bulan sambil menunggu Kael, lalu mengubur zirah kosong. Kael bertanya siapa yang membuka gerbang barat. Menurut Varric, dua belas orang tahu. Duel selalu terjadi. Setelah Varric kalah, pemain bisa memilih cara mendekatinya. Dengan Guard, Varric membalas salam latihan lama mereka. Tanpa Guard, Varric menurunkan pedangnya sendiri. Keduanya mendapat percakapan yang sama: raja menjual kota demi satu kapal, dan cincin Varric bukan cincin dari kapel. Varric memberikan cincin capnya dan menyebut Ironhold serta tukang perahu yang mengenali cap itu. Setelah cincin diambil, pemain bisa mencabut penanda makam di jalan pulang. Perubahan itu disimpan.

Pertanyaan tentang enam bulan Kael menghilang sengaja dibiarkan terbuka sampai latar belakangnya ditentukan. Belum ada perjalanan ke Ironhold.

## Aturan yang sudah dipilih pemilik

- Duel dengan Varric selalu terjadi di kedua jalur.
- Guard bersifat opsional dan hanya berlaku setelah Varric kalah. Dengan Guard, Varric membalas salam dan dialog berubah. Tanpa Guard, Varric menurunkan pedang sendiri. Keduanya mendapat cincin yang sama.
- Pemain tetap bisa melewati pintu keenam tanpa Guard.

## Catatan implementasi

- Rumah roti memakai `narrative_house.png`. Lapisan pintu dan jendela tampil menurut tahap: celah pintu saat lonceng, jendela mengintip saat serbuan, lalu pintu dan jendela terbuka sejak jembatan.
- Kuburan memakai `narrative_grave.png`. Setelah dicabut, kuburan memakai `narrative_grave_pulled.png`.
- Gambar kain tambalan (`narrative_patch.png`) tampil di kotak dialog saat Kael memeriksa makam.
- Kapur Mira ada di lima pintu: empat cottage dan satu tavern. Saat ini kapur tergambar di sudut fondasi, belum di pintu. Lihat PROGRESS.md.
- Ketukan memakai `narrative_knock.png`.
- Penanda makam disimpan di save (`markerPulled`). Muat ulang atau mulai ulang dari checkpoint tidak mengembalikannya.

## Masih berupa usulan

Lokasi bab ketiga, sistem perlengkapan, finisher dan urutan pengerjaannya belum dipilih pemilik. Judul The Drowned Kingdom masih usulan. Ironhold sudah disebut dalam dialog, tetapi perjalanan ke sana belum ada. Rencana kampanye penuh (dua belas bab, satu bab untuk tiap orang dari "dua belas yang tahu") ada di [docs/MEGA_PLAN.md](docs/MEGA_PLAN.md) dan belum disetujui pemilik.
