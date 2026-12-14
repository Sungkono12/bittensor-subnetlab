# Bittensor Global Hackathon — rencana pipeline (disiapkan 2026-12-14)

## Syarat resmi terverifikasi (HackQuest, halaman resmi, dicek 2026-12-14)
- Resmi: https://www.hackquest.io/hackathons/2026-Bittensor-Global-Hackathon
  Host Federation, online, 27 Nov 2026 – 12 Jan 2027, semua jadwal UTC+8.
  Deadline submisi: **12 Jan 2027 23.59 UTC+8 = 22.59 WIB**.
- Pool $17.000, total **27 slot**:
  - Track 1 Build a Subnet $11.000: 7.000/2.000/1.000 + 10×$100 community
    (13 slot) — WAJIB deploy subnet di Bittensor testnet + NetUID.
  - Track 2 Developer Tools & Infrastructure $3.000: 1.500/1.000 +
    5×$100 community (7 slot).
  - Track 3 Build with Bittensor Subnets $3.000: 1.500/1.000 +
    5×$100 community (7 slot).
- Eligibility: worldwide 18+, tim 1–5, satu tim/satu proyek per peserta.
  Indonesia tidak dieksklusi di halaman resmi.
- Deliverables: overview + pilihan track, repo GitHub open-source +
  prototype jalan, demo video/walkthrough, short pitch (deck/tulisan).
  Testnet deployment + NetUID HANYA Track 1.
- Proyek lama boleh dengan disclosure; yang dinilai hanya kerja baru
  selama hackathon. Proyek yang pernah menang hackathon lain tidak
  eligible tanpa pengembangan substansial baru.
- Payout: USDC on-chain ≤30 hari setelah pengumuman pemenang, KYC/
  sanctions check untuk penerima. Biaya: tidak ada entry fee tercantum;
  Track 2/3 tidak butuh TAO/wallet untuk build (gratis, sesuai aturan
  tanpa modal). KYC hanya bila menang — keputusan user saat itu.
- Checkpoint (dari listing pihak ketiga, belum terverifikasi di halaman
  resmi): proposal 30 Nov–9 Des (sudah lewat), prototype 13–22 Des,
  libur 22 Des–3 Jan. Perlakukan sebagai opsional sampai terkonfirmasi
  di HackQuest saat registrasi.

## Pilihan track: Track 2 (DevTools & Infrastructure)
Alasan: agent-buildable penuh, gratis (tanpa testnet deploy/TAO),
7 slot termasuk 5×$100 community yang realistis sesuai preferensi
slot-banyak user. Track 1 slot lebih banyak tapi wajib subnet testnet
(registrasi subnet testnet + miner/validator jalan = berat dan risiko
biaya/operasional). Track 3 butuh akses inference subnet nyata
(sering berbayar/API key) — risiko modal.

## MVP yang sudah dibangun (2026-12-14): SubnetLab
Folder: ~/workspace/web3-agent/bittensor-subnetlab/
- Simulator mekanisme insentif subnet + harness anti-gaming:
  skenario honest / weight-copy / sybil / collusion / mixed,
  stake-weighted scoring, consensus clipping (water-filling),
  detektor weight-copy, sybil fingerprint, score-outlier/kolusi,
  metrik Gini/top-share/sybil-share.
- CLI (`node cli.mjs`, `--scenario`, `--json`), dashboard statis
  `index.html`, core `sim.mjs` tanpa dependensi/network/wallet.
- 10 unit test lulus (`node --test`). Contoh temuan: cluster sybil
  6 miner menangkap 19,1% insentif (23,9% mixed) vs top miner jujur 7,3%.
- BELUM: repo publik, demo video, registrasi HackQuest, submit.
  (Sengaja: jangan submit sebelum syarat final + akun siap.)

## Rencana lanjut (urut, sebelum 12 Jan 2027 22.59 WIB)
1. Poles MVP: import matriks skor CSV/JSON nyata + sweep clip-cap
   (chart sybil-share vs Gini) — pembeda dari kompetitor sejenis
   (mis. Subnet Sentinel yang sudah demo di track sama).
2. Push repo publik sungkono12 + GitHub Pages untuk dashboard live.
3. Registrasi HackQuest (email agent) + buat proyek Track 2,
   konfirmasi checkpoint/form final di dalam platform.
4. Video demo ≤3 menit (screenshot dashboard + narasi) + short pitch.
5. Submit final jauh sebelum deadline (target ≤8 Jan 2027);
   verifikasi status submisi di HackQuest.
6. Bila menang: KYC/payout USDC adalah keputusan + identitas user.

## Risiko / catatan jujur
- 377+ peserta terdaftar (halaman resmi, crawl 12 Des) untuk 27 slot —
  kompetitif; target realistis slot community $100, bukan juara track.
- Judging criteria halaman resmi berat ke mekanisme insentif (30%) —
  SubnetLab memang menyerang kriteria itu, tapi pitch harus eksplisit.
- Payout ≤30 hari setelah pengumuman (bukan setelah deadline) + KYC:
  di luar jendela "hari–beberapa minggu" yang ideal, jadi ini pipeline
  Januari, bukan pengganti entri Desember.
