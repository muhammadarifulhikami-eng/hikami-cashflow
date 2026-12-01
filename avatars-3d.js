'use strict';

// ==================== 100 PIXAR-STYLE 3D BUST AVATARS (50 MALE + 50 FEMALE) ====================
// Each entry: [job, outfit, headAcc, prop, c1, c2, hasBeard]
const MALE_JOBS_50 = [
  ['CEO Startup', 'suit', 'none', 'laptop', '#38bdf8', '#1e3a8a', true],
  ['Dokter Bedah', 'coat', 'none', 'stethoscope', '#10b981', '#065f46', false],
  ['Pilot', 'pilot', 'cap', 'clipboard', '#0ea5e9', '#0f172a', false],
  ['Arsitek', 'vest', 'helmet', 'clipboard', '#f59e0b', '#92400e', true],
  ['Software Engineer', 'hoodie', 'headset', 'laptop', '#06b6d4', '#164e63', false],
  ['Chef Eksekutif', 'chef', 'chefhat', 'coffee', '#f97316', '#9a3412', true],
  ['Barista', 'apron', 'cap', 'coffee', '#d97706', '#451a03', true],
  ['Polisi', 'uniform', 'cap', 'clipboard', '#3b82f6', '#1e3a8a', false],
  ['Tentara', 'camo', 'helmet', 'none', '#22c55e', '#14532d', true],
  ['Hakim', 'suit', 'glasses', 'clipboard', '#8b5cf6', '#3b0764', true],
  ['Pengacara', 'suit', 'glasses', 'briefcase', '#475569', '#0f172a', false],
  ['Guru', 'shirt', 'glasses', 'clipboard', '#0ea5e9', '#0369a1', false],
  ['Dosen', 'suit', 'glasses', 'laptop', '#6366f1', '#1e1b4b', true],
  ['Desainer Grafis', 'hoodie', 'beret', 'tablet', '#ec4899', '#831843', false],
  ['Fotografer', 'shirt', 'none', 'camera', '#14b8a6', '#134e4a', true],
  ['Videografer', 'hoodie', 'cap', 'camera', '#f43f5e', '#881337', false],
  ['Akuntan', 'suit', 'glasses', 'laptop', '#0284c7', '#0c4a6e', false],
  ['Konsultan Pajak', 'suit', 'glasses', 'tablet', '#0d9488', '#115e59', true],
  ['Petani Modern', 'overall', 'hat', 'clipboard', '#84cc16', '#365314', true],
  ['Nelayan', 'hoodie', 'cap', 'none', '#06b6d4', '#0e7490', true],
  ['Mekanik', 'overall', 'goggles', 'wrench', '#475569', '#1e293b', true],
  ['Teknisi Listrik', 'vest', 'helmet', 'tablet', '#eab308', '#713f12', false],
  ['Masinis', 'uniform', 'cap', 'clipboard', '#2563eb', '#1e3a8a', true],
  ['Nahkoda Kapal', 'pilot', 'cap', 'none', '#0ea5e9', '#0c4a6e', true],
  ['Apoteker', 'coat', 'glasses', 'clipboard', '#10b981', '#064e3b', false],
  ['Psikolog', 'suit', 'glasses', 'clipboard', '#a855f7', '#581c87', true],
  ['Jurnalis', 'shirt', 'glasses', 'mic', '#ef4444', '#7f1d1d', false],
  ['Penyiar Radio', 'hoodie', 'headset', 'mic', '#f43f5e', '#9f1239', false],
  ['Content Creator', 'hoodie', 'headset', 'camera', '#8b5cf6', '#4c1d95', false],
  ['Trader Saham', 'suit', 'none', 'laptop', '#10b981', '#065f46', false],
  ['Agen Properti', 'suit', 'none', 'tablet', '#0ea5e9', '#1e40af', true],
  ['Manajer HRD', 'shirt', 'glasses', 'clipboard', '#6366f1', '#3730a3', false],
  ['Kurir Ekspres', 'polo', 'cap', 'box', '#92400e', '#451a03', false],
  ['Pemadam Kebakaran', 'vest', 'helmet', 'wrench', '#ef4444', '#991b1b', true],
  ['Atlet Sepak Bola', 'polo', 'none', 'none', '#22c55e', '#15803d', false],
  ['Pelatih Kebugaran', 'polo', 'cap', 'clipboard', '#06b6d4', '#155e75', true],
  ['Musisi', 'hoodie', 'headset', 'mic', '#ec4899', '#9d174d', true],
  ['Penulis', 'shirt', 'glasses', 'laptop', '#64748b', '#1e293b', true],
  ['Pustakawan', 'shirt', 'glasses', 'clipboard', '#d97706', '#78350f', false],
  ['Ahli Gizi', 'coat', 'none', 'clipboard', '#84cc16', '#3f6212', false],
  ['Dokter Gigi', 'coat', 'glasses', 'stethoscope', '#14b8a6', '#0f766e', false],
  ['Ilmuwan', 'coat', 'goggles', 'tablet', '#3b82f6', '#1d4ed8', true],
  ['Astronom', 'shirt', 'glasses', 'tablet', '#6366f1', '#1e1b4b', true],
  ['Koki Kue', 'chef', 'chefhat', 'coffee', '#f59e0b', '#b45309', false],
  ['Tukang Kayu', 'overall', 'cap', 'wrench', '#b45309', '#451a03', true],
  ['Penjahit', 'vest', 'glasses', 'none', '#a855f7', '#6b21a8', true],
  ['Resepsionis Hotel', 'suit', 'none', 'tablet', '#0ea5e9', '#075985', false],
  ['Pramugara', 'suit', 'none', 'coffee', '#38bdf8', '#1e3a8a', false],
  ['Satpam', 'uniform', 'cap', 'tablet', '#1e40af', '#0f172a', true],
  ['Investor', 'suit', 'glasses', 'laptop', '#f59e0b', '#78350f', true]
];

const FEMALE_JOBS_50 = [
  ['Founder UMKM', 'suit', 'glasses', 'laptop', '#ec4899', '#831843', false],
  ['Dokter Umum', 'coat', 'none', 'stethoscope', '#10b981', '#065f46', false],
  ['Bidan', 'coat', 'none', 'clipboard', '#14b8a6', '#115e59', false],
  ['Perawat', 'uniform', 'cap', 'stethoscope', '#06b6d4', '#164e63', false],
  ['Pilot Wanita', 'pilot', 'cap', 'clipboard', '#38bdf8', '#0f172a', false],
  ['Pramugari', 'suit', 'none', 'coffee', '#f43f5e', '#881337', false],
  ['Arsitek Interior', 'vest', 'helmet', 'clipboard', '#f59e0b', '#92400e', false],
  ['UI/UX Designer', 'hoodie', 'headset', 'laptop', '#8b5cf6', '#4c1d95', false],
  ['Data Analyst', 'suit', 'glasses', 'laptop', '#0ea5e9', '#1e3a8a', false],
  ['Pengacara', 'suit', 'glasses', 'briefcase', '#475569', '#0f172a', false],
  ['Notaris', 'suit', 'glasses', 'clipboard', '#0284c7', '#0c4a6e', false],
  ['Guru TK', 'shirt', 'ribbon', 'clipboard', '#f59e0b', '#92400e', false],
  ['Dosen Sains', 'coat', 'glasses', 'tablet', '#3b82f6', '#1e40af', false],
  ['Chef Pastry', 'chef', 'chefhat', 'coffee', '#f472b6', '#9d174d', false],
  ['Florist', 'apron', 'ribbon', 'none', '#22c55e', '#14532d', false],
  ['Make-up Artist', 'shirt', 'beret', 'none', '#ec4899', '#9d174d', false],
  ['Fashion Designer', 'suit', 'glasses', 'tablet', '#a855f7', '#581c87', false],
  ['Akuntan Publik', 'suit', 'glasses', 'laptop', '#0d9488', '#134e4a', false],
  ['Auditor', 'suit', 'glasses', 'clipboard', '#2563eb', '#1e3a8a', false],
  ['HR Manager', 'shirt', 'none', 'clipboard', '#6366f1', '#3730a3', false],
  ['Marketing Director', 'suit', 'none', 'mic', '#f43f5e', '#9f1239', false],
  ['Event Organizer', 'vest', 'headset', 'tablet', '#f97316', '#9a3412', false],
  ['Psikolog Anak', 'shirt', 'glasses', 'clipboard', '#14b8a6', '#0f766e', false],
  ['Apoteker', 'coat', 'glasses', 'clipboard', '#10b981', '#064e3b', false],
  ['Dokter Hewan', 'coat', 'none', 'stethoscope', '#84cc16', '#365314', false],
  ['Penulis Novel', 'shirt', 'glasses', 'laptop', '#8b5cf6', '#3b0764', false],
  ['Ilustrator', 'hoodie', 'beret', 'tablet', '#ec4899', '#831843', false],
  ['Podcaster', 'hoodie', 'headset', 'mic', '#06b6d4', '#155e75', false],
  ['Pengusaha Kuliner', 'apron', 'chefhat', 'coffee', '#f59e0b', '#78350f', false],
  ['Barista', 'apron', 'cap', 'coffee', '#d97706', '#451a03', false],
  ['Konsultan Keuangan', 'suit', 'glasses', 'laptop', '#0ea5e9', '#0369a1', false],
  ['Agen Asuransi', 'suit', 'none', 'tablet', '#3b82f6', '#1d4ed8', false],
  ['Atlet Bulutangkis', 'polo', 'none', 'none', '#22c55e', '#15803d', false],
  ['Instruktur Yoga', 'polo', 'none', 'none', '#14b8a6', '#115e59', false],
  ['Penari', 'shirt', 'ribbon', 'none', '#f43f5e', '#881337', false],
  ['Penyanyi', 'hoodie', 'headset', 'mic', '#a855f7', '#6b21a8', false],
  ['Peneliti Biologi', 'coat', 'goggles', 'tablet', '#10b981', '#065f46', false],
  ['Diplomat', 'suit', 'none', 'briefcase', '#1e40af', '#0f172a', false],
  ['Translator', 'shirt', 'glasses', 'laptop', '#06b6d4', '#0e7490', false],
  ['Social Media Strategist', 'hoodie', 'glasses', 'camera', '#ec4899', '#9d174d', false],
  ['Manajer Proyek', 'vest', 'helmet', 'clipboard', '#6366f1', '#1e1b4b', false],
  ['Product Manager', 'shirt', 'glasses', 'laptop', '#0ea5e9', '#0c4a6e', false],
  ['Pustakawati', 'shirt', 'glasses', 'clipboard', '#d97706', '#78350f', false],
  ['Kurator Seni', 'suit', 'beret', 'camera', '#8b5cf6', '#4c1d95', false],
  ['Pembuat Konten', 'hoodie', 'headset', 'camera', '#f43f5e', '#be123c', false],
  ['Travel Blogger', 'polo', 'cap', 'camera', '#06b6d4', '#164e63', false],
  ['Kurir Logistik', 'polo', 'cap', 'box', '#16a34a', '#14532d', false],
  ['Teknisi Lab', 'uniform', 'goggles', 'tablet', '#2563eb', '#1e3a8a', false],
  ['Desainer Perhiasan', 'shirt', 'glasses', 'wrench', '#a855f7', '#581c87', false],
  ['Investor', 'suit', 'glasses', 'laptop', '#f59e0b', '#78350f', false]
];

const SKINS = ['#f9d5b7', '#f0bfa0', '#e0a984', '#c68863', '#9d6443'];
const HAIR_COLORS = ['#1e293b', '#4a3222', '#78350f', '#0f172a', '#eab308', '#94a3b8'];
const OUTFIT_COLORS = ['#2563eb', '#0ea5e9', '#10b981', '#6366f1', '#f43f5e', '#f59e0b', '#0d9488', '#475569', '#8b5cf6'];

const AVATARS_3D = [
  ...MALE_JOBS_50.map(([job, outfit, headAcc, prop, c1, c2, hasBeard], idx) => ({
    id: 'm-' + String(idx + 1).padStart(2, '0'),
    gender: 'male',
    job,
    outfit,
    headAcc,
    prop,
    c1,
    c2,
    hasBeard,
    skin: SKINS[idx % SKINS.length],
    hairColor: HAIR_COLORS[idx % HAIR_COLORS.length],
    hairStyle: idx % 4,
    outfitColor: OUTFIT_COLORS[idx % OUTFIT_COLORS.length]
  })),
  ...FEMALE_JOBS_50.map(([job, outfit, headAcc, prop, c1, c2, hasBeard], idx) => ({
    id: 'f-' + String(idx + 1).padStart(2, '0'),
    gender: 'female',
    job,
    outfit,
    headAcc,
    prop,
    c1,
    c2,
    hasBeard,
    skin: SKINS[(idx + 1) % SKINS.length],
    hairColor: HAIR_COLORS[(idx + 2) % HAIR_COLORS.length],
    hairStyle: idx % 5, // 4 = hijab
    outfitColor: OUTFIT_COLORS[(idx + 3) % OUTFIT_COLORS.length]
  }))
];

function getAvatarById(id) {
  return AVATARS_3D.find(a => a.id === id) || AVATARS_3D[0];
}

function render3DAvatarSvg(avatarOrId, sizeClass = 'w-14 h-14') {
  const a = typeof avatarOrId === 'string' ? getAvatarById(avatarOrId) : (avatarOrId || AVATARS_3D[0]);
  const uid = 'av3d-' + a.id + '-' + Math.random().toString(36).slice(2, 6);
  const isFemale = a.gender === 'female';
  const isHijab = isFemale && a.hairStyle === 4;
  const outfitFill = a.outfit === 'coat' ? '#f8fafc'
    : a.outfit === 'chef' ? '#ffffff'
    : a.outfit === 'suit' ? '#1e293b'
    : a.outfit === 'vest' ? '#2563eb'
    : a.outfitColor;

  // Back hair / bun / ponytail / hijab
  let hairBack = '';
  if (isHijab) {
    hairBack = `<path d="M26 42 C24 14, 76 14, 74 42 L78 72 C64 78, 36 78, 22 72 Z" fill="${a.c2}" />`;
  } else if (isFemale) {
    hairBack = `
      <circle cx="50" cy="18" r="10" fill="${a.hairColor}" />
      <path d="M27 42 C26 17, 74 17, 73 42 L76 66 C69 70, 62 66, 60 56 L40 56 C38 66, 31 70, 24 66 Z" fill="${a.hairColor}" />
    `;
  }

  // Front hair
  const hairFront = isHijab
    ? `<path d="M30 39 C34 20, 66 20, 70 39 C62 31, 38 31, 30 39 Z" fill="${a.c1}" opacity="0.9" />`
    : isFemale
      ? `<path d="M31 39 C32 19, 68 19, 69 39 C62 28, 52 29, 46 34 C40 29, 34 33, 31 39 Z" fill="${a.hairColor}" />`
      : `<path d="M31 38 C31 17, 69 17, 69 38 C64 26, 54 24, 46 28 C38 25, 34 30, 31 38 Z" fill="${a.hairColor}" />`;

  // Beard for male characters
  const beardSvg = a.hasBeard
    ? `<path d="M35 46 C35 58, 65 58, 65 46 C63 51, 56 54, 50 54 C44 54, 37 51, 35 46 Z" fill="${a.hairColor}" opacity="0.92" />`
    : '';

  // Head accessories (helmet, cap, chefhat, glasses, goggles, headset, beret, ribbon)
  let headAccSvg = '';
  if (a.headAcc === 'helmet') {
    headAccSvg = `
      <path d="M28 32 C30 14, 70 14, 72 32 Z" fill="url(#${uid}-helmet)" />
      <rect x="26" y="30" width="48" height="4.5" rx="2.2" fill="#f59e0b" />
      <rect x="46" y="16" width="8" height="14" rx="3" fill="rgba(255,255,255,0.28)" />
    `;
  } else if (a.headAcc === 'cap') {
    headAccSvg = `
      <path d="M29 33 C31 17, 69 17, 71 33 Z" fill="${a.c2}" />
      <path d="M29 31 Q50 35 74 32 Q62 28 29 31 Z" fill="${a.c1}" />
    `;
  } else if (a.headAcc === 'chefhat') {
    headAccSvg = `
      <path d="M33 25 C28 14, 40 10, 50 12 C60 10, 72 14, 67 25 L65 31 L35 31 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2" />
    `;
  } else if (a.headAcc === 'hat') {
    headAccSvg = `
      <ellipse cx="50" cy="29" rx="26" ry="5" fill="#d97706" />
      <path d="M35 28 C36 17, 64 17, 65 28 Z" fill="#b45309" />
    `;
  } else if (a.headAcc === 'beret') {
    headAccSvg = `<ellipse cx="48" cy="24" rx="19" ry="7" transform="rotate(-10 48 24)" fill="#f43f5e" />`;
  } else if (a.headAcc === 'ribbon') {
    headAccSvg = `<circle cx="67" cy="27" r="4.2" fill="#f472b6" /><circle cx="72" cy="30" r="3" fill="#ec4899" />`;
  }

  if (a.headAcc === 'glasses') {
    headAccSvg += `
      <g stroke="#0f172a" stroke-width="1.8" fill="rgba(255,255,255,0.26)">
        <rect x="35" y="38" width="12.5" height="8.5" rx="3" />
        <rect x="52.5" y="38" width="12.5" height="8.5" rx="3" />
        <line x1="47.5" y1="42" x2="52.5" y2="42" />
      </g>
    `;
  } else if (a.headAcc === 'goggles') {
    headAccSvg += `
      <g stroke="#334155" stroke-width="1.8" fill="rgba(186,230,253,0.45)">
        <rect x="34" y="25" width="14" height="8" rx="3.5" />
        <rect x="52" y="25" width="14" height="8" rx="3.5" />
        <line x1="48" y1="29" x2="52" y2="29" />
      </g>
    `;
  } else if (a.headAcc === 'headset') {
    headAccSvg += `
      <path d="M29 42 C29 22, 71 22, 71 42" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round" />
      <rect x="26" y="38" width="5.5" height="11" rx="2.7" fill="#38bdf8" />
      <rect x="68.5" y="38" width="5.5" height="11" rx="2.7" fill="#38bdf8" />
    `;
  }

  // Outfit details (safety vest, tie, apron, collar)
  let outfitDetail = `<path d="M43 60 L50 70 L57 60 Z" fill="#ffffff" opacity="0.88" />`;
  if (a.outfit === 'vest') {
    outfitDetail += `
      <path d="M31 62 L39 62 L41 88 L28 88 Z" fill="#f97316" />
      <path d="M61 62 L69 62 L72 88 L59 88 Z" fill="#f97316" />
      <rect x="30" y="75" width="10" height="3" fill="#fef08a" />
      <rect x="60" y="75" width="10" height="3" fill="#fef08a" />
    `;
  } else if (a.outfit === 'suit') {
    outfitDetail += `<polygon points="50,62 47.5,73 50,83 52.5,73" fill="${a.c1}" />`;
  } else if (a.outfit === 'apron') {
    outfitDetail += `<path d="M35 64 L65 64 L67 88 L33 88 Z" fill="#b45309" opacity="0.9" />`;
  }

  // Arms & Profession Props (3D hands holding laptop, camera, wrench, clipboard, box, tablet, mic, coffee, stethoscope)
  let armsAndProp = '';
  if (a.prop === 'laptop') {
    armsAndProp = `
      <rect x="33" y="69" width="34" height="20" rx="3" fill="#cbd5e1" stroke="#94a3b8" stroke-width="1.2" />
      <circle cx="50" cy="79" r="2.2" fill="#64748b" />
      <circle cx="31" cy="83" r="4.5" fill="${a.skin}" />
      <circle cx="69" cy="83" r="4.5" fill="${a.skin}" />
    `;
  } else if (a.prop === 'camera') {
    armsAndProp = `
      <rect x="36" y="70" width="28" height="17" rx="4" fill="#1e293b" />
      <rect x="44" y="67" width="12" height="4" rx="1.5" fill="#334155" />
      <circle cx="50" cy="78.5" r="6" fill="#475569" stroke="#94a3b8" stroke-width="1.5" />
      <circle cx="50" cy="78.5" r="3" fill="#38bdf8" />
      <circle cx="34" cy="79" r="4.5" fill="${a.skin}" />
      <circle cx="66" cy="79" r="4.5" fill="${a.skin}" />
    `;
  } else if (a.prop === 'wrench') {
    armsAndProp = `
      <g transform="rotate(-18 28 76)">
        <rect x="25" y="64" width="5.5" height="22" rx="2.5" fill="#94a3b8" />
        <circle cx="27.8" cy="63" r="5" fill="#cbd5e1" />
      </g>
      <circle cx="29" cy="80" r="4.8" fill="${a.skin}" />
      <circle cx="71" cy="82" r="4.8" fill="${a.skin}" />
    `;
  } else if (a.prop === 'clipboard') {
    armsAndProp = `
      <rect x="61" y="64" width="18" height="23" rx="2.5" fill="#a16207" />
      <rect x="63" y="67" width="14" height="18" rx="1" fill="#fefce8" />
      <rect x="66" y="62" width="8" height="3.5" rx="1" fill="#64748b" />
      <circle cx="60" cy="78" r="4.5" fill="${a.skin}" />
    `;
  } else if (a.prop === 'box') {
    armsAndProp = `
      <rect x="35" y="70" width="30" height="19" rx="2.5" fill="#d97706" />
      <rect x="47" y="70" width="6" height="19" fill="#fde68a" opacity="0.7" />
      <circle cx="33" cy="80" r="4.8" fill="${a.skin}" />
      <circle cx="67" cy="80" r="4.8" fill="${a.skin}" />
    `;
  } else if (a.prop === 'tablet') {
    armsAndProp = `
      <rect x="59" y="66" width="19" height="23" rx="3" fill="#0f172a" />
      <rect x="61" y="68" width="15" height="19" rx="1.5" fill="#38bdf8" opacity="0.85" />
      <circle cx="58" cy="79" r="4.5" fill="${a.skin}" />
    `;
  } else if (a.prop === 'mic') {
    armsAndProp = `
      <rect x="68" y="72" width="4" height="15" rx="2" fill="#334155" />
      <ellipse cx="70" cy="68" rx="4.8" ry="6" fill="#0f172a" />
      <circle cx="70" cy="81" r="4.5" fill="${a.skin}" />
    `;
  } else if (a.prop === 'coffee') {
    armsAndProp = `
      <rect x="63" y="70" width="14" height="16" rx="2.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />
      <rect x="63" y="74" width="14" height="5" fill="#92400e" />
      <circle cx="62" cy="79" r="4.5" fill="${a.skin}" />
    `;
  } else if (a.prop === 'stethoscope') {
    armsAndProp = `
      <path d="M38 61 C38 75, 62 75, 62 61" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round" />
      <circle cx="50" cy="74" r="3.5" fill="#38bdf8" stroke="#e2e8f0" stroke-width="1" />
    `;
  } else if (a.prop === 'briefcase') {
    armsAndProp = `
      <rect x="37" y="73" width="26" height="16" rx="3" fill="#78350f" />
      <rect x="46" y="70" width="8" height="3.5" rx="1" fill="#451a03" />
      <circle cx="50" cy="80" r="2" fill="#facc15" />
    `;
  }

  return `
    <svg viewBox="0 0 100 100" class="${sizeClass} shrink-0 select-none drop-shadow-md" aria-label="${a.job}">
      <defs>
        <radialGradient id="${uid}-aura" cx="35%" cy="25%" r="75%">
          <stop offset="0%" stop-color="${a.c1}" stop-opacity="0.22" />
          <stop offset="100%" stop-color="${a.c2}" stop-opacity="0.08" />
        </radialGradient>
        <linearGradient id="${uid}-torso" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${outfitFill}" />
          <stop offset="100%" stop-color="#0f172a" stop-opacity="0.35" />
        </linearGradient>
        <radialGradient id="${uid}-face" cx="36%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.14" />
        </radialGradient>
        <linearGradient id="${uid}-helmet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde047" />
          <stop offset="100%" stop-color="#eab308" />
        </linearGradient>
      </defs>
      <!-- Soft Studio Backdrop + Floor Shadow -->
      <circle cx="50" cy="50" r="47" fill="url(#${uid}-aura)" />
      <ellipse cx="50" cy="90" rx="28" ry="4.5" fill="rgba(15,23,42,0.16)" />

      <!-- Back Hair -->
      ${hairBack}

      <!-- 3D Torso / Shoulders -->
      <path d="M22 87 C24 65, 36 60, 50 60 C64 60, 76 65, 78 87 C69 90, 31 90, 22 87 Z" fill="${outfitFill}" />
      <path d="M22 87 C24 65, 36 60, 50 60 C64 60, 76 65, 78 87 C69 90, 31 90, 22 87 Z" fill="url(#${uid}-torso)" opacity="0.35" />
      ${outfitDetail}

      <!-- Neck & Ears -->
      <rect x="44" y="52" width="12" height="11" rx="5" fill="${a.skin}" />
      <circle cx="32.5" cy="43" r="4" fill="${a.skin}" />
      <circle cx="67.5" cy="43" r="4" fill="${a.skin}" />

      <!-- 3D Head -->
      <ellipse cx="50" cy="41" rx="17" ry="19" fill="${a.skin}" />
      <ellipse cx="50" cy="41" rx="17" ry="19" fill="url(#${uid}-face)" />

      <!-- Eyebrows, Eyes, Nose, Cheeks, Smile -->
      <path d="M38 36 Q42 34.5 45 36" fill="none" stroke="${a.hairColor}" stroke-width="1.6" stroke-linecap="round" />
      <path d="M55 36 Q58 34.5 62 36" fill="none" stroke="${a.hairColor}" stroke-width="1.6" stroke-linecap="round" />
      <circle cx="42" cy="41.5" r="2.2" fill="#0f172a" />
      <circle cx="58" cy="41.5" r="2.2" fill="#0f172a" />
      <circle cx="42.7" cy="40.7" r="0.8" fill="#ffffff" />
      <circle cx="58.7" cy="40.7" r="0.8" fill="#ffffff" />
      <path d="M49 44 Q50 47 51.5 45.5" fill="none" stroke="rgba(124,45,18,0.45)" stroke-width="1.4" stroke-linecap="round" />
      <circle cx="38.5" cy="46.5" r="3" fill="#fb7185" opacity="0.28" />
      <circle cx="61.5" cy="46.5" r="3" fill="#fb7185" opacity="0.28" />
      ${beardSvg}
      <path d="M44.5 50.5 Q50 54.5 55.5 50.5" fill="none" stroke="#9a3412" stroke-width="1.8" stroke-linecap="round" />

      <!-- Front Hair & Accessories -->
      ${hairFront}
      ${headAccSvg}

      <!-- Arms & Profession Props -->
      ${armsAndProp}
    </svg>
  `;
}
