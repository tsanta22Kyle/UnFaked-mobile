// App.tsx - UnFake avec notification persistante et capture d'écran système
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  AppState,
  Dimensions,
  Image,
  NativeEventEmitter,
  NativeModules,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { width } = Dimensions.get("window");
const { ScreenCapture, GuardianService } = NativeModules;

// Configuration des notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Configuration pour Android: notification persistante (foreground service style)
if (Platform.OS === "android") {
  Notifications.setNotificationChannelAsync("guardian-channel", {
    name: "UnFake Guardian",
    importance: Notifications.AndroidImportance.HIGH,
    sound: null,
    vibrationPattern: [0],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false,
  });
}

type AnalysisResult = {
  score: number;
  verdict: "safe" | "suspect" | "fake";
  details: string;
  timestamp: Date;
};

export default function App() {
  const [isGuardianActive, setIsGuardianActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [hasScreenshotPermission, setHasScreenshotPermission] = useState(false);
  const pulseAnim = new Animated.Value(1);
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    console.log("📱 Modules disponibles:", Object.keys(NativeModules));
    console.log("🛡️ GuardianService:", NativeModules.GuardianService);
    
    // Vérifier si le service d'accessibilité est activé
    if (NativeModules.GuardianService?.isAccessibilityServiceEnabled) {
      NativeModules.GuardianService.isAccessibilityServiceEnabled((enabled: boolean) => {
        console.log("♿ Accessibility Service enabled:", enabled);
      });
    }
  }, []);

  useEffect(() => {
    requestPermissions();
    startPulseAnimation();
    setupScreenshotListener();
    setupAppStateListener();
  }, []);

  const setupAppStateListener = () => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        // App revient au premier plan, vérifier si on doit scanner
        checkForPendingScan();
      }
      appState.current = nextAppState;
    });

    return () => subscription.remove();
  };

  const checkForPendingScan = async () => {
    // Vérifier si l'app a été ouverte pour scanner
    // Cette fonction sera appelée par le service natif
  };

  const setupScreenshotListener = () => {
    if (!ScreenCapture) return;

    const eventEmitter = new NativeEventEmitter(ScreenCapture);
    const subscription = eventEmitter.addListener(
      "onScreenshotCaptured",
      (event) => {
        if (event && event.uri) {
          setSelectedImage(event.uri);
          performAnalysis(event.uri);
        }
      }
    );

    return () => subscription.remove();
  };

  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const requestPermissions = async () => {
    // Permissions notifications
    await Notifications.requestPermissionsAsync();

    // Permissions photos
    await ImagePicker.requestMediaLibraryPermissionsAsync();
    await ImagePicker.requestCameraPermissionsAsync();

    // Permission capture d'écran système
    if (ScreenCapture) {
      try {
        const granted = await ScreenCapture.requestScreenshotPermission();
        setHasScreenshotPermission(granted);
      } catch (error) {
        console.error("Screenshot permission error:", error);
      }
    }
  };

  const toggleGuardian = async () => {
    if (!isGuardianActive) {
      // Vérifier la permission de screenshot
      if (!hasScreenshotPermission && ScreenCapture) {
        const granted = await ScreenCapture.requestScreenshotPermission();
        if (!granted) {
          Alert.alert(
            "Permission requise",
            "La permission de capture d'écran est nécessaire pour scanner vos contenus.",
            [{ text: "OK" }]
          );
          return;
        }
        setHasScreenshotPermission(true);
      }

      // Démarrer le service de notification persistante
      if (GuardianService) {
        GuardianService.startService();
      }

      setIsGuardianActive(true);
      Alert.alert(
        "🛡️ Protection activée",
        'UnFake Guardian est actif. Utilisez le bouton "Scanner" dans la notification pour vérifier vos contenus à tout moment.',
        [{ text: "OK" }]
      );
    } else {
      // Arrêter le service
      if (GuardianService) {
        GuardianService.stopService();
      }

      setIsGuardianActive(false);
      Alert.alert("Protection désactivée", "La notification a été retirée.", [
        { text: "OK" },
      ]);
    }
  };

  const captureCurrentScreen = async () => {
    if (!ScreenCapture) {
      Alert.alert(
        "Non disponible",
        "La capture d'écran système n'est pas disponible"
      );
      return;
    }

    if (!hasScreenshotPermission) {
      const granted = await ScreenCapture.requestScreenshotPermission();
      if (!granted) {
        Alert.alert(
          "Permission refusée",
          "Impossible de capturer l'écran sans permission"
        );
        return;
      }
      setHasScreenshotPermission(true);
    }

    try {
      Alert.alert(
        "📸 Capture en cours",
        "Votre écran va être capturé dans 2 secondes...",
        [{ text: "OK" }]
      );

      // Délai pour fermer l'alerte
      setTimeout(async () => {
        try {
          const screenshot = await ScreenCapture.captureScreen();
          if (screenshot && screenshot.uri) {
            setSelectedImage(screenshot.uri);
            performAnalysis(screenshot.uri);
          }
        } catch (error) {
          Alert.alert(
            "Erreur",
            "Impossible de capturer l'écran: " + error.message
          );
        }
      }, 2000);
    } catch (error) {
      Alert.alert("Erreur", "Erreur lors de la capture");
    }
  };

  const analyzeMedia = async (imageUri: string): Promise<AnalysisResult> => {
    // Simulation - Remplacez par votre API
    await new Promise((resolve) => setTimeout(resolve, 2500));

    const fakeScore = Math.random() * 100;
    let verdict: "safe" | "suspect" | "fake";
    let details: string;

    if (fakeScore < 35) {
      verdict = "safe";
      details =
        "Ce contenu semble authentique. Aucune manipulation détectée par notre analyse.";
    } else if (fakeScore < 70) {
      verdict = "suspect";
      details =
        "Attention : nous avons détecté des éléments suspects. Nous vous recommandons de vérifier la source.";
    } else {
      verdict = "fake";
      details =
        "Alerte : ce contenu semble fortement modifié. Ne le partagez pas sans vérification.";
    }

    return {
      score: Math.round(fakeScore),
      verdict,
      details,
      timestamp: new Date(),
    };
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled && result.assets[0]) {
      setSelectedImage(result.assets[0].uri);
      performAnalysis(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled && result.assets[0]) {
      setSelectedImage(result.assets[0].uri);
      performAnalysis(result.assets[0].uri);
    }
  };

  const performAnalysis = async (uri: string) => {
    setAnalyzing(true);
    setResult(null);

    try {
      const analysisResult = await analyzeMedia(uri);
      setResult(analysisResult);

      // Notification du résultat
      await Notifications.scheduleNotificationAsync({
        content: {
          title:
            analysisResult.verdict === "safe"
              ? "✅ Contenu fiable"
              : analysisResult.verdict === "suspect"
              ? "⚠️ À vérifier"
              : "❌ Contenu suspect",
          body: `Analyse terminée (${
            analysisResult.verdict === "safe"
              ? 100 - analysisResult.score
              : analysisResult.score
          }% de confiance)`,
        },
        trigger: null,
      });
    } catch (error) {
      Alert.alert("Erreur", "Impossible d'analyser ce contenu");
    } finally {
      setAnalyzing(false);
    }
  };

  const getVerdictInfo = (verdict: string) => {
    switch (verdict) {
      case "safe":
        return {
          color: "#10b981",
          icon: "checkmark-circle",
          title: "Contenu fiable",
          emoji: "✅",
        };
      case "suspect":
        return {
          color: "#f59e0b",
          icon: "alert-circle",
          title: "À vérifier",
          emoji: "⚠️",
        };
      case "fake":
        return {
          color: "#ff1101",
          icon: "close-circle",
          title: "Contenu suspect",
          emoji: "❌",
        };
      default:
        return {
          color: "#6b7280",
          icon: "help-circle",
          title: "Inconnu",
          emoji: "❓",
        };
    }
  };

  return (
    <View style={styles.container} collapsable={false}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.logoContainer}>
            <LinearGradient
              colors={["#ff1101", "#ff4a3a"]}
              style={styles.logoGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name="shield-checkmark" size={24} color="#fff" />
            </LinearGradient>
          </View>
          <View style={styles.headerText}>
            <Text style={styles.appName}>UnFake</Text>
            <Text style={styles.tagline}>Vérifiez vos contenus</Text>
          </View>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status Guardian */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={styles.statusLeft}>
              <Animated.View
                style={{
                  transform: [{ scale: isGuardianActive ? pulseAnim : 1 }],
                }}
              >
                <View
                  style={[
                    styles.statusDot,
                    isGuardianActive && styles.statusDotActive,
                  ]}
                />
              </Animated.View>
              <View>
                <Text style={styles.statusTitle}>
                  {isGuardianActive
                    ? "Protection active"
                    : "Protection désactivée"}
                </Text>
                <Text style={styles.statusSubtitle}>
                  {isGuardianActive
                    ? "Notification persistante activée"
                    : "Activez pour commencer à protéger"}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={styles.toggleButton}
            onPress={toggleGuardian}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={
                isGuardianActive
                  ? ["#10b981", "#059669"]
                  : ["#ff1101", "#ff4a3a"]
              }
              style={styles.toggleGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.toggleText}>
                {isGuardianActive ? "Désactiver" : "Activer la protection"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Actions de vérification */}
        {isGuardianActive && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vérifier un contenu</Text>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={captureCurrentScreen}
              activeOpacity={0.7}
            >
              <View style={styles.actionCardGradient}>
                <View style={styles.actionIconContainer}>
                  <LinearGradient
                    colors={["#ff1101", "#ff6b5a"]}
                    style={styles.actionIconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Ionicons name="scan" size={28} color="#fff" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Capturer l'écran</Text>
                  <Text style={styles.actionDescription}>
                    Vérifiez ce qui s'affiche actuellement
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={pickImage}
              activeOpacity={0.7}
            >
              <View style={styles.actionCardGradient}>
                <View style={styles.actionIconContainer}>
                  <LinearGradient
                    colors={["#ff1101", "#ff6b5a"]}
                    style={styles.actionIconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Ionicons name="images" size={28} color="#fff" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Choisir une photo</Text>
                  <Text style={styles.actionDescription}>
                    Depuis votre galerie
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionCard}
              onPress={takePhoto}
              activeOpacity={0.7}
            >
              <View style={styles.actionCardGradient}>
                <View style={styles.actionIconContainer}>
                  <LinearGradient
                    colors={["#ff1101", "#ff6b5a"]}
                    style={styles.actionIconGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Ionicons name="camera" size={28} color="#fff" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Prendre une photo</Text>
                  <Text style={styles.actionDescription}>
                    Capturez en temps réel
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#d1d5db" />
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Analyse en cours */}
        {analyzing && (
          <View style={styles.analyzingCard}>
            <View style={styles.analyzingIcon}>
              <LinearGradient
                colors={["#ff1101", "#ff6b5a"]}
                style={styles.analyzingGradient}
              >
                <Ionicons name="hourglass" size={32} color="#fff" />
              </LinearGradient>
            </View>
            <Text style={styles.analyzingTitle}>Analyse en cours...</Text>
            <Text style={styles.analyzingText}>
              Nous vérifions l'authenticité du contenu
            </Text>
            {selectedImage && (
              <Image
                source={{ uri: selectedImage }}
                style={styles.analyzingPreview}
              />
            )}
          </View>
        )}

        {/* Résultat */}
        {result && !analyzing && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Résultat de l'analyse</Text>

            <View style={styles.resultCard}>
              <View
                style={[
                  styles.resultHeader,
                  {
                    backgroundColor:
                      getVerdictInfo(result.verdict).color + "15",
                  },
                ]}
              >
                <Text style={styles.resultEmoji}>
                  {getVerdictInfo(result.verdict).emoji}
                </Text>
                <Text
                  style={[
                    styles.resultTitle,
                    { color: getVerdictInfo(result.verdict).color },
                  ]}
                >
                  {getVerdictInfo(result.verdict).title}
                </Text>
              </View>

              {selectedImage && (
                <Image
                  source={{ uri: selectedImage }}
                  style={styles.resultImage}
                />
              )}

              <View style={styles.resultBody}>
                <View style={styles.scoreRow}>
                  <Text style={styles.scoreLabel}>Niveau de confiance</Text>
                  <Text
                    style={[
                      styles.scoreValue,
                      { color: getVerdictInfo(result.verdict).color },
                    ]}
                  >
                    {result.verdict === "safe"
                      ? 100 - result.score
                      : result.score}
                    %
                  </Text>
                </View>

                <View style={styles.progressBarContainer}>
                  <View style={styles.progressBarBg}>
                    <LinearGradient
                      colors={[
                        getVerdictInfo(result.verdict).color,
                        getVerdictInfo(result.verdict).color + "80",
                      ]}
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${
                            result.verdict === "safe"
                              ? 100 - result.score
                              : result.score
                          }%`,
                        },
                      ]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    />
                  </View>
                </View>

                <Text style={styles.resultDetails}>{result.details}</Text>

                <View style={styles.resultFooter}>
                  <Ionicons name="time-outline" size={14} color="#9ca3af" />
                  <Text style={styles.resultTime}>
                    Vérifié le{" "}
                    {result.timestamp.toLocaleString("fr-FR", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Info */}
        {!analyzing && !result && (
          <View style={styles.infoCard}>
            <Ionicons
              name="information-circle-outline"
              size={48}
              color="#ff1101"
            />
            <Text style={styles.infoTitle}>Comment ça marche ?</Text>
            <Text style={styles.infoText}>
              UnFake analyse vos photos et vidéos pour détecter si elles ont été
              modifiées ou truquées.
              {"\n\n"}
              Activez la protection pour recevoir une notification persistante
              avec 3 actions rapides :{"\n\n"}• 📸 Capturer l'écran actuel
              {"\n"}• 🖼️ Choisir depuis la galerie
              {"\n"}• 📷 Prendre une photo
            </Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    backgroundColor: "#fff",
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f3f5",
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoContainer: {
    marginRight: 12,
  },
  logoGradient: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: {
    flex: 1,
  },
  appName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 2,
  },
  tagline: {
    fontSize: 14,
    color: "#6b7280",
  },
  content: {
    flex: 1,
  },
  statusCard: {
    backgroundColor: "#fff",
    margin: 20,
    padding: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statusLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#d1d5db",
    marginRight: 12,
  },
  statusDotActive: {
    backgroundColor: "#10b981",
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 2,
  },
  statusSubtitle: {
    fontSize: 13,
    color: "#6b7280",
  },
  toggleButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  toggleGradient: {
    paddingVertical: 16,
    alignItems: "center",
  },
  toggleText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 12,
  },
  actionCard: {
    marginBottom: 12,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  actionCardGradient: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  actionIconContainer: {
    marginRight: 16,
  },
  actionIconGradient: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 4,
  },
  actionDescription: {
    fontSize: 13,
    color: "#6b7280",
  },
  analyzingCard: {
    backgroundColor: "#fff",
    margin: 20,
    padding: 24,
    borderRadius: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  analyzingIcon: {
    marginBottom: 16,
  },
  analyzingGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  analyzingTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 8,
  },
  analyzingText: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 16,
  },
  analyzingPreview: {
    width: width - 88,
    height: 160,
    borderRadius: 12,
    marginTop: 8,
  },
  resultCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  resultHeader: {
    padding: 20,
    alignItems: "center",
  },
  resultEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  resultImage: {
    width: "100%",
    height: 200,
  },
  resultBody: {
    padding: 20,
  },
  scoreRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  scoreLabel: {
    fontSize: 14,
    color: "#6b7280",
  },
  scoreValue: {
    fontSize: 24,
    fontWeight: "700",
  },
  progressBarContainer: {
    marginBottom: 20,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: "#f1f3f5",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  resultDetails: {
    fontSize: 15,
    color: "#4b5563",
    lineHeight: 22,
    marginBottom: 16,
  },
  resultFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#f1f3f5",
  },
  resultTime: {
    fontSize: 12,
    color: "#9ca3af",
    marginLeft: 6,
  },
  infoCard: {
    backgroundColor: "#fff",
    margin: 20,
    padding: 32,
    borderRadius: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginTop: 16,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 22,
  },
});
