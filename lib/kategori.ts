// Menebak kategori dari nama tempat dan barang yang dibeli. Tambah kata kunci di sini kalau ada yang belum dikenali.
// Kata biasa cocok per kata. Kata 6 huruf ke atas tetap cocok walau satu hurufnya salah terbaca,
// dan nama yang disambung seperti "pizzahouse" dikenali dari depannya.

type Kamus = Record<string, { kuat: string; lemah?: string }>;

/** kuat = cukup jelas menunjukkan kategorinya, lemah = hanya dipakai kalau tidak ada petunjuk lain. */
const TEMPAT: Kamus = {
  Makanan: {
    kuat: "cafe, kafe, coffee, kopi, kedai, resto, restoran, restaurant, rumah makan, rm, warung makan, warung nasi, waroeng, warkop, warteg, kantin, bakery, bakmi, bakso, baso, sate, soto, ayam, bebek, nasi, mie, ramen, sushi, pizza, burger, steak, seafood, padang, dapur, kitchen, catering, katering, dimsum, martabak, roti, donat, donut, donuts, cake, patisserie, pastry, gelato, ice cream, es krim, es teh, juice, jus, boba, bubble tea, kfc, mcd, mcdonald, mcdonalds, starbucks, solaria, hokben, richeese, mixue, chatime, janji jiwa, kenangan, jco, j co, excelso, yoshinoya, gacoan, gofood, grabfood, shopeefood, food, foodcourt, bistro, eatery, grill, bbq, ijooz, haidilao, hotpot, hot pot, shabu, bakpao, pie susu, pie, kopitiam, noodle, wok, dynasty, katsu, kimukatsu, udon, japanese cuisine, playcafe, bolu, oleh oleh, dairy",
    lemah: "warung, maison",
  },
  Kesehatan: { kuat: "apotek, apotik, apoteker, farma, pharmacy, klinik, clinic, rumah sakit, rs, rsia, rsud, puskesmas, dokter, drg, dental, dentist, laboratorium, prodia, optik, guardian, watsons, century, guard, k24, k 24, bidan, fisioterapi, halodoc, medika, toko obat, bpjs kesehatan" },
  Transportasi: { kuat: "pertamina, spbu, shell, vivo energy, bp akr, parkir, parking, tol, etoll, e toll, jasa marga, grab, gojek, goride, gocar, maxim, indrive, bluebird, blue bird, taksi, taxi, damri, travel, garuda, lion air, citilink, airasia, batik air, pelita air, kai, kereta, mrt, krl, transjakarta, bengkel, rental mobil, traveloka, tiket com, bandara, pelni, asdp", lemah: "motor, mobil, auto, ban" },
  Tagihan: { kuat: "pln, listrik, pdam, telkom, indihome, telkomsel, indosat, smartfren, xl axiata, biznet, globalxtreme, first media, my republic, bpjs, asuransi, insurance, prudential, allianz, manulife, leasing, finance, adira, fif, kredivo, akulaku, samsat, pajak, pbb, uang kuliah, universitas, sekolah, iuran, ipl, kost, kontrakan", lemah: "pembayaran, tagihan" },
  Hiburan: { kuat: "xxi, cinema, cineplex, cgv, cinepolis, bioskop, karaoke, inul vizta, timezone, funworld, playstation, steam, netflix, spotify, disney, vidio, youtube premium, waterpark, waterbom, dufan, ancol, kebun binatang, museum, gokart, arcade, playsports, theme park, hotel, resort, villa, wisata, konser, gym, fitness, billiard, bowling, futsal, badminton" },
  Belanja: { kuat: "indomaret, alfamart, alfamidi, alfa, minimarket, supermarket, superindo, super indo, hypermart, transmart, carrefour, lotte mart, ranch market, farmers market, trufarm, sanfu, sports station, planet sports, h m, zara, swalayan, mart, grosir, tokopedia, shopee, lazada, blibli, tiktok shop, zalora, ikea, informa, ace hardware, azko, mr diy, miniso, uniqlo, gramedia, book store, toko buku, matahari, ramayana, amway, erafone, ibox, pasar, butik, boutique, laundry", lemah: "toko, store, shop, mall, plaza, market, supply, elektronik" },
};
const BARANG: Kamus = {
  Makanan: { kuat: "nasi, ayam, bebek, sapi, bakso, bakmi, mie, mi goreng, kwetiau, bihun, soto, sate, rendang, gado gado, chicken, beef, fries, toast, misoa, laksa, cendol, charsiew, kopi tarik, tempe, tahu, sayur, sambal, shabu, udon, curry, bakpao, pie susu, pie, keripik, getuk, sukun, pancake, cookies, tofu, sapo, jeruk nipis, mineral water, pecel, rawon, sop, sup, ikan bakar, seafood, udang, cumi, risol, risoles, risolle, lumpia, pisang goreng, gorengan, martabak, roti bakar, sandwich, burger, pizza, pasta, spaghetti, steak, kentang goreng, french fries, sushi, ramen, dimsum, siomay, salad, omelette, cheese, smoked beef, croissant, donat, donut, cake, brownies, pudding, es krim, ice cream, gelato, kopi, coffee, latte, cappuccino, americano, espresso, mocha, matcha, es teh, ice tea, iced tea, lemon tea, teh manis, thai tea, milk tea, boba, jus, juice, smoothie, es jeruk, es campur, jeruk hangat", lemah: "teh, tea, roti, susu, air mineral, snack, coklat, cokelat" },
  Kesehatan: { kuat: "tablet, tab, kapsul, caplet, kaplet, sachet, sac, sirup obat, salep, obat, vitamin, paracetamol, parasetamol, panadol, bodrex, ibuprofen, amoxicillin, amoxilin, antasida, promag, antangin, tolak angin, oralit, zinc, vometa, braxidin, betadine, hansaplast, plester, perban, masker medis, konsultasi, pemeriksaan, rawat jalan, imunisasi, vaksin, softlens, kacamata, minyak kayu putih, suplemen", lemah: "mg, strip" },
  Transportasi: { kuat: "pertalite, pertamax, pertamina dex, dexlite, biosolar, bensin, solar, parkir, tol, oli, ganti oli, ban luar, ban dalam, servis motor, servis mobil, boarding, bagasi, tiket kereta, tiket pesawat, tiket bus", lemah: "tiket, aki" },
  Tagihan: { kuat: "token listrik, listrik, pulsa, paket data, kuota, internet, tagihan, iuran, premi, angsuran, cicilan, spp, uang kuliah, sewa kos, pajak kendaraan" },
  Hiburan: { kuat: "tiket bioskop, popcorn, voucher game, top up game, diamond, langganan netflix, langganan spotify, tiket konser, tiket masuk, karaoke, mainan" },
  Belanja: { kuat: "sabun, shampoo, sampo, pasta gigi, sikat gigi, deterjen, detergent, pewangi, pelembut, tisu, tissue, popok, pampers, pembalut, beras, minyak goreng, gula pasir, gula, garam, kecap, tepung, telur, bumbu, indomie, kaos, kain, katun, atasan, vest, tee, short, facial, wipe, kemeja, celana, rok, jaket, sepatu, sandal, tas, dompet, jam tangan, parfum, lipstik, sunscreen, skincare, buku, pulpen, kertas, baterai, kabel, charger, powerbank, headset, lampu, sapu, ember, piring, gelas, bantal, sprei, handuk, kantong plastik", lemah: "plastik, susu uht, air mineral, snack" },
};
const MASUK: Kamus = { Gaji: { kuat: "gaji, salary, payroll, thr, bonus, upah, honor, honorarium" }, Usaha: { kuat: "penjualan, omzet, omset, invoice, pelunasan, orderan, settlement, pencairan, merchant, stan, stand, sewa, setor nota" } };

const polos = (s: string) => " " + s.toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/(\d)([a-z])/g, "$1 $2").replace(/\s+/g, " ").trim() + " ";
/** Benar kalau a dan b berbeda paling banyak satu huruf (diganti, hilang, atau kelebihan). */
function hampirSama(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, beda = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++beda > 1) return false; if (a.length >= b.length) i++; if (b.length >= a.length) j++; }
  return beda + (a.length - i) + (b.length - j) <= 1;
}
type Kata = { teks: string; kategori: string; bobot: number };
const susun = (k: Kamus): Kata[] => Object.entries(k).flatMap(([kategori, v]) => ([[v.kuat, 3], [v.lemah ?? "", 1]] as const).flatMap(([s, bobot]) => s.split(",").map((x) => x.trim()).filter(Boolean).map((teks) => ({ teks, kategori, bobot }))));
const DAFTAR_TEMPAT = susun(TEMPAT), DAFTAR_BARANG = susun(BARANG), DAFTAR_MASUK = susun(MASUK);

/** Kategori dengan petunjuk paling kuat. Frasa yang lebih panjang menang: "toko obat" mengalahkan "toko". */
function cocokkan(teks: string, daftar: Kata[]): { kategori: string; bobot: number } | null {
  const t = polos(teks), kata = t.trim().split(" ");
  let terbaik: { kategori: string; bobot: number; nilai: number } | null = null;
  for (const k of daftar) {
    const pas = t.includes(` ${k.teks} `), mirip = !pas && k.bobot === 3 && !k.teks.includes(" ") && kata.some((x) => (k.teks.length >= 6 && x.length >= 6 && hampirSama(x, k.teks)) || (k.teks.length >= 5 && x.length >= k.teks.length + 3 && x.startsWith(k.teks)));
    if (!pas && !mirip) continue;
    const nilai = k.bobot * 100 + k.teks.length - (mirip ? 40 : 0);
    if (!terbaik || nilai > terbaik.nilai) terbaik = { kategori: k.kategori, bobot: k.bobot, nilai };
  }
  return terbaik;
}

/** Nama tempat yang jelas menang; kalau tidak, barang dengan nilai belanja terbesar yang menentukan. */
export function tebakKategori(tempat: string, barang: { nama: string; total: number }[] = []): string | undefined {
  const t = cocokkan(tempat, DAFTAR_TEMPAT);
  if (t && t.bobot === 3) return t.kategori;
  const suara: Record<string, number> = {}; let kuat = false;
  for (const b of barang) { const c = cocokkan(b.nama, DAFTAR_BARANG); if (c) { suara[c.kategori] = (suara[c.kategori] ?? 0) + Math.max(1, b.total) * c.bobot; kuat ||= c.bobot === 3; } }
  const juara = Object.entries(suara).sort((a, b) => b[1] - a[1])[0]?.[0];
  return kuat || !t ? juara ?? t?.kategori : t.kategori;
}
export const tebakMasuk = (keterangan: string) => cocokkan(keterangan, DAFTAR_MASUK)?.kategori;
