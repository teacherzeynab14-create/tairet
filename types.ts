
export interface Wilaya {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

export interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface HijriDate {
  day: string;
  month: {
    number: number;
    en: string;
    ar: string;
  };
  year: string;
}

export interface Surah {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Ayah {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
}

export interface Zekr {
  category: string;
  content: string;
  description: string;
  count: number;
}

export enum AppView {
  Home = 'home',
  Quran = 'quran',
  QuranReader = 'quran_reader',
  Azkar = 'azkar',
  Tasbeeh = 'tasbeeh',
  AI = 'ai',
  Settings = 'settings'
}
