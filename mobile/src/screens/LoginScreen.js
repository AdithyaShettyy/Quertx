import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
  Dimensions,
  StatusBar,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import useAuthStore from '../store/authStore';
import { colors, gradients, shadows } from '../theme';

const { width, height } = Dimensions.get('window');

// Premium animated background particles
const FloatingParticle = ({ delay, size, startX, startY, color }) => {
  const translateY = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const animate = () => {
      Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: -50 - Math.random() * 30,
              duration: 4000 + delay,
              useNativeDriver: true,
            }),
            Animated.timing(translateX, {
              toValue: (Math.random() - 0.5) * 40,
              duration: 3000 + delay,
              useNativeDriver: true,
            }),
            Animated.sequence([
              Animated.timing(opacity, {
                toValue: 0.8,
                duration: 2000,
                useNativeDriver: true,
              }),
              Animated.timing(opacity, {
                toValue: 0.4,
                duration: 2000,
                useNativeDriver: true,
              }),
            ]),
          ]),
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: 0,
              duration: 4000 + delay,
              useNativeDriver: true,
            }),
            Animated.timing(translateX, {
              toValue: 0,
              duration: 3000 + delay,
              useNativeDriver: true,
            }),
          ]),
        ])
      ).start();
    };
    setTimeout(animate, delay);
  }, []);

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          left: startX,
          top: startY,
          backgroundColor: color,
          opacity,
          transform: [{ translateY }, { translateX }, { scale }],
        },
      ]}
    />
  );
};

// Premium Input Field Component
const PremiumInput = ({ 
  icon, 
  placeholder, 
  value, 
  onChangeText, 
  secureTextEntry, 
  keyboardType, 
  autoCapitalize,
  showPassword,
  onTogglePassword,
  isPassword,
  focused,
  onFocus,
  onBlur
}) => {
  const borderAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(borderAnim, {
      toValue: focused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [focused]);

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255, 255, 255, 0.08)', colors.primary.neon],
  });

  return (
    <Animated.View style={[styles.inputContainer, { borderColor }]}>
      <View style={styles.inputIconContainer}>
        <Ionicons name={icon} size={20} color={focused ? colors.primary.neon : colors.text.secondary} />
      </View>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={colors.text.muted}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={isPassword && !showPassword}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize || 'none'}
        onFocus={onFocus}
        onBlur={onBlur}
      />
      {isPassword && (
        <TouchableOpacity onPress={onTogglePassword} style={styles.eyeButton}>
          <Ionicons 
            name={showPassword ? 'eye-off-outline' : 'eye-outline'} 
            size={20} 
            color={colors.text.secondary} 
          />
        </TouchableOpacity>
      )}
    </Animated.View>
  );
};

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(60)).current;
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  const formOpacity = useRef(new Animated.Value(0)).current;
  const formSlide = useRef(new Animated.Value(80)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  const { login, register, isLoading, error, clearError } = useAuthStore();

  useEffect(() => {
    // Entrance animations
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 5,
          tension: 60,
          useNativeDriver: true,
        }),
        Animated.timing(logoRotate, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(formOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(formSlide, {
          toValue: 0,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Glow animation loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleSubmit = async () => {
    clearError();

    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    // Button press animation
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    if (isRegistering) {
      if (!username || !displayName) {
        Alert.alert('Error', 'Please fill in all fields');
        return;
      }
      const result = await register({ email, password, username, displayName });
      if (!result.success) {
        Alert.alert('Registration Failed', result.error);
      }
    } else {
      const result = await login(email, password);
      if (!result.success) {
        Alert.alert('Login Failed', result.error);
      }
    }
  };

  const toggleMode = () => {
    setIsRegistering(!isRegistering);
    clearError();
    // Reset form
    setUsername('');
    setDisplayName('');
  };

  const logoRotation = logoRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-180deg', '0deg'],
  });

  const glowOpacity = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      
      {/* Layered gradient background */}
      <LinearGradient
        colors={['#0a0a12', '#1a1a2e', '#0f0f1a']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      {/* Accent gradient overlay */}
      <LinearGradient
        colors={['rgba(99, 102, 241, 0.08)', 'transparent', 'rgba(168, 85, 247, 0.05)']}
        style={StyleSheet.absoluteFillObject}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      {/* Premium floating particles */}
      <FloatingParticle delay={0} size={8} startX={width * 0.1} startY={height * 0.15} color="rgba(99, 102, 241, 0.6)" />
      <FloatingParticle delay={300} size={6} startX={width * 0.85} startY={height * 0.2} color="rgba(168, 85, 247, 0.5)" />
      <FloatingParticle delay={600} size={10} startX={width * 0.7} startY={height * 0.1} color="rgba(34, 211, 238, 0.4)" />
      <FloatingParticle delay={900} size={5} startX={width * 0.2} startY={height * 0.3} color="rgba(251, 191, 36, 0.5)" />
      <FloatingParticle delay={1200} size={7} startX={width * 0.9} startY={height * 0.4} color="rgba(99, 102, 241, 0.4)" />
      <FloatingParticle delay={1500} size={8} startX={width * 0.05} startY={height * 0.5} color="rgba(236, 72, 153, 0.4)" />
      <FloatingParticle delay={1800} size={6} startX={width * 0.6} startY={height * 0.65} color="rgba(34, 211, 238, 0.5)" />
      <FloatingParticle delay={2100} size={9} startX={width * 0.3} startY={height * 0.7} color="rgba(168, 85, 247, 0.4)" />

      {/* Large decorative orbs */}
      <View style={[styles.decorOrb, { top: -80, right: -60, width: 200, height: 200 }]}>
        <LinearGradient
          colors={['rgba(99, 102, 241, 0.15)', 'rgba(99, 102, 241, 0)']}
          style={StyleSheet.absoluteFillObject}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />
      </View>
      <View style={[styles.decorOrb, { bottom: 100, left: -80, width: 180, height: 180 }]}>
        <LinearGradient
          colors={['rgba(168, 85, 247, 0.12)', 'rgba(168, 85, 247, 0)']}
          style={StyleSheet.absoluteFillObject}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo Section */}
          <Animated.View
            style={[
              styles.logoSection,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Animated glow ring */}
            <Animated.View style={[styles.glowRing, { opacity: glowOpacity }]} />
            
            {/* Logo container with rotation */}
            <Animated.View
              style={[
                styles.logoContainer,
                {
                  transform: [
                    { scale: logoScale },
                    { rotate: logoRotation },
                  ],
                },
              ]}
            >
              <LinearGradient
                colors={['#6366f1', '#8b5cf6', '#a855f7']}
                style={styles.logoBorder}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.logoInner}>
                  <Ionicons name="compass" size={42} color="#fff" />
                </View>
              </LinearGradient>
            </Animated.View>

            {/* Brand text */}
            <Animated.Text
              style={[
                styles.brandName,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              TravelQuest
            </Animated.Text>
            <Animated.Text
              style={[
                styles.tagline,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              Discover • Explore • Conquer
            </Animated.Text>
          </Animated.View>

          {/* Form Card */}
          <Animated.View
            style={[
              styles.formCard,
              {
                opacity: formOpacity,
                transform: [{ translateY: formSlide }],
              },
            ]}
          >
            {/* Glass effect border */}
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.02)']}
              style={styles.formCardGradient}
            >
              {/* Form header */}
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>
                  {isRegistering ? 'Create Account' : 'Welcome Back'}
                </Text>
                <Text style={styles.formSubtitle}>
                  {isRegistering ? 'Join the adventure today' : 'Sign in to continue your journey'}
                </Text>
              </View>

              {/* Form fields */}
              <View style={styles.formFields}>
                {isRegistering && (
                  <>
                    <PremiumInput
                      icon="person-outline"
                      placeholder="Username"
                      value={username}
                      onChangeText={setUsername}
                      focused={focusedField === 'username'}
                      onFocus={() => setFocusedField('username')}
                      onBlur={() => setFocusedField(null)}
                    />
                    <PremiumInput
                      icon="at"
                      placeholder="Display Name"
                      value={displayName}
                      onChangeText={setDisplayName}
                      autoCapitalize="words"
                      focused={focusedField === 'displayName'}
                      onFocus={() => setFocusedField('displayName')}
                      onBlur={() => setFocusedField(null)}
                    />
                  </>
                )}

                <PremiumInput
                  icon="mail-outline"
                  placeholder="Email Address"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  focused={focusedField === 'email'}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                />

                <PremiumInput
                  icon="lock-closed-outline"
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  isPassword
                  showPassword={showPassword}
                  onTogglePassword={() => setShowPassword(!showPassword)}
                  focused={focusedField === 'password'}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              {/* Submit Button */}
              <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
                <TouchableOpacity
                  style={styles.submitButton}
                  onPress={handleSubmit}
                  disabled={isLoading}
                  activeOpacity={0.9}
                >
                  <LinearGradient
                    colors={isLoading ? ['#374151', '#4B5563'] : ['#6366f1', '#8b5cf6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitGradient}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <>
                        <Text style={styles.submitText}>
                          {isRegistering ? 'Create Account' : 'Sign In'}
                        </Text>
                        <View style={styles.submitArrow}>
                          <Ionicons name="arrow-forward" size={18} color="#fff" />
                        </View>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>

              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Social Login Buttons */}
              <View style={styles.socialButtons}>
                <TouchableOpacity style={styles.socialButton} activeOpacity={0.8}>
                  <Ionicons name="logo-google" size={20} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.socialButton} activeOpacity={0.8}>
                  <Ionicons name="logo-apple" size={20} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.socialButton} activeOpacity={0.8}>
                  <Ionicons name="logo-github" size={20} color="#fff" />
                </TouchableOpacity>
              </View>

              {/* Toggle Mode */}
              <TouchableOpacity onPress={toggleMode} style={styles.toggleButton}>
                <Text style={styles.toggleText}>
                  {isRegistering ? 'Already have an account? ' : "Don't have an account? "}
                  <Text style={styles.toggleTextHighlight}>
                    {isRegistering ? 'Sign In' : 'Sign Up'}
                  </Text>
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          </Animated.View>

          {/* Demo Credentials */}
          {!isRegistering && (
            <Animated.View
              style={[
                styles.demoCard,
                {
                  opacity: formOpacity,
                  transform: [{ translateY: formSlide }],
                },
              ]}
            >
              <View style={styles.demoHeader}>
                <MaterialCommunityIcons name="test-tube" size={16} color={colors.accent.cyan} />
                <Text style={styles.demoTitle}>Demo Credentials</Text>
              </View>
              <View style={styles.demoCredentials}>
                <View style={styles.demoRow}>
                  <Text style={styles.demoLabel}>Email:</Text>
                  <Text style={styles.demoValue}>explorer1@test.com</Text>
                </View>
                <View style={styles.demoRow}>
                  <Text style={styles.demoLabel}>Password:</Text>
                  <Text style={styles.demoValue}>password123</Text>
                </View>
              </View>
            </Animated.View>
          )}

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              By continuing, you agree to our{' '}
              <Text style={styles.footerLink}>Terms of Service</Text>
              {' '}and{' '}
              <Text style={styles.footerLink}>Privacy Policy</Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a12',
  },
  particle: {
    position: 'absolute',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  decorOrb: {
    position: 'absolute',
    borderRadius: 200,
    overflow: 'hidden',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 80 : 60,
    paddingBottom: 40,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 36,
  },
  glowRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(99, 102, 241, 0.3)',
    top: 0,
  },
  logoContainer: {
    width: 88,
    height: 88,
    marginBottom: 20,
  },
  logoBorder: {
    width: 88,
    height: 88,
    borderRadius: 28,
    padding: 3,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
  },
  logoInner: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 38,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(99, 102, 241, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 30,
  },
  tagline: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 8,
    letterSpacing: 4,
    textTransform: 'uppercase',
  },
  formCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  formCardGradient: {
    padding: 24,
  },
  formHeader: {
    marginBottom: 24,
  },
  formTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 6,
  },
  formSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  formFields: {
    gap: 14,
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    height: 56,
  },
  inputIconContainer: {
    width: 28,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
    marginLeft: 12,
    height: '100%',
  },
  eyeButton: {
    padding: 8,
  },
  submitButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  submitGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  submitText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
  submitArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  dividerText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.4)',
    marginHorizontal: 16,
  },
  socialButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 20,
  },
  socialButton: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleButton: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  toggleText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  toggleTextHighlight: {
    color: '#8b5cf6',
    fontWeight: '600',
  },
  demoCard: {
    marginTop: 20,
    padding: 16,
    backgroundColor: 'rgba(34, 211, 238, 0.06)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.15)',
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accent.cyan,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  demoCredentials: {
    gap: 6,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  demoLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.4)',
    width: 70,
  },
  demoValue: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  footer: {
    marginTop: 24,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  footerText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.35)',
    textAlign: 'center',
    lineHeight: 18,
  },
  footerLink: {
    color: 'rgba(139, 92, 246, 0.8)',
  },
});
