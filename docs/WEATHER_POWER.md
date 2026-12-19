# Sistem cuaca dan kekuatan Kael — spesifikasi

Status: usulan untuk diimplementasikan di Bab 3. Angka di bawah ini titik awal untuk dites, bukan angka final.

## Ide

Pedang Kael menarik tenaga dari langit. Cuaca setiap area menentukan seberapa sering dan seberapa luas Kael bisa memakai petir. Tujuannya tiap bab terasa beda tanpa level, pohon skill, atau grinding.

## Masalah di angka sekarang

Angka saat ini di `src/engine.js`:

| Konstanta | Nilai |
| --- | --- |
| `ENEMY_MAX_HP` | 2 |
| `THUNDER_DAMAGE`, `BOLT_DAMAGE`, `STORM_DAMAGE` | 2 |
| `MELEE_DAMAGE` | 1 |
| `THUNDER_COOLDOWN` / `THUNDER_COST` | 3 detik / 20 mana |
| `BOLT_COOLDOWN` / `BOLT_COST` / `BOLT_MAX_TARGETS` | 5 detik / 25 mana / 4 target |
| `STORM_COOLDOWN` / `STORM_COST` / `STORM_RADIUS` | 12 detik / 40 mana / 170 |
| `MANA_REGEN_PER_S` | 6 |

Semua skill petir sudah membunuh musuh biasa dalam sekali kena. Artinya, menaikkan damage tidak terasa bedanya. Cuaca harus mengubah **frekuensi dan jangkauan**: cooldown, mana, jumlah target, dan radius. Damage hanya diubah untuk musuh tebal seperti elite dan boss.

## Enam kondisi langit

Angka sekarang dijadikan **Baseline**. Bab 1 dan 2 tetap memakai Baseline supaya rasa yang sudah disukai pemilik tidak berubah.

| Langit | Pengali cooldown | Mana per detik | Target Chain Lightning | Radius Storm Dominion | Biaya Storm Dominion | Damage petir ke elite/boss |
| --- | --- | --- | --- | --- | --- | --- |
| Clear | ×1,5 | 4 | 3 | 140 | 40 | ×1 |
| Baseline (Bab 1–3) | ×1,0 | 6 | 4 | 170 | 40 | ×1 |
| Rain | ×0,8 | 8 | 5 | 190 | 35 | ×1,25 |
| Storm | ×0,5 | 12 | 6 | 230 | 25 | ×1,5 |
| Snow | ×1,3 | 5 | 4 | 160 | 40 | ×1 |
| Indoors | ×2 untuk E dan R, Q tetap ×1 | 4 | 3 | 120 | 40 | ×1 |

Catatan:
- Q (Thunder Cleave) adalah tebasan pedang, jadi di dalam ruangan tetap normal. Yang melemah hanya petir dari langit (E dan R).
- Bab 11 adalah pengecualian. Kael tanpa pedang petir, jadi Q, E, dan R dimatikan sepenuhnya. Ini aturan bab, bukan kondisi langit.
- Dash, parry, dan serangan biasa tidak pernah dipengaruhi cuaca.

## Air dan logam

| Aturan | Angka awal |
| --- | --- |
| Musuh yang berdiri di genangan atau air dangkal ikut tersambar jika petir mengenai musuh lain di genangan yang sama. | Tanpa batas jumlah, dalam satu genangan |
| Setelah keluar dari air, musuh berstatus **basah**. | 4 detik |
| Musuh basah menerima tambahan damage petir. Tidak berpengaruh ke musuh biasa yang sudah mati sekali kena, tetapi terasa pada elite dan boss. | +1 damage |
| Rantai, tiang logam, dan tiang kapal yang terkena petir menyetrum musuh di sekitarnya. | Radius 90, damage 2 |
| Kael tidak pernah terkena petirnya sendiri. | — |

## Peralihan cuaca

- Cuaca di dalam satu area boleh berubah lewat cerita, misalnya badai datang di tengah perang Bab 8.
- Pengali berubah perlahan selama 8 detik, bukan langsung melompat.
- Cooldown yang sedang berjalan langsung ikut pengali baru, menghitung dari sisa waktunya.

## Tampilan

Tidak ada meteran baru di HUD, sesuai prinsip HUD minimal. Cuaca terbaca dari:
- langit, hujan, dan kilat latar di dunia game,
- percikan di pedang Kael, makin banyak saat langit makin kuat,
- cincin cooldown skill yang sudah ada, yang otomatis terlihat lebih cepat atau lebih lambat,
- satu notifikasi singkat saat cuaca berubah karena cerita, misalnya "The storm answers."

## Cuaca per bab

| Bab | Langit |
| --- | --- |
| 1, 2 | Baseline (tidak berubah) |
| 3 | Baseline. Gerimis dan genangan memperkenalkan aturan air. |
| 4 | Storm |
| 5 | Clear dengan angin kencang |
| 6 | Indoors |
| 7 | Clear |
| 8 | Clear, lalu Storm di tengah perang |
| 9 | Snow |
| 10 | Rain |
| 11 | Petir dimatikan |
| 12 | Rain, lalu Storm penuh untuk duel terakhir |

## Catatan implementasi

- Buat modul `src/weather.js` yang hanya berisi tabel di atas dan fungsi pembaca nilai.
- `src/engine.js` membaca nilai dari modul ini dan tidak menyimpan angka cuaca sendiri.
- Data area cukup menyebut nama langit, misalnya `sky: 'storm'`.
- Tes unit:
  - Baseline menghasilkan angka yang persis sama dengan konstanta lama. Ini menjaga Bab 1 dan 2 tetap sama.
  - Pengali cooldown dan biaya Storm Dominion terbaca benar untuk tiap langit.
  - Sambaran di genangan mengenai semua musuh di genangan yang sama dan tidak menyebrang ke genangan lain.
  - Status basah berakhir setelah 4 detik.

## Dites oleh pemilik

1. Di Storm, apakah Kael terasa jauh lebih kuat tanpa permainan jadi membosankan?
2. Di Clear dan Indoors, apakah Kael masih terasa kuat cukup lewat pedang, dash, dan parry?
3. Apakah perubahan cuaca terbaca tanpa meteran baru?
