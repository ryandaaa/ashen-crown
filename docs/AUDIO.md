# Audio — daftar musik dan efek suara

Semua suara di game sekarang dibuat langsung oleh kode (`src/audio.js`). Berkas dari pemilik menggantikannya satu per satu: kalau berkasnya ada, game memutar berkas itu; kalau belum ada, suara bawaan tetap jalan. Jadi berkas boleh dimasukkan sedikit demi sedikit.

## Tempat berkas

- Musik: `public/audio/bgm/`
- Efek suara: `public/audio/sfx/`
- Format: `.mp3` dari Suno sudah cukup. Nama berkas harus persis seperti tabel di bawah, huruf kecil semua.

## Aturan umum untuk Suno

- Nyalakan **Instrumental**. Semua musik tanpa vokal kata-kata; paduan suara tanpa lirik boleh.
- Jangan menyebut nama artis, film, atau game di prompt.
- Durasi 2 sampai 4 menit sudah cukup. Game yang mengatur pengulangannya dengan crossfade, jadi lagunya tidak perlu loop sempurna.
- Lagu pertarungan sebaiknya langsung masuk tanpa intro panjang.
- Simpan link lagu di Suno untuk tiap berkas. Musik ini dari paket gratis, jadi rilis harus gratis penuh (lihat `DECISIONS.md`).

Identitas musik Ashen Crown: orkestra fantasi abad pertengahan, melankolis, heroik, dan sedikit misterius. Cello dan paduan suara tanpa kata menjadi suara utama Kael.

## Musik (BGM)

| Berkas | Dipakai di | Prompt Suno (Style) |
| --- | --- | --- |
| `bgm_title.mp3` | Layar judul dan menu | `medieval fantasy orchestral main theme, solo cello melody, soft wordless choir, slow strings, distant french horn, melancholic but proud, a fallen knight, 70 bpm, instrumental` |
| `bgm_emberfall.mp3` | Bab 1, desa Emberfall | `warm medieval village ambience music, lute and harp, gentle recorder, light strings, autumn evening, quiet unease underneath, 80 bpm, instrumental` |
| `bgm_battle.mp3` | Pertarungan umum Bab 1 dan 2 | `intense medieval battle music, driving taiko and frame drums, staccato low strings, brass stabs, urgent cello ostinato, no long intro, 140 bpm, instrumental` |
| `bgm_woods.mp3` | Bab 2, Whispering Woods | `dark enchanted forest music, airy flute, low drones, sparse harp plucks, soft whispering choir pads, mysterious and lonely, 72 bpm, instrumental` |
| `bgm_varric.mp3` | Duel melawan Varric | `tragic duel between old friends, solo violin and cello trading phrases, pounding timpani, choir swelling, sorrowful and fierce, 120 bpm, instrumental` |
| `bgm_ironhold.mp3` | Bab 3, Ironhold saat tenang | `grey rainy harbour town music, low strings, accordion-like drone, distant bell, solemn cello, sea and fog, mournful, 76 bpm, instrumental` |
| `bgm_ironhold_battle.mp3` | Pertarungan di pelabuhan | `stormy naval battle music, heavy war drums, crashing cymbals, low brass, rising strings like waves, thunder energy, no long intro, 138 bpm, instrumental` |
| `bgm_lockkeeper.mp3` | Boss The Lockkeeper | `epic boss battle, iron and water, massive percussion, low male choir chanting without words, brass ostinato, strings rising in three stages, 130 bpm, instrumental` |
| `bgm_alarm.mp3` | Lari pulang saat alarm | `frantic escape music, tolling alarm bells, fast strings, snare rolls, rising tension, rain and flood, 150 bpm, instrumental` |
| `bgm_boat.mp3` | Adegan perahu dan kartu judul bab | `quiet emotional rowing scene, solo cello and soft piano, gentle waves, storm gathering at the end with low strings and distant thunder drums, 66 bpm, instrumental` |
| `bgm_bread.mp3` | Selingan 1, Odile di malam gerbang barat | `tender and tense night music, music box melody, soft pizzicato strings, warm low clarinet, sneaking footsteps feeling, a midnight bell far away, 84 bpm, instrumental` |

## Efek suara (SFX)

Efek suara dibuat dengan **ElevenLabs Sound Effects**, bukan Suno. Isi kolom durasi ElevenLabs sesuai tabel. Kalau hasilnya jelek, lewati saja, karena suara bawaan game tetap jalan.

Izin: di paket gratis ElevenLabs, hasilnya hanya boleh untuk non-komersial dan **wajib mencantumkan ElevenLabs** saat dipublikasikan. Game ini menaruhnya di layar kredit dan di halaman rilis: `Sound effects made with ElevenLabs (elevenlabs.io)`.

## Kredit

Layar kredit game dan halaman rilis (itch.io dan blog) memuat dua baris ini:

- `Music made with Suno (suno.com)`
- `Sound effects made with ElevenLabs (elevenlabs.io)`

| Berkas | Kapan bunyi | Durasi | Prompt ElevenLabs |
| --- | --- | --- | --- |
| `sfx_slash.mp3` | Ayunan pedang | 0,3 dtk | `single heavy greatsword swing whoosh` |
| `sfx_hit.mp3` | Pedang mengenai musuh | 0,3 dtk | `sword hitting armor, metallic clang` |
| `sfx_hurt.mp3` | Kael terkena serangan | 0,4 dtk | `armored knight grunt of pain with chainmail rattle` |
| `sfx_dash.mp3` | Dash | 0,4 dtk | `fast wind dash with cloth flutter` |
| `sfx_parry.mp3` | Parry berhasil | 0,5 dtk | `sharp sword parry ring, bright metal clash with spark` |
| `sfx_thunder.mp3` | Q, Thunder Strike | 1 dtk | `close lightning strike crack with electric buzz` |
| `sfx_bolt.mp3` | E, Chain Lightning | 0,8 dtk | `chain lightning zapping between targets, crackling arcs` |
| `sfx_storm.mp3` | R, Storm | 2 dtk | `huge thunderstorm burst, rolling thunder and rain swell` |
| `sfx_death.mp3` | Kael tumbang | 1,5 dtk | `knight falling in armor, heavy thud, low ominous drone` |
| `sfx_respawn.mp3` | Kembali ke checkpoint | 1,5 dtk | `soft magical rise, shimmering choir swell` |
| `sfx_wave.mp3` | Gelombang musuh datang | 1,5 dtk | `distant war horn call` |
| `sfx_clear.mp3` | Gelombang atau bab selesai | 2 dtk | `short triumphant brass fanfare, medieval` |
| `sfx_quest.mp3` | Objektif baru | 1 dtk | `soft harp flourish with chime, quest update` |
| `sfx_click.mp3` | Klik tombol dan membaca nama di dinding | 0,2 dtk | `soft wooden UI click` |
| `sfx_bell.mp3` | Lonceng badai Bab 1 dan alarm Ironhold | 3 dtk | `large bronze church bell single toll, long decay` |
| `sfx_oath.mp3` | Sumpah di kuil Bab 2 | 2 dtk | `sacred chime with choir breath, holy and quiet` |
| `sfx_chain.mp3` | Rantai pintu air putus | 1 dtk | `heavy iron chain snapping under strain` |
| `sfx_splash.mp3` | Platform jatuh ke air, air naik | 1,5 dtk | `large wooden platform crashing into water, big splash` |
| `sfx_net.mp3` | Jaring Netter mengenai Kael | 0,5 dtk | `rope net thrown and wrapping` |
| `sfx_crossbow.mp3` | Crossbowman menembak | 0,4 dtk | `crossbow release twang and bolt whoosh` |
| `sfx_rod.mp3` | Batang besi menyerap petir | 0,8 dtk | `lightning absorbed into an iron rod, electric hum and metal ring` |
| `sfx_winch.mp3` | Memutar engkol | 1,5 dtk | `old wooden winch cranking with ratchet clicks` |
