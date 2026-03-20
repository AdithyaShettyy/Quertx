/**
 * TravelQuest Futuristic UI Theme System
 * A comprehensive design system with glassmorphism, neon accents, and modern aesthetics
 */

// ============================================
// COLOR PALETTE - Cyberpunk/Futuristic Theme
// ============================================
export const colors = {
  // Primary Gradient Colors
  primary: {
    start: '#6366F1',      // Indigo
    middle: '#8B5CF6',     // Violet
    end: '#A855F7',        // Purple
    neon: '#818CF8',       // Neon Indigo
  },
  
  // Secondary Accent Colors
  accent: {
    cyan: '#22D3EE',       // Cyan glow
    pink: '#EC4899',       // Hot pink
    orange: '#F97316',     // Vibrant orange
    emerald: '#10B981',    // Success green
    amber: '#FBBF24',      // Warning amber
    rose: '#FB7185',       // Soft rose
  },
  
  // Background Colors (Dark Theme)
  background: {
    primary: '#0A0A0F',    // Deep space black
    secondary: '#12121A',  // Slightly lighter
    tertiary: '#1A1A24',   // Card backgrounds
    elevated: '#22222E',   // Elevated surfaces
    glass: 'rgba(30, 30, 45, 0.6)', // Glass effect base
    glassLight: 'rgba(255, 255, 255, 0.05)', // Light glass
    glassDark: 'rgba(0, 0, 0, 0.3)', // Dark glass overlay
  },
  
  // Text Colors
  text: {
    primary: '#FFFFFF',
    secondary: 'rgba(255, 255, 255, 0.7)',
    tertiary: 'rgba(255, 255, 255, 0.5)',
    muted: 'rgba(255, 255, 255, 0.35)',
    inverse: '#0A0A0F',
  },
  
  // Status Colors
  status: {
    success: '#10B981',
    warning: '#FBBF24',
    error: '#EF4444',
    info: '#3B82F6',
  },
  
  // Border Colors
  border: {
    subtle: 'rgba(255, 255, 255, 0.08)',
    light: 'rgba(255, 255, 255, 0.12)',
    medium: 'rgba(255, 255, 255, 0.2)',
    neon: 'rgba(139, 92, 246, 0.5)',
  },
  
  // Glow Effects
  glow: {
    purple: 'rgba(139, 92, 246, 0.4)',
    cyan: 'rgba(34, 211, 238, 0.4)',
    pink: 'rgba(236, 72, 153, 0.4)',
  },
};

// ============================================
// GRADIENT PRESETS
// ============================================
export const gradients = {
  // Primary gradients
  primary: ['#6366F1', '#8B5CF6', '#A855F7'],
  primaryReverse: ['#A855F7', '#8B5CF6', '#6366F1'],
  
  // Accent gradients
  cyanPurple: ['#22D3EE', '#6366F1', '#A855F7'],
  purplePink: ['#8B5CF6', '#EC4899'],
  orangePink: ['#F97316', '#EC4899'],
  greenCyan: ['#10B981', '#22D3EE'],
  
  // Dark gradients
  darkPurple: ['#0A0A0F', '#1A1A24', 'rgba(99, 102, 241, 0.2)'],
  darkCyan: ['#0A0A0F', '#1A1A24', 'rgba(34, 211, 238, 0.15)'],
  
  // Glass gradients
  glassVertical: ['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.02)'],
  glassDiagonal: ['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)', 'rgba(0, 0, 0, 0.1)'],
  
  // Background gradients
  backgroundMain: ['#0A0A0F', '#12121A', '#0A0A0F'],
  backgroundRadial: ['rgba(99, 102, 241, 0.15)', 'rgba(99, 102, 241, 0.05)', 'transparent'],
  
  // Card gradients
  cardPrimary: ['rgba(99, 102, 241, 0.2)', 'rgba(139, 92, 246, 0.1)'],
  cardSecondary: ['rgba(34, 211, 238, 0.15)', 'rgba(34, 211, 238, 0.05)'],
  cardSuccess: ['rgba(16, 185, 129, 0.2)', 'rgba(16, 185, 129, 0.05)'],
  cardWarning: ['rgba(251, 191, 36, 0.2)', 'rgba(251, 191, 36, 0.05)'],
};

// ============================================
// TYPOGRAPHY
// ============================================
export const typography = {
  // Font sizes
  size: {
    xs: 10,
    sm: 12,
    base: 14,
    md: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 28,
    '4xl': 32,
    '5xl': 40,
    hero: 48,
  },
  
  // Font weights
  weight: {
    light: '300',
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    black: '900',
  },
  
  // Letter spacing
  letterSpacing: {
    tight: -0.5,
    normal: 0,
    wide: 0.5,
    wider: 1,
    widest: 2,
  },
};

// ============================================
// SPACING SYSTEM
// ============================================
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
};

// ============================================
// BORDER RADIUS
// ============================================
export const borderRadius = {
  none: 0,
  sm: 6,
  md: 10,
  base: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  full: 9999,
};

// ============================================
// SHADOWS
// ============================================
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  neon: (color = colors.primary.neon) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 8,
  }),
  glow: (color = colors.primary.neon) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 15,
  }),
};

// ============================================
// GLASSMORPHISM STYLES
// ============================================
export const glass = {
  light: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  medium: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  dark: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  card: {
    backgroundColor: 'rgba(30, 30, 45, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: borderRadius.xl,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: borderRadius.lg,
  },
};

// ============================================
// ANIMATION CONFIGS
// ============================================
export const animations = {
  // Duration
  duration: {
    instant: 100,
    fast: 200,
    normal: 300,
    slow: 500,
    slower: 800,
  },
  
  // Spring configs
  spring: {
    gentle: { damping: 20, stiffness: 100 },
    bouncy: { damping: 10, stiffness: 150 },
    stiff: { damping: 30, stiffness: 200 },
  },
  
  // Easing
  easing: {
    ease: [0.25, 0.1, 0.25, 1],
    easeIn: [0.42, 0, 1, 1],
    easeOut: [0, 0, 0.58, 1],
    easeInOut: [0.42, 0, 0.58, 1],
  },
};

// ============================================
// COMMON COMPONENT STYLES
// ============================================
export const commonStyles = {
  // Screen container
  screen: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  
  // Centered container
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Row layout
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  
  // Spacer
  spacer: {
    flex: 1,
  },
  
  // Glass card
  glassCard: {
    ...glass.card,
    padding: spacing.base,
    ...shadows.md,
  },
  
  // Neon text
  neonText: {
    textShadowColor: colors.primary.neon,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  
  // Gradient border (use with LinearGradient as border)
  gradientBorder: {
    padding: 1,
    borderRadius: borderRadius.xl,
  },
  
  // Button base
  buttonBase: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Input base
  inputBase: {
    ...glass.input,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    fontSize: typography.size.base,
    color: colors.text.primary,
  },
  
  // Badge
  badge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Chip
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  
  // Avatar
  avatar: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border.neon,
  },
  
  // Divider
  divider: {
    height: 1,
    backgroundColor: colors.border.subtle,
    width: '100%',
  },
  
  // Floating action button
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lg,
  },
};

// ============================================
// ICON SIZES
// ============================================
export const iconSizes = {
  xs: 12,
  sm: 16,
  base: 20,
  md: 24,
  lg: 28,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
};

// ============================================
// QUEST DIFFICULTY COLORS
// ============================================
export const difficultyColors = {
  easy: {
    primary: colors.accent.emerald,
    gradient: ['#10B981', '#22D3EE'],
  },
  medium: {
    primary: colors.accent.amber,
    gradient: ['#FBBF24', '#F97316'],
  },
  hard: {
    primary: colors.accent.rose,
    gradient: ['#FB7185', '#EF4444'],
  },
  legendary: {
    primary: colors.accent.pink,
    gradient: ['#EC4899', '#8B5CF6'],
  },
};

// ============================================
// QUEST TYPE ICONS & COLORS
// ============================================
export const questTypes = {
  photo: {
    icon: 'camera',
    color: colors.accent.cyan,
    gradient: ['#22D3EE', '#06B6D4'],
  },
  explore: {
    icon: 'compass',
    color: colors.accent.emerald,
    gradient: ['#10B981', '#059669'],
  },
  collect: {
    icon: 'star',
    color: colors.accent.amber,
    gradient: ['#FBBF24', '#F59E0B'],
  },
  social: {
    icon: 'people',
    color: colors.accent.pink,
    gradient: ['#EC4899', '#DB2777'],
  },
  challenge: {
    icon: 'trophy',
    color: colors.accent.orange,
    gradient: ['#F97316', '#EA580C'],
  },
};

// ============================================
// TAB BAR CONFIGURATION
// ============================================
export const tabBar = {
  height: 70,
  paddingBottom: 10,
  paddingTop: 10,
  backgroundColor: 'rgba(10, 10, 15, 0.95)',
  borderTopColor: colors.border.subtle,
  iconSize: 24,
  labelSize: 10,
  activeColor: colors.primary.neon,
  inactiveColor: colors.text.tertiary,
};

// ============================================
// HEADER CONFIGURATION
// ============================================
export const header = {
  height: 100,
  paddingTop: 50,
  paddingHorizontal: spacing.base,
  titleSize: typography.size.xl,
  subtitleSize: typography.size.sm,
};

// ============================================
// UTILITY FUNCTIONS
// ============================================
export const utils = {
  // Get gradient for difficulty
  getDifficultyGradient: (difficulty) => {
    return difficultyColors[difficulty?.toLowerCase()]?.gradient || gradients.primary;
  },
  
  // Get quest type config
  getQuestType: (type) => {
    return questTypes[type?.toLowerCase()] || questTypes.explore;
  },
  
  // Get status color
  getStatusColor: (status) => {
    switch (status?.toLowerCase()) {
      case 'completed': return colors.status.success;
      case 'active': case 'in-progress': return colors.accent.cyan;
      case 'locked': return colors.text.muted;
      case 'failed': return colors.status.error;
      default: return colors.text.secondary;
    }
  },
  
  // Opacity helper
  withOpacity: (color, opacity) => {
    if (color.startsWith('#')) {
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      return `rgba(${r}, ${g}, ${b}, ${opacity})`;
    }
    return color;
  },
};

// Default export
export default {
  colors,
  gradients,
  typography,
  spacing,
  borderRadius,
  shadows,
  glass,
  animations,
  commonStyles,
  iconSizes,
  difficultyColors,
  questTypes,
  tabBar,
  header,
  utils,
};
