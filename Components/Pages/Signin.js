import React, { useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import axios from "axios";
import { MyContext } from "../src/MyContext";
import { fonts, Text, TextInput } from "../src/Typography";
import SocialAuthOptions from "../src/SocialAuthOptions";

const colors = {
  background: "#232832",
  card: "rgba(35, 40, 50, 0.96)",
  accent: "#9FF8EF",
  text: "#FFFFFF",
  muted: "#9EA8B6",
  input: "#303744",
  border: "#46505E",
};

export default function Signin({ navigation }) {
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordInputRef = useRef(null);
  const auth = useContext(MyContext);

  const signIn = async () => {
    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      Alert.alert("Notice", "Please enter your email");
      return;
    }
    if (!password) {
      Alert.alert("Notice", "Please enter your password");
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await axios.post(`${auth.Localhost}login.php`, {
        email: normalizedEmail,
        password,
      }, {
        headers: { "X-ShoesApp-Admin-Login": "1" },
      });

      if (response.data?.role === "admin" && response.data.handoff) {
        auth.SigninAdmin(response.data);
        setPassword("");
        return;
      }

      if (response.data === "SAI_THONG_TIN_DANG_NHAP") {
        Alert.alert("Notice", "Your email or password is incorrect");
        setPassword("");
        return;
      }

      if (!response.data?.token || !response.data?.user?.id) {
        Alert.alert("Sign-in error", "The server returned an invalid account response.");
        return;
      }
      auth.Signin(response.data);
    } catch (error) {
      console.log(error);
      Alert.alert("Connection error", "Unable to sign in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ImageBackground
      source={require("../assets/background.png")}
      style={styles.background}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            style={styles.scroll}
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.card, { width: Math.min(width - 44, 420) }]}>
              <View pointerEvents="none" style={styles.decorativeCircle} />
              <View pointerEvents="none" style={styles.decorativeLine} />

              <View style={styles.brandRow}>
                <View style={styles.brandMark}>
                  <Text style={styles.brandLetter}>S</Text>
                </View>
                <Text style={styles.brandName}>SHOES APP</Text>
              </View>

              <Text style={styles.title}>Welcome back</Text>
              <Text style={styles.subtitle}>
                Sign in to continue finding your next favorite pair.
              </Text>

              <View style={styles.form}>
                <View style={styles.inputShell}>
                  <Ionicons name="mail-outline" size={20} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Email address"
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    onChangeText={setEmail}
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                    placeholder="Email address"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    style={styles.input}
                    submitBehavior="submit"
                    value={email}
                  />
                </View>

                <View style={styles.inputShell}>
                  <Ionicons name="lock-closed-outline" size={20} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Password"
                    autoComplete="password"
                    onChangeText={setPassword}
                    onSubmitEditing={signIn}
                    placeholder="Password"
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    ref={passwordInputRef}
                    secureTextEntry={!showPassword}
                    style={styles.input}
                    value={password}
                  />
                  <TouchableOpacity
                    accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                    hitSlop={10}
                    onPress={() => setShowPassword((visible) => !visible)}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={21}
                      color={colors.muted}
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() =>
                    Alert.alert("Coming soon", "Password recovery is being prepared.")
                  }
                  style={styles.forgotButton}
                >
                  <Text style={styles.forgotText}>Forgot your password?</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={isSubmitting}
                  onPress={signIn}
                  style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color={colors.background} />
                  ) : (
                    <Text style={styles.primaryButtonText}>Sign in</Text>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.dividerRow}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>New to Shoes App?</Text>
                <View style={styles.divider} />
              </View>

              <TouchableOpacity
                onPress={() => navigation.navigate("Signup")}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryButtonText}>Create an account</Text>
              </TouchableOpacity>
              <SocialAuthOptions />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  background: { flex: 1, backgroundColor: colors.background },
  safeArea: { flex: 1 },
  scroll: { flex: 1, width: "100%" },
  scrollContent: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 22,
    paddingBottom: 36,
    paddingTop: 24,
  },
  card: {
    alignSelf: "center",
    backgroundColor: colors.card,
    borderColor: "rgba(159, 248, 239, 0.18)",
    borderRadius: 36,
    borderWidth: 1,
    boxSizing: "border-box",
    maxWidth: 420,
    overflow: "hidden",
    paddingHorizontal: 26,
    paddingVertical: 30,
  },
  decorativeCircle: {
    borderColor: "rgba(159, 248, 239, 0.08)",
    borderRadius: 120,
    borderWidth: 1,
    height: 240,
    position: "absolute",
    right: -115,
    top: -110,
    width: 240,
  },
  decorativeLine: {
    backgroundColor: "rgba(159, 248, 239, 0.09)",
    bottom: 68,
    height: 1,
    left: -40,
    position: "absolute",
    transform: [{ rotate: "28deg" }],
    width: 180,
  },
  brandRow: { alignItems: "center", flexDirection: "row", marginBottom: 24 },
  brandMark: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    marginRight: 10,
    transform: [{ rotate: "-7deg" }],
    width: 38,
  },
  brandLetter: { color: colors.background, fontFamily: fonts.extraBold, fontSize: 20 },
  brandName: {
    color: colors.text,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    letterSpacing: 1.5,
  },
  title: { color: colors.accent, fontFamily: fonts.bold, fontSize: 27, lineHeight: 31 },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    maxWidth: 310,
  },
  form: { marginTop: 24 },
  inputShell: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    height: 52,
    marginBottom: 15,
    paddingHorizontal: 16,
  },
  input: {
    color: colors.text,
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    height: "100%",
    marginLeft: 11,
    paddingVertical: 0,
  },
  forgotButton: { alignSelf: "flex-end", marginBottom: 20, marginTop: -3 },
  forgotText: { color: colors.accent, fontFamily: fonts.medium, fontSize: 11 },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: 15,
    height: 52,
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  buttonDisabled: { opacity: 0.65 },
  primaryButtonText: {
    color: colors.background,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  dividerRow: { alignItems: "center", flexDirection: "row", marginVertical: 20 },
  divider: { backgroundColor: colors.border, flex: 1, height: 1 },
  dividerText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginHorizontal: 12,
  },
  secondaryButton: {
    alignItems: "center",
    borderColor: colors.accent,
    borderRadius: 15,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
});
