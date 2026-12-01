'use strict';

// ==================== 100 REAL 3D PIXAR-STYLE CHARACTERS (50 MALE + 50 FEMALE) ====================
const MALE_JOBS_50 = [
  'CEO Startup', 'Dokter Bedah', 'Pilot', 'Arsitek',
  'Software Engineer', 'Chef Eksekutif', 'Barista', 'Polisi',
  'Tentara', 'Hakim', 'Pengacara', 'Guru',
  'Dosen', 'Desainer Grafis', 'Fotografer', 'Videografer',
  'Akuntan', 'Konsultan Pajak', 'Petani Modern', 'Nelayan',
  'Mekanik', 'Teknisi Listrik', 'Masinis', 'Nahkoda Kapal',
  'Apoteker', 'Psikolog', 'Jurnalis', 'Penyiar Radio',
  'Content Creator', 'Trader Saham', 'Agen Properti', 'Manajer HRD',
  'Kurir Ekspres', 'Pemadam Kebakaran', 'Atlet Sepak Bola', 'Pelatih Kebugaran',
  'Musisi', 'Penulis', 'Pustakawan', 'Ahli Gizi',
  'Dokter Gigi', 'Ilmuwan', 'Astronom', 'Koki Kue',
  'Tukang Kayu', 'Penjahit', 'Resepsionis Hotel', 'Pramugara',
  'Satpam', 'Investor'
];

const FEMALE_JOBS_50 = [
  'Founder UMKM', 'Dokter Umum', 'Bidan', 'Perawat',
  'Pilot Wanita', 'Pramugari', 'Arsitek Interior', 'UI/UX Designer',
  'Data Analyst', 'Pengacara', 'Notaris', 'Guru TK',
  'Dosen Sains', 'Chef Pastry', 'Florist', 'Make-up Artist',
  'Fashion Designer', 'Akuntan Publik', 'Auditor', 'HR Manager',
  'Marketing Director', 'Event Organizer', 'Psikolog Anak', 'Apoteker',
  'Dokter Hewan', 'Penulis Novel', 'Ilustrator', 'Podcaster',
  'Pengusaha Kuliner', 'Barista', 'Konsultan Keuangan', 'Agen Asuransi',
  'Atlet Bulutangkis', 'Instruktur Yoga', 'Penari', 'Penyanyi',
  'Peneliti Biologi', 'Diplomat', 'Translator', 'Social Media Strategist',
  'Manajer Proyek', 'Product Manager', 'Pustakawati', 'Kurator Seni',
  'Pembuat Konten', 'Travel Blogger', 'Desainer Perhiasan', 'Investor',
  'Teknisi Lab', 'Kurir Logistik'
];

const AVATARS_3D = [
  ...MALE_JOBS_50.map((job, idx) => {
    const id = 'm-' + String(idx + 1).padStart(2, '0');
    return { id, gender: 'male', job, src: 'avatars/' + id + '.png' };
  }),
  ...FEMALE_JOBS_50.map((job, idx) => {
    const id = 'f-' + String(idx + 1).padStart(2, '0');
    return { id, gender: 'female', job, src: 'avatars/' + id + '.png' };
  })
];

function getAvatarById(id) {
  return AVATARS_3D.find(a => a.id === id) || AVATARS_3D[0];
}

function render3DAvatarSvg(avatarOrId, sizeClass = 'w-14 h-14') {
  const a = typeof avatarOrId === 'string' ? getAvatarById(avatarOrId) : (avatarOrId || AVATARS_3D[0]);
  const safeJob = String(a.job || 'Avatar 3D').replace(/"/g, '&quot;');
  return `<img src="${a.src}" alt="${safeJob}" loading="lazy" class="${sizeClass} shrink-0 object-contain drop-shadow-md select-none pointer-events-none" />`;
}
