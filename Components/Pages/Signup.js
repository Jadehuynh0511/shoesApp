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

function Field({
  icon,
  inputRef,
  inputProps,
  label,
  trailing,
}) {
  return (
    <>
      <View style={styles.inputShell}>
        <Ionicons name={icon} size={20} color={colors.muted} />
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          ref={inputRef}
          style={styles.input}
        />
        {trailing}
      </View>
    </>
  );
}

export default function Signup({ navigation }) {
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userName, setUserName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordInputRef = useRef(null);
  const confirmPasswordInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const addressInputRef = useRef(null);
  const auth = useContext(MyContext);

  const validateAccount = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      Alert.alert("Notice", "Please enter a valid email address");
      return false;
    }
    if (password.length < 8) {
      Alert.alert("Notice", "Password must contain at least 8 characters");
      return false;
    }
    if (confirmPassword !== password) {
      Alert.alert("Notice", "The passwords do not match");
      return false;
    }
    return true;
  };

  const continueToProfile = () => {
    if (validateAccount()) setStep(2);
  };

  const signUp = async () => {
    if (!userName.trim() || !phone.trim() || !address.trim()) {
      Alert.alert("Notice", "Please complete your name, phone and address");
      return;
    }
    if (!/^0[0-9]{9}$/.test(phone.trim())) {
      Alert.alert("Notice", "Please enter a valid 10-digit phone number");
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await axios.post(`${auth.Localhost}register.php`, {
        email: email.trim(),
        password,
        name: userName.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });

      if (response.data === "THANH_CONG") {
        Alert.alert("Welcome", "Your account has been created successfully");
        navigation.navigate("Signin");
        return;
      }

      Alert.alert("Notice", "This email is already registered");
      setStep(1);
    } catch (error) {
      console.log(error);
      Alert.alert("Connection error", "Unable to create your account. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordToggle = (
    <TouchableOpacity
      accessibilityLabel={showPassword ? "Hide passwords" : "Show passwords"}
      hitSlop={10}
      onPress={() => setShowPassword((visible) => !visible)}
    >
      <Ionicons
        name={showPassword ? "eye-off-outline" : "eye-outline"}
        size={21}
        color={colors.muted}
      />
    </TouchableOpacity>
  );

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

              <View style={styles.topRow}>
                <TouchableOpacity
                  accessibilityLabel="Go back"
                  onPress={() => (step === 1 ? navigation.goBack() : setStep(1))}
                  style={styles.backButton}
                >
                  <Ionicons name="arrow-back" size={20} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.stepTrack}>
                  <View style={styles.stepActive} />
                  <View style={[styles.step, step === 2 && styles.stepActive]} />
                </View>
                <Text style={styles.stepText}>{step}/2</Text>
              </View>

              <Text style={styles.title}>Create account</Text>
              <Text style={styles.subtitle}>
                {step === 1
                  ? "Start with your sign-in details."
                  : "Tell us where to send your favorite pairs."}
              </Text>

              <View style={styles.form}>
                {step === 1 ? (
                  <>
                    <Field
                      icon="mail-outline"
                      inputProps={{
                        autoCapitalize: "none",
                        autoComplete: "email",
                        keyboardType: "email-address",
                        onChangeText: setEmail,
                        onSubmitEditing: () => passwordInputRef.current?.focus(),
                        placeholder: "Email address",
                        returnKeyType: "next",
                        submitBehavior: "submit",
                        value: email,
                      }}
                      label="Email address"
                    />
                    <Field
                      icon="lock-closed-outline"
                      inputRef={passwordInputRef}
                      inputProps={{
                        autoComplete: "new-password",
                        onChangeText: setPassword,
                        onSubmitEditing: () => confirmPasswordInputRef.current?.focus(),
                        placeholder: "Password (min. 8 characters)",
                        returnKeyType: "next",
                        secureTextEntry: !showPassword,
                        submitBehavior: "submit",
                        value: password,
                      }}
                      label="Password"
                      trailing={passwordToggle}
                    />
                    <Field
                      icon="shield-checkmark-outline"
                      inputRef={confirmPasswordInputRef}
                      inputProps={{
                        onChangeText: setConfirmPassword,
                        onSubmitEditing: continueToProfile,
                        placeholder: "Confirm password",
                        returnKeyType: "next",
                        secureTextEntry: !showPassword,
                        value: confirmPassword,
                      }}
                      label="Confirm password"
                    />
                  </>
                ) : (
                  <>
                    <Field
                      icon="person-outline"
                      inputProps={{
                        autoCapitalize: "words",
                        onChangeText: setUserName,
                        onSubmitEditing: () => phoneInputRef.current?.focus(),
                        placeholder: "Full name",
                        returnKeyType: "next",
                        submitBehavior: "submit",
                        value: userName,
                      }}
                      label="Full name"
                    />
                    <Field
                      icon="call-outline"
                      inputRef={phoneInputRef}
                      inputProps={{
                        keyboardType: "phone-pad",
                        maxLength: 10,
                        onChangeText: setPhone,
                        onSubmitEditing: () => addressInputRef.current?.focus(),
                        placeholder: "Phone number (10 digits)",
                        returnKeyType: "next",
                        submitBehavior: "submit",
                        value: phone,
                      }}
                      label="Phone number"
                    />
                    <Field
                      icon="location-outline"
                      inputRef={addressInputRef}
                      inputProps={{
                        autoCapitalize: "words",
                        onChangeText: setAddress,
                        onSubmitEditing: signUp,
                        placeholder: "Delivery address",
                        returnKeyType: "done",
                        value: address,
                      }}
                      label="Delivery address"
                    />
                  </>
                )}

                <TouchableOpacity
                  disabled={isSubmitting}
                  onPress={step === 1 ? continueToProfile : signUp}
                  style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color={colors.background} />
                  ) : (
                    <View style={styles.buttonContent}>
                      <Text style={styles.primaryButtonText}>
                        {step === 1 ? "Continue" : "Create account"}
                      </Text>
                      <Ionicons
                        name={step === 1 ? "arrow-forward" : "checkmark"}
                        size={20}
                        color={colors.background}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => navigation.navigate("Signin")}
                style={styles.signInLink}
              >
                <Text style={styles.signInPrompt}>Already have an account? </Text>
                <Text style={styles.signInText}>Sign in</Text>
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
    paddingVertical: 28,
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
    bottom: 58,
    height: 1,
    left: -40,
    position: "absolute",
    transform: [{ rotate: "28deg" }],
    width: 180,
  },
  topRow: { alignItems: "center", flexDirection: "row", marginBottom: 23 },
  backButton: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderRadius: 12,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  stepTrack: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
  },
  step: {
    backgroundColor: colors.border,
    borderRadius: 3,
    height: 5,
    marginHorizontal: 4,
    width: 28,
  },
  stepActive: {
    backgroundColor: colors.accent,
    borderRadius: 3,
    height: 5,
    marginHorizontal: 4,
    width: 28,
  },
  stepText: { color: colors.muted, fontFamily: fonts.medium, fontSize: 11, width: 40 },
  title: { color: colors.accent, fontFamily: fonts.bold, fontSize: 27, lineHeight: 31 },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  form: { marginTop: 23 },
  inputShell: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    height: 51,
    marginBottom: 14,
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
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: 15,
    height: 52,
    justifyContent: "center",
    marginTop: 8,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonContent: { alignItems: "center", flexDirection: "row", gap: 9 },
  primaryButtonText: {
    color: colors.background,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  signInLink: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 20,
  },
  signInPrompt: { color: colors.muted, fontFamily: fonts.regular, fontSize: 11 },
  signInText: { color: colors.accent, fontFamily: fonts.semiBold, fontSize: 11 },
});
