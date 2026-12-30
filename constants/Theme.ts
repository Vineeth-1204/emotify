export const Theme = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 20, // Outer padding
    xl: 24, // Section spacing
    xxl: 32,
    hero: 48,
  },
  borderRadius: {
    sm: 8,
    md: 16,
    lg: 24, // Standard card radius
    xl: 14, // Buttons
    xxl: 22, // Sheets
    full: 999,
  },
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 26, 
    xxl: 30, 
    hero: 40,
  },
  fontFamily: {
    regular: 'Urbanist_500Medium',
    medium: 'Urbanist_600SemiBold',
    bold: 'Urbanist_800ExtraBold',
  },
  shadows: {
    primary: {
      shadowColor: "#3B2416",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.07,
      shadowRadius: 16,
      elevation: 3,
    },
    secondary: {
      shadowColor: "#3B2416",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
      elevation: 2,
    },
    tertiary: {
      shadowColor: "#3B2416",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    premium: {
      shadowColor: "#3B2416",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 2,
    }
  }
};
