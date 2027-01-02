'use strict';
/* EDIT THESE WHEN THE COIN IS LIVE. Empty links show as "Soon". */
const CONFIG = {
  contract: '',   // Solana contract address: also builds the pump.fun and chart links
  x: ''           // https://x.com/...
};
/* flag: [direction, ...colours]. Simplified on purpose: three blocks per flag. */
const FLAGS = {
  us: 'linear-gradient(#2a3f8f,#2a3f8f) 0 0/46% 56% no-repeat,repeating-linear-gradient(180deg,#d22f3c 0 15%,#fff 15% 30%)', il: ['h', '#fff', '#2563c9', '#fff'], ir: ['h', '#1f9d4d', '#fff', '#d22f3c'], ua: ['h', '#2f6fe0', '#ffd23f'], ru: ['h', '#fff', '#2f4fc0', '#d22f3c'],
  ps: ['h', '#15171d', '#fff', '#1f9d4d'], ye: ['h', '#d22f3c', '#fff', '#15171d'], sa: ['h', '#137a3c', '#fff', '#137a3c'], cu: ['h', '#2a4fb0', '#fff', '#d22f3c'], sd: ['h', '#d22f3c', '#fff', '#15171d'], lb: ['h', '#d22f3c', '#fff', '#d22f3c'],
  bd: ['h', '#137a5a', '#e0314a', '#137a5a'], cd: ['h', '#2f8fe0', '#ffd23f', '#d22f3c'], ng: ['v', '#1f9d4d', '#fff', '#1f9d4d'], co: ['h', '#ffd23f', '#2a4fb0', '#d22f3c'], mz: ['h', '#137a5a', '#15171d', '#ffd23f'], bf: ['h', '#d22f3c', '#1f9d4d'], ss: ['h', '#15171d', '#d22f3c', '#1f9d4d'],
  af: ['v', '#15171d', '#d22f3c', '#1f9d4d'], pk: ['v', '#fff', '#0f6b3a', '#0f6b3a'], sy: ['h', '#1f9d4d', '#fff', '#15171d'], ht: ['h', '#2a4fb0', '#d22f3c'], et: ['h', '#1f9d4d', '#ffd23f', '#d22f3c'], ml: ['v', '#1f9d4d', '#ffd23f', '#d22f3c'], mm: ['h', '#ffd23f', '#1f9d4d', '#d22f3c'], so: ['h', '#4d9de0', '#fff', '#4d9de0'], ne: ['h', '#f08a24', '#fff', '#1f9d4d'], iq: ['h', '#d22f3c', '#fff', '#15171d'], cm: ['v', '#137a5a', '#d22f3c', '#ffd23f']
};
/* Matched in this order against the topic first, then the report text. */
const CONFLICTS = [
  { id: 'cuba', name: 'US strikes on Cuba', label: 'Cuba', f: ['cu', 'us'], lat: 22.4, lon: -80, since: 'Dec 2026', re: /cuba|southern spear/i },
  { id: 'yemen', name: 'Yemen civil war', label: 'Yemen', f: ['ye'], lat: 15.5, lon: 46, since: 'Sep 2014', re: /yemen|houthi|taiz/i },
  { id: 'gaza', name: 'Israel–Gaza war', label: 'Gaza', f: ['ps', 'il'], lat: 31.4, lon: 34.35, since: 'Oct 2023', re: /gaza|west bank|hamas|palestin/i },
  { id: 'lebanon', name: 'Israel–Lebanon war', label: 'Lebanon', f: ['lb', 'il'], lat: 33.9, lon: 35.7, since: 'Oct 2023', re: /lebanon war|hezbollah/i },
  { id: 'iran', name: 'Iran–Israel–US war', label: 'Iran', f: ['ir', 'il'], lat: 33, lon: 53.5, since: 'Feb 2026', re: /iran war|hormuz|\biran\b|tehran/i },
  { id: 'ukraine', name: 'Russia–Ukraine war', label: 'Ukraine', f: ['ua', 'ru'], lat: 48.6, lon: 33, since: 'Feb 2022', re: /ukrain|russo-|drone incursions/i },
  { id: 'southsudan', name: 'South Sudan conflict', label: 'South Sudan', f: ['ss'], lat: 7.2, lon: 30.5, since: null, re: /south sudan/i },
  { id: 'sudan', name: 'Sudan civil war', label: 'Sudan', f: ['sd'], lat: 15, lon: 29.5, since: 'Apr 2023', re: /sudan|darfur/i },
  { id: 'congo', name: 'Eastern DR Congo', label: 'DR Congo', f: ['cd'], lat: -2, lon: 27.5, since: null, re: /kivu|m23|congo/i },
  { id: 'bangladesh', name: 'Bangladesh political violence', label: 'Bangladesh', f: ['bd'], lat: 23.8, lon: 90.3, since: '2026', re: /bangladesh/i },
  { id: 'nigeria', name: 'Nigeria insurgencies', label: 'Nigeria', f: ['ng'], lat: 10.5, lon: 8, since: '2009', re: /boko haram|nigeria(?!n? ?border)/i },
  { id: 'colombia', name: 'Colombian conflict', label: 'Colombia', f: ['co'], lat: 4.5, lon: -73, since: '1964', re: /colombia/i },
  { id: 'mozambique', name: 'Cabo Delgado insurgency', label: 'Mozambique', f: ['mz'], lat: -12.4, lon: 39.4, since: 'Oct 2017', re: /cabo delgado|mozambi/i },
  { id: 'afpak', name: 'Afghanistan–Pakistan war', label: 'Afghanistan', f: ['af', 'pk'], lat: 33.6, lon: 68, since: '2026', re: /afghanistan.pakistan|afghanistan/i },
  { id: 'pakistan', name: 'Pakistan insurgencies', label: 'Pakistan', f: ['pk'], lat: 30, lon: 69, since: null, re: /pakhtunkhwa|baloch|pakistan/i },
  { id: 'syria', name: 'Syria conflict', label: 'Syria', f: ['sy'], lat: 35, lon: 38.5, since: 'Mar 2011', re: /syria/i },
  { id: 'burkina', name: 'Burkina Faso insurgency', label: 'Burkina Faso', f: ['bf'], lat: 12.5, lon: -1.6, since: '2015', re: /burkina/i },
  { id: 'mali', name: 'Mali war', label: 'Mali', f: ['ml'], lat: 17, lon: -3, since: 'Jan 2012', re: /\bmali/i },
  { id: 'niger', name: 'Niger insurgency', label: 'Niger', f: ['ne'], lat: 17, lon: 9, since: '2015', re: /\bniger\b/i },
  { id: 'haiti', name: 'Haiti gang conflict', label: 'Haiti', f: ['ht'], lat: 18.9, lon: -72.4, since: null, re: /haiti/i },
  { id: 'ethiopia', name: 'Ethiopia conflicts', label: 'Ethiopia', f: ['et'], lat: 10.5, lon: 38.5, since: null, re: /ethiopia|amhara|tigray/i },
  { id: 'myanmar', name: 'Myanmar civil war', label: 'Myanmar', f: ['mm'], lat: 21, lon: 96, since: 'Feb 2021', re: /myanmar/i },
  { id: 'somalia', name: 'Somalia conflict', label: 'Somalia', f: ['so'], lat: 3.5, lon: 45, since: null, re: /somali|shabaab/i },
  { id: 'iraq', name: 'Iraq', label: 'Iraq', f: ['iq'], lat: 33.3, lon: 43.5, since: null, re: /iraq/i },
  { id: 'cameroon', name: 'Cameroon conflicts', label: 'Cameroon', f: ['cm'], lat: 6, lon: 11, since: null, re: /cameroon/i }
];
/* [word in the report, lat, lon, side]. Cities only: a report with no city stays on its conflict. */
const PLACES = [
  ['Tehran', 35.69, 51.39, 'ir'], ['Karaj', 35.84, 50.94, 'ir'], ['Qom', 34.64, 50.88, 'ir'], ['Isfahan', 32.65, 51.67, 'ir'], ['Mashhad', 36.3, 59.6, 'ir'], ['Qazvin', 36.28, 50, 'ir'], ['Ilam', 33.64, 46.42, 'ir'], ['Marivan', 35.52, 46.18, 'ir'], ['Tabriz', 38.07, 46.3, 'ir'], ['Shiraz', 29.6, 52.53, 'ir'], ['Bushehr', 28.97, 50.84, 'ir'], ['Bandar Abbas', 27.18, 56.28, 'ir'], ['Natanz', 33.5, 51.9, 'ir'], ['Kermanshah', 34.3, 47.07, 'ir'], ['Ahvaz', 31.32, 48.67, 'ir'], ['Chabahar', 25.3, 60.64, 'ir'],
  ['Tel Aviv', 32.08, 34.78, 'il'], ['Haifa', 32.8, 35, 'il'], ['Beersheba', 31.25, 34.79, 'il'], ['Dimona', 31.07, 35.03, 'il'], ['Jerusalem', 31.78, 35.22, 'il'], ['Eilat', 29.56, 34.95, 'il'],
  ['Strait of Hormuz', 26.57, 56.5], ['Baghdad', 33.3, 44.4], ['Erbil', 36.19, 44], ['Basra', 30.5, 47.8], ['Beirut', 33.89, 35.5], ['Tyre', 33.27, 35.2], ['Damascus', 33.5, 36.3], ['Aleppo', 36.2, 37.15], ['Aden', 12.8, 45.03], ['Sanaa', 15.37, 44.19], ['Taiz', 13.58, 44.02], ['Amran', 15.66, 43.94], ['Hodeidah', 14.8, 42.95],
  ['Gaza City', 31.5, 34.46], ['Khan Yunis', 31.35, 34.3], ['Rafah', 31.29, 34.25], ['Nablus', 32.22, 35.26], ['Jenin', 32.46, 35.3], ['Hebron', 31.53, 35.1],
  ['Kyiv', 50.45, 30.52], ['Kharkiv', 50, 36.23], ['Odesa', 46.48, 30.73], ['Dnipro', 48.46, 35.05], ['Zaporizhzhia', 47.84, 35.14], ['Kherson', 46.64, 32.6], ['Kryvyi Rih', 47.9, 33.39], ['Lviv', 49.84, 24.03], ['Donetsk', 48, 37.8], ['Belgorod', 50.6, 36.6], ['Moscow', 55.75, 37.6], ['Sevastopol', 44.6, 33.5],
  ['Havana', 23.13, -82.38], ['Caracas', 10.5, -66.9], ['Pamplona', 7.38, -72.65], ['Port-au-Prince', 18.54, -72.34], ['Khartoum', 15.5, 32.56], ['El Fasher', 13.63, 25.35], ['El Obeid', 13.18, 30.22], ['Goma', -1.68, 29.22], ['Bukavu', -2.5, 28.86], ['Maiduguri', 11.85, 13.15], ['Mogadishu', 2.05, 45.32], ['Bamako', 12.64, -8], ['Ouagadougou', 12.37, -1.52], ['Dhaka', 23.81, 90.41], ['Kabul', 34.53, 69.17], ['Peshawar', 34.01, 71.58], ['Quetta', 30.18, 67]
];
/* Federation of American Scientists, "Status of World Nuclear Forces, 2026". total includes retired warheads. */
const NUKES = [
  { id: 'ru', name: 'Russia', lat: 58, lon: 50, total: 5420, stock: 4400, dep: 1796 },
  { id: 'us', name: 'United States', short: 'US', lat: 40, lon: -99, total: 5042, stock: 3700, dep: 1770 },
  { id: 'cn', name: 'China', lat: 35, lon: 104, total: 620, stock: 620, dep: 34 },
  { id: 'fr', name: 'France', lat: 46.5, lon: 2.5, total: 370, stock: 290, dep: 280 },
  { id: 'gb', name: 'United Kingdom', short: 'UK', lat: 57, lon: -4, total: 225, stock: 225, dep: 120 },
  { id: 'in', name: 'India', lat: 22, lon: 79, total: 190, stock: 190, dep: 0 },
  { id: 'pk', name: 'Pakistan', lat: 30.5, lon: 69.5, total: 170, stock: 170, dep: 0 },
  { id: 'il', name: 'Israel', lat: 31.3, lon: 34.9, total: 90, stock: 90, dep: 0, note: 'Israel neither confirms nor denies having them.' },
  { id: 'kp', name: 'North Korea', lat: 40, lon: 127, total: 60, stock: 60, dep: 0 }
];
Object.assign(FLAGS, { cn: 'linear-gradient(#ffd23f,#ffd23f) 5px 4px/8px 8px no-repeat,#d22f3c', fr: ['v', '#2a4fb0', '#fff', '#d22f3c'], gb: 'linear-gradient(#d22f3c,#d22f3c) 50%/100% 18% no-repeat,linear-gradient(#d22f3c,#d22f3c) 50%/14% 100% no-repeat,linear-gradient(#fff,#fff) 50%/100% 36% no-repeat,linear-gradient(#fff,#fff) 50%/28% 100% no-repeat,#2a3f8f', in: ['h', '#f08a24', '#fff', '#1f9d4d'], kp: ['h', '#2a4fb0', '#d22f3c', '#2a4fb0'] });
