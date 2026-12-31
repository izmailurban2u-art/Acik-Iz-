# Acik Iz PWA

Rekod belanja Niaga dan Rumah.

## Belanja Niaga
- Kategori bahan baharu menggantikan semua kategori Niaga lama.
- Pilih beberapa barang merentas kategori dengan tanda ✓ dan simpan sekali bagi satu resit.
- Harga terakhir terisi automatik untuk barang yang sudah mempunyai harga; barang tanpa harga boleh diisi apabila harga diketahui.
- Kuantiti dan unit boleh diubah; jumlah setiap barang dan jumlah resit dikira automatik.
- Harga pembelian disimpan sebagai sejarah untuk mengesan kenaikan atau penurunan.
- Gas & Alatan mempunyai pilihan Gas, Alatan dan Lain-lain dengan nama barang ditaip sendiri.

## Belanja Rumah
- Kekal berasingan dengan borang manual, kategori asal dan rekod sedia ada.

## Resit dan data
- Gambar resit dan OCR dikekalkan.
- Belanja Niaga disimpan dalam Supabase selepas pengguna log masuk melalui System Kedai (PIN sedia ada). PWA membaca sesi owner yang sama.
- Belanja Rumah kekal setempat pada peranti ini dan tidak dihantar ke POS/Supabase.
- Rekod belian Niaga dan pergerakan stok disimpan dalam pangkalan data; jangan padam rekod secara manual.

## POS
- Modul POS percubaan telah dikeluarkan daripada PWA Belanja Niaga. Semua jualan direkodkan melalui POS Kedai dalam PWA Acik Iz Kedai.
