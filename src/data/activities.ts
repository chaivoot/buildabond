/** The three activity sections (menu: Activities with your dogs). Articles in each are written in the admin. */
export type ActivitySection = 'play-bond' | 'conditioning' | 'dog-sports';

export const ACTIVITY_SECTIONS: { id: ActivitySection; label: string; th: string; en: string }[] = [
  { id: 'play-bond', label: 'Play & Bond', th: 'เล่น และสร้างความสัมพันธ์', en: 'Play together and build your bond' },
  { id: 'conditioning', label: 'Canine Conditioning', th: 'การสร้างสมรรถภาพสุนัข', en: 'Strength, balance and body awareness' },
  { id: 'dog-sports', label: 'Dog Sports', th: 'กีฬาสำหรับสุนัข', en: 'Sports to train and compete in' },
];

export const isActivitySection = (s: string): s is ActivitySection => ACTIVITY_SECTIONS.some((x) => x.id === s);
export const sectionInfo = (s: ActivitySection) => ACTIVITY_SECTIONS.find((x) => x.id === s)!;
