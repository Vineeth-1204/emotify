export const Colors = {
  primary: '#33302D', // Soft purple
  primaryLight: '#9A7A64',
  primaryDark: '#362215',
  
  secondary: '#8DA25A', // Aqua blue
  secondaryLight: '#E5EAD7',
  
  accent: '#ED7E1C', // Soft pink
  accentLight: '#FFE7D1',

  // Wellness Backgrounds
  background: '#F7F4F2', 
  backgroundGradient: ['#F7F4F2', '#F7F4F2'],
  backgroundDark: '#101817', 
  backgroundDarkGradient: ['#101817', '#101817'],
  
  // Surface / Cards
  surface: '#FFFFFF',
  surfaceDark: 'rgba(255, 255, 255, 0.08)', // Glass effect for dark
  
  card: '#FFFFFF',
  cardDark: 'rgba(255, 255, 255, 0.12)', // Glass for dark
  
  text: '#3B2416',
  textDark: '#FFFFFF',
  textSecondary: '#736B66',
  textSecondaryDark: '#A9B8B4',
  textMuted: '#A39B95',

  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',

  mild: '#10B981',
  moderate: '#F59E0B',
  severe: '#EF4444',

  border: '#E8E1DD',
  borderDark: 'rgba(255, 255, 255, 0.1)',
  
  white: '#FFFFFF',
  black: '#000000',
  glass: 'rgba(255, 255, 255, 0.1)',
};

export type ThemeColorsType = typeof Colors;

export const EmotionPalettes: Record<string, Partial<ThemeColorsType>> = {
  anger: { secondary: '#B4644F', secondaryLight: '#F6E3DD' },
  excitement: { secondary: '#D9731A', secondaryLight: '#FFE7D1' },
  happy: { secondary: '#C98A12', secondaryLight: '#FFF1CC' },
  calm: { secondary: '#8DA25A', secondaryLight: '#E5EAD7' },
  sad: { secondary: '#7E6CD6', secondaryLight: '#E9E4FF' },
  creative: { secondary: '#8B67B5', secondaryLight: '#EFE6F8' },
  love: { secondary: '#C0667F', secondaryLight: '#F9E3E9' },
  fearful: { secondary: '#736B66', secondaryLight: '#EDE9E6' },
  peaceful: { secondary: '#736B66', secondaryLight: '#EDE9E6' },
  disgusted: { secondary: '#8A6A3F', secondaryLight: '#F2EADD' },
};

export function getColorsForEmotion(emotionId: string | null | undefined): ThemeColorsType {
  if (!emotionId || !EmotionPalettes[emotionId]) {
    return Colors;
  }
  return {
    ...Colors,
    ...EmotionPalettes[emotionId],
  };
}
