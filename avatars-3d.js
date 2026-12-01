'use strict';

// ==================== 100 3D CHARACTER AVATARS (50 MALE + 50 FEMALE) ====================
const MALE_JOBS_50 = [
  ['CEO Startup', 'suit', 'glasses', '#0ea5e9', '#1e3a8a'],
  ['Dokter Bedah', 'coat', 'stethoscope', '#10b981', '#065f46'],
  ['Pilot', 'pilot', 'cap', '#38bdf8', '#0f172a'],
  ['Arsitek', 'turtleneck', 'glasses', '#6366f1', '#312e81'],
  ['Software Engineer', 'hoodie', 'headset', '#06b6d4', '#164e63'],
  ['Chef Eksekutif', 'chef', 'chefhat', '#f59e0b', '#92400e'],
  ['Barista', 'apron', 'none', '#d97706', '#451a03'],
  ['Polisi', 'uniform', 'badge', '#3b82f6', '#1e3a8a'],
  ['Tentara', 'camo', 'cap', '#22c55e', '#14532d'],
  ['Hakim', 'robe', 'glasses', '#8b5cf6', '#3b0764'],
  ['Pengacara', 'suit', 'tie', '#475569', '#0f172a'],
  ['Guru', 'shirt', 'glasses', '#0ea5e9', '#0369a1'],
  ['Dosen', 'blazer', 'glasses', '#6366f1', '#1e1b4b'],
  ['Desainer Grafis', 'turtleneck', 'beret', '#ec4899', '#831843'],
  ['Fotografer', 'jacket', 'camera', '#14b8a6', '#134e4a'],
  ['Videografer', 'hoodie', 'cap', '#f43f5e', '#881337'],
  ['Akuntan', 'shirt', 'tie', '#0284c7', '#0c4a6e'],
  ['Konsultan Pajak', 'suit', 'glasses', '#0d9488', '#115e59'],
  ['Petani Modern', 'shirt', 'hat', '#84cc16', '#365314'],
  ['Nelayan', 'hoodie', 'cap', '#06b6d4', '#0e7490'],
  ['Mekanik', 'overall', 'cap', '#f97316', '#7c2d12'],
  ['Teknisi Listrik', 'vest', 'helmet', '#eab308', '#713f12'],
  ['Masinis', 'uniform', 'cap', '#2563eb', '#1e3a8a'],
  ['Nahkoda Kapal', 'pilot', 'cap', '#0ea5e9', '#0c4a6e'],
  ['Apoteker', 'coat', 'glasses', '#10b981', '#064e3b'],
  ['Psikolog', 'blazer', 'glasses', '#a855f7', '#581c87'],
  ['Jurnalis', 'jacket', 'glasses', '#ef4444', '#7f1d1d'],
  ['Penyiar Radio', 'hoodie', 'headset', '#f43f5e', '#9f1239'],
  ['Content Creator', 'hoodie', 'headset', '#8b5cf6', '#4c1d95'],
  ['Trader Saham', 'suit', 'tie', '#10b981', '#065f46'],
  ['Agen Properti', 'blazer', 'tie', '#0ea5e9', '#1e40af'],
  ['Manajer HRD', 'shirt', 'glasses', '#6366f1', '#3730a3'],
  ['Kurir Ekspres', 'jacket', 'cap', '#f97316', '#9a3412'],
  ['Pemadam Kebakaran', 'uniform', 'helmet', '#ef4444', '#991b1b'],
  ['Atlet Sepak Bola', 'jersey', 'none', '#22c55e', '#15803d'],
  ['Pelatih Kebugaran', 'jersey', 'headband', '#06b6d4', '#155e75'],
  ['Musisi', 'jacket', 'headset', '#ec4899', '#9d174d'],
  ['Penulis', 'turtleneck', 'glasses', '#64748b', '#1e293b'],
  ['Pustakawan', 'blazer', 'glasses', '#d97706', '#78350f'],
  ['Ahli Gizi', 'coat', 'none', '#84cc16', '#3f6212'],
  ['Dokter Gigi', 'coat', 'stethoscope', '#14b8a6', '#0f766e'],
  ['Ilmuwan', 'coat', 'glasses', '#3b82f6', '#1d4ed8'],
  ['Astronom', 'turtleneck', 'glasses', '#6366f1', '#1e1b4b'],
  ['Koki Kue', 'chef', 'chefhat', '#f59e0b', '#b45309'],
  ['Tukang Kayu', 'overall', 'cap', '#b45309', '#451a03'],
  ['Penjahit', 'vest', 'glasses', '#a855f7', '#6b21a8'],
  ['Resepsionis Hotel', 'suit', 'tie', '#0ea5e9', '#075985'],
  ['Pramugara', 'suit', 'tie', '#38bdf8', '#1e3a8a'],
  ['Satpam', 'uniform', 'cap', '#1e40af', '#0f172a'],
  ['Investor', 'suit', 'glasses', '#f59e0b', '#78350f']
];

const FEMALE_JOBS_50 = [
  ['Founder UMKM', 'blazer', 'glasses', '#ec4899', '#831843'],
  ['Dokter Umum', 'coat', 'stethoscope', '#10b981', '#065f46'],
  ['Bidan', 'coat', 'badge', '#14b8a6', '#115e59'],
  ['Perawat', 'uniform', 'cap', '#06b6d4', '#164e63'],
  ['Pilot Wanita', 'pilot', 'cap', '#38bdf8', '#0f172a'],
  ['Pramugari', 'suit', 'scarf', '#f43f5e', '#881337'],
  ['Arsitek Interior', 'turtleneck', 'glasses', '#6366f1', '#312e81'],
  ['UI/UX Designer', 'hoodie', 'headset', '#8b5cf6', '#4c1d95'],
  ['Data Analyst', 'blazer', 'glasses', '#0ea5e9', '#1e3a8a'],
  ['Pengacara', 'suit', 'glasses', '#475569', '#0f172a'],
  ['Notaris', 'blazer', 'glasses', '#0284c7', '#0c4a6e'],
  ['Guru TK', 'shirt', 'ribbon', '#f59e0b', '#92400e'],
  ['Dosen Sains', 'coat', 'glasses', '#3b82f6', '#1e40af'],
  ['Chef Pastry', 'chef', 'chefhat', '#f472b6', '#9d174d'],
  ['Florist', 'apron', 'ribbon', '#22c55e', '#14532d'],
  ['Make-up Artist', 'turtleneck', 'beret', '#ec4899', '#9d174d'],
  ['Fashion Designer', 'blazer', 'glasses', '#a855f7', '#581c87'],
  ['Akuntan Publik', 'suit', 'glasses', '#0d9488', '#134e4a'],
  ['Auditor', 'blazer', 'glasses', '#2563eb', '#1e3a8a'],
  ['HR Manager', 'shirt', 'scarf', '#6366f1', '#3730a3'],
  ['Marketing Director', 'blazer', 'none', '#f43f5e', '#9f1239'],
  ['Event Organizer', 'jacket', 'headset', '#f97316', '#9a3412'],
  ['Psikolog Anak', 'shirt', 'glasses', '#14b8a6', '#0f766e'],
  ['Apoteker', 'coat', 'glasses', '#10b981', '#064e3b'],
  ['Dokter Hewan', 'coat', 'stethoscope', '#84cc16', '#365314'],
  ['Penulis Novel', 'turtleneck', 'glasses', '#8b5cf6', '#3b0764'],
  ['Ilustrator', 'hoodie', 'beret', '#ec4899', '#831843'],
  ['Podcaster', 'hoodie', 'headset', '#06b6d4', '#155e75'],
  ['Pengusaha Kuliner', 'apron', 'chefhat', '#f59e0b', '#78350f'],
  ['Barista', 'apron', 'cap', '#d97706', '#451a03'],
  ['Konsultan Keuangan', 'suit', 'glasses', '#0ea5e9', '#0369a1'],
  ['Agen Asuransi', 'blazer', 'scarf', '#3b82f6', '#1d4ed8'],
  ['Atlet Bulutangkis', 'jersey', 'headband', '#22c55e', '#15803d'],
  ['Instruktur Yoga', 'jersey', 'none', '#14b8a6', '#115e59'],
  ['Penari', 'turtleneck', 'ribbon', '#f43f5e', '#881337'],
  ['Penyanyi', 'jacket', 'headset', '#a855f7', '#6b21a8'],
  ['Peneliti Biologi', 'coat', 'glasses', '#10b981', '#065f46'],
  ['Diplomat', 'suit', 'scarf', '#1e40af', '#0f172a'],
  ['Translator', 'blazer', 'glasses', '#06b6d4', '#0e7490'],
  ['Social Media Strategist', 'hoodie', 'glasses', '#ec4899', '#9d174d'],
  ['Manajer Proyek', 'blazer', 'glasses', '#6366f1', '#1e1b4b'],
  ['Product Manager', 'turtleneck', 'glasses', '#0ea5e9', '#0c4a6e'],
  ['Pustakawati', 'shirt', 'glasses', '#d97706', '#78350f'],
  ['Kurator Seni', 'blazer', 'beret', '#8b5cf6', '#4c1d95'],
  ['Pembuat Konten', 'hoodie', 'headset', '#f43f5e', '#be123c'],
  ['Travel Blogger', 'jacket', 'hat', '#06b6d4', '#164e63'],
  ['Konsultan Pendidikan', 'blazer', 'glasses', '#3b82f6', '#1e3a8a'],
  ['Pengusaha Batik', 'shirt', 'scarf', '#b45309', '#451a03'],
  ['Desainer Perhiasan', 'turtleneck', 'glasses', '#a855f7', '#581c87'],
  ['Investor', 'suit', 'glasses', '#f59e0b', '#78350f']
];

const SKINS = ['#fde2c8', '#f5cba7', '#e5b887', '#d2996c', '#a9714b'];
const HAIR_COLORS = ['#1e293b', '#3f2e21', '#5c3a21', '#0f172a', '#7c2d12'];
const OUTFIT_COLORS = ['#0ea5e9', '#1e3a8a', '#10b981', '#6366f1', '#f43f5e', '#f59e0b', '#0d9488', '#8b5cf6', '#334155'];

const AVATARS_3D = [
  ...MALE_JOBS_50.map(([job, outfit, acc, c1, c2], idx) => ({
    id: 'm-' + String(idx + 1).padStart(2, '0'),
    gender: 'male',
    job,
    outfit,
    acc,
    c1,
    c2,
    skin: SKINS[idx % SKINS.length],
    hairColor: HAIR_COLORS[idx % HAIR_COLORS.length],
    hairStyle: idx % 4,
    outfitColor: OUTFIT_COLORS[idx % OUTFIT_COLORS.length]
  })),
  ...FEMALE_JOBS_50.map(([job, outfit, acc, c1, c2], idx) => ({
    id: 'f-' + String(idx + 1).padStart(2, '0'),
    gender: 'female',
    job,
    outfit,
    acc,
    c1,
    c2,
    skin: SKINS[(idx + 1) % SKINS.length],
    hairColor: HAIR_COLORS[(idx + 2) % HAIR_COLORS.length],
    hairStyle: idx % 5, // includes hijab variant
    outfitColor: OUTFIT_COLORS[(idx + 3) % OUTFIT_COLORS.length]
  }))
];

function getAvatarById(id) {
  return AVATARS_3D.find(a => a.id === id) || AVATARS_3D[0];
}

function render3DAvatarSvg(avatarOrId, sizeClass = 'w-12 h-12') {
  const a = typeof avatarOrId === 'string' ? getAvatarById(avatarOrId) : (avatarOrId || AVATARS_3D[0]);
  const uid = 'av-' + a.id + '-' + Math.random().toString(36).slice(2, 6);
  const isFemale = a.gender === 'female';
  const isHijab = isFemale && a.hairStyle === 4;
  const outfitFill = a.outfit === 'coat' ? '#f8fafc' : a.outfit === 'chef' ? '#ffffff' : a.outfitColor;

  const hairBack = isHijab
    ? `<path d="M22 44 C22 20, 78 20, 78 44 L80 74 C68 80, 32 80, 20 74 Z" fill="${a.c2}" />`
    : isFemale
      ? `<path d="M25 46 C24 22, 76 22, 75 46 L77 68 C70 72, 62 66, 60 58 L40 58 C38 66, 30 72, 23 68 Z" fill="${a.hairColor}" />`
      : '';

  const hairFront = isHijab
    ? `<path d="M28 40 C30 22, 70 22, 72 40 C66 32, 34 32, 28 40 Z" fill="${a.c1}" opacity="0.85" />`
    : isFemale
      ? `<path d="M29 41 C31 24, 69 24, 71 41 C63 31, 48 33, 44 37 C38 33, 33 36, 29 41 Z" fill="${a.hairColor}" />`
      : `<path d="M30 40 C30 22, 70 22, 70 40 C65 30, 52 28, 44 32 C37 29, 32 34, 30 40 Z" fill="${a.hairColor}" />`;

  let accSvg = '';
  if (a.acc === 'glasses') {
    accSvg = `<g stroke="#1e293b" stroke-width="2" fill="rgba(255,255,255,0.22)">
      <rect x="34" y="42" width="13" height="9" rx="3" />
      <rect x="53" y="42" width="13" height="9" rx="3" />
      <line x1="47" y1="46" x2="53" y2="46" />
    </g>`;
  } else if (a.acc === 'headset') {
    accSvg = `<g>
      <path d="M27 46 C27 25, 73 25, 73 46" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round" />
      <rect x="24" y="41" width="6" height="12" rx="3" fill="#38bdf8" />
      <rect x="70" y="41" width="6" height="12" rx="3" fill="#38bdf8" />
    </g>`;
  } else if (a.acc === 'chefhat') {
    accSvg = `<path d="M33 27 C29 18, 40 14, 50 16 C60 14, 71 18, 67 27 L65 33 L35 33 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2" />`;
  } else if (a.acc === 'cap' || a.acc === 'helmet') {
    const capCol = a.acc === 'helmet' ? '#facc15' : a.c2;
    accSvg = `<path d="M29 36 C31 21, 69 21, 71 36 Z" fill="${capCol}" /><rect x="28" y="33" width="46" height="4.5" rx="2" fill="${a.c1}" />`;
  } else if (a.acc === 'stethoscope') {
    accSvg = `<path d="M38 66 C38 78, 62 78, 62 66" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" /><circle cx="50" cy="77" r="3" fill="#38bdf8" />`;
  } else if (a.acc === 'tie') {
    accSvg = `<polygon points="50,67 47,76 50,86 53,76" fill="#ef4444" />`;
  } else if (a.acc === 'beret') {
    accSvg = `<ellipse cx="48" cy="27" rx="19" ry="7" transform="rotate(-10 48 27)" fill="#f43f5e" />`;
  } else if (a.acc === 'ribbon') {
    accSvg = `<circle cx="67" cy="30" r="4" fill="#f472b6" /><circle cx="72" cy="33" r="3" fill="#ec4899" />`;
  }

  return `
    <svg viewBox="0 0 100 100" class="${sizeClass} shrink-0 drop-shadow-md select-none" aria-label="${a.job}">
      <defs>
        <radialGradient id="${uid}-bg" cx="32%" cy="28%" r="75%">
          <stop offset="0%" stop-color="${a.c1}" />
          <stop offset="100%" stop-color="${a.c2}" />
        </radialGradient>
        <radialGradient id="${uid}-skin" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#fff3e6" stop-opacity="0.35" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.12" />
        </radialGradient>
        <linearGradient id="${uid}-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </linearGradient>
      </defs>
      <!-- 3D Sphere Backdrop -->
      <circle cx="50" cy="50" r="48" fill="url(#${uid}-bg)" />
      <ellipse cx="40" cy="24" rx="26" ry="13" fill="url(#${uid}-shine)" />
      <!-- Shoulders / Outfit -->
      ${hairBack}
      <path d="M20 88 C23 68, 36 64, 50 64 C64 64, 77 68, 80 88 A48 48 0 0 1 20 88 Z" fill="${outfitFill}" />
      <path d="M42 64 L50 74 L58 64 Z" fill="rgba(255,255,255,0.6)" />
      <!-- Neck -->
      <rect x="44" y="56" width="12" height="12" rx="5" fill="${a.skin}" />
      <!-- 3D Head -->
      <ellipse cx="50" cy="44" rx="18" ry="20" fill="${a.skin}" />
      <ellipse cx="50" cy="44" rx="18" ry="20" fill="url(#${uid}-skin)" />
      <!-- Cheeks -->
      <circle cx="38" cy="49" r="3.2" fill="#fb7185" opacity="0.28" />
      <circle cx="62" cy="49" r="3.2" fill="#fb7185" opacity="0.28" />
      <!-- Eyes & Smile -->
      <circle cx="42" cy="45" r="2.3" fill="#0f172a" />
      <circle cx="58" cy="45" r="2.3" fill="#0f172a" />
      <circle cx="42.8" cy="44.2" r="0.8" fill="#ffffff" />
      <circle cx="58.8" cy="44.2" r="0.8" fill="#ffffff" />
      <path d="M44 53 Q50 58 56 53" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round" />
      ${hairFront}
      ${accSvg}
      <!-- Glass Rim -->
      <circle cx="50" cy="50" r="47.2" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />
    </svg>
  `;
}
