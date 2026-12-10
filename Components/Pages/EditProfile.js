import React, { useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import axios from "axios";
import { useNavigation } from "@react-navigation/native";
import { MyContext } from "../src/MyContext";
import Auth_Config from "../API/Auth_Config";
import { fonts, Text, TextInput } from "../src/Typography";
import Avatar from "../src/Avatar";

const colors = {
  background: "#232832",
  accent: "#9FF8EF",
  text: "#FFFFFF",
  muted: "#9EA8B6",
  input: "#303744",
  border: "#46505E",
};

export default function EditProfile() {
  const navigation = useNavigation();
  const { User, setUser, Token, Localhost, AvatarImage, SocialPhoto, setAvatarImage } = useContext(MyContext);
  const [fullName, setFullName] = useState(() => String(User.name ?? ""));
  const [phone, setPhone] = useState(() => String(User.phone ?? ""));
  const [address, setAddress] = useState(() => String(User.address ?? ""));
  const [isSaving, setIsSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const phoneInputRef = useRef(null);
  const addressInputRef = useRef(null);

  const pickAvatar = async () => {
    if (avatarBusy || isSaving) return;
    try {
      setFormError("");
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.65,
        base64: true,
      });
      if (result.canceled) return;
      const image = result.assets?.[0]?.base64;
      if (!image) {
        setFormError("Could not read this photo. Please choose another.");
        return;
      }
      setAvatarBusy(true);
      const response = await axios.post(`${Localhost}avatar`, { image }, Auth_Config(Token));
      setAvatarImage(response.data.image);
    } catch (error) {
      setFormError("Upload failed. Choose a JPEG or PNG photo under 5 MB and try again.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = async () => {
    if (avatarBusy || isSaving) return;
    try {
      setFormError("");
      setAvatarBusy(true);
      await axios.delete(`${Localhost}avatar`, Auth_Config(Token));
      setAvatarImage(SocialPhoto);
    } catch (error) {
      setFormError("Could not remove your photo. Please try again.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const saveProfile = async () => {
    if (isSaving || avatarBusy) return;
    const name = fullName.trim();
    const nextPhone = phone.trim();
    const nextAddress = address.trim();

    if (name.length > 100 || (nextPhone.length > 0 && nextPhone.length < 6) || nextPhone.length > 20 || nextAddress.length > 255) {
      setFormError("Check your details: name up to 100 characters, phone 6–20 if entered, address up to 255.");
      return;
    }

    try {
      setFormError("");
      setIsSaving(true);
      const response = await axios.post(
        `${Localhost}change_info.php`,
        { name, phone: nextPhone, address: nextAddress },
        Auth_Config(Token)
      );
      if (!response.data || typeof response.data !== "object" || !response.data.id) {
        throw new Error("Invalid profile response");
      }
      setUser(response.data);
      navigation.goBack();
    } catch (error) {
      if (error.response?.status === 401) {
        setFormError("Your session has expired. Please sign in again.");
      } else if (error.response?.status === 400) {
        setFormError("The server rejected these details. Please check the fields and try again.");
      } else {
        setFormError("Could not save your profile. Check the connection and try again.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.background}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.content}>

              <TouchableOpacity
                accessibilityLabel="Back to profile"
                onPress={() => navigation.goBack()}
                style={styles.backButton}
              >
                <Ionicons name="arrow-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.title}>Edit profile</Text>
              <Text style={styles.subtitle}>Keep your account details up to date.</Text>

              <View style={styles.avatarSection}>
                <Avatar image={AvatarImage} size={92} />
                <TouchableOpacity
                  accessibilityLabel="Change profile photo"
                  accessibilityRole="button"
                  disabled={avatarBusy || isSaving}
                  onPress={pickAvatar}
                  style={styles.changePhotoButton}
                >
                  <Text style={styles.changePhotoText}>
                    {avatarBusy ? "Updating photo..." : "Change photo"}
                  </Text>
                </TouchableOpacity>
                {AvatarImage && !avatarBusy && (
                  <TouchableOpacity accessibilityLabel="Remove profile photo" accessibilityRole="button"
                    disabled={isSaving} onPress={removeAvatar} style={styles.removePhotoButton}>
                    <Text style={styles.removePhotoText}>Remove photo</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.form}>
                <Text style={styles.sectionTitle}>PERSONAL INFORMATION</Text>
                <View style={styles.inputShell}>
                  <Ionicons name="person-outline" size={20} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Full name"
                    autoCapitalize="words"
                    autoComplete="name"
                    onChangeText={(value) => { setFullName(value); setFormError(""); }}
                    onSubmitEditing={() => phoneInputRef.current?.focus()}
                    placeholder="Full name"
                    placeholderTextColor={colors.muted}
                    returnKeyType="next"
                    style={styles.input}
                    submitBehavior="submit"
                    value={fullName}
                  />
                </View>

                <View style={styles.inputShell}>
                  <Ionicons name="mail-outline" size={20} color={colors.muted} />
                  <Text numberOfLines={1} style={styles.readOnlyValue}>
                    {User.email || "Email address"}
                  </Text>
                  <Ionicons name="lock-closed-outline" size={17} color={colors.muted} />
                </View>

                <View style={styles.inputShell}>
                  <Ionicons name="call-outline" size={20} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Phone number"
                    keyboardType="phone-pad"
                    maxLength={20}
                    onChangeText={(value) => { setPhone(value); setFormError(""); }}
                    onSubmitEditing={() => addressInputRef.current?.focus()}
                    placeholder="Phone number"
                    placeholderTextColor={colors.muted}
                    ref={phoneInputRef}
                    returnKeyType="next"
                    style={styles.input}
                    submitBehavior="submit"
                    value={phone}
                  />
                </View>

                <View style={styles.inputShell}>
                  <Ionicons name="location-outline" size={20} color={colors.muted} />
                  <TextInput
                    accessibilityLabel="Delivery address"
                    autoCapitalize="words"
                    onChangeText={(value) => { setAddress(value); setFormError(""); }}
                    onSubmitEditing={saveProfile}
                    placeholder="Delivery address"
                    placeholderTextColor={colors.muted}
                    ref={addressInputRef}
                    returnKeyType="done"
                    style={styles.input}
                    value={address}
                  />
                </View>

                <Text style={styles.emailHint}>Email address cannot be changed here.</Text>
                {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

                <TouchableOpacity
                  disabled={isSaving || avatarBusy}
                  onPress={saveProfile}
                  style={[styles.primaryButton, (isSaving || avatarBusy) && styles.buttonDisabled]}
                >
                  {isSaving ? (
                    <ActivityIndicator color={colors.background} />
                  ) : (
                    <Text style={styles.primaryButtonText}>Save changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  background: { flex: 1, backgroundColor: colors.background },
  safeArea: { flex: 1 },
  scrollContent: {
    alignItems: "center",
    flexGrow: 1,
    paddingBottom: 36,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  content: {
    maxWidth: 520,
    width: "100%",
  },
  backButton: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderRadius: 12,
    height: 48,
    justifyContent: "center",
    marginBottom: 22,
    width: 48,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 27, lineHeight: 31 },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  avatarSection: { alignItems: "center", marginTop: 22 },
  changePhotoButton: {
    alignItems: "center",
    borderColor: colors.accent,
    borderRadius: 13,
    borderWidth: 1,
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  changePhotoText: { color: colors.accent, fontFamily: fonts.semiBold, fontSize: 12 },
  removePhotoButton: { justifyContent: "center", minHeight: 48, paddingHorizontal: 12 },
  removePhotoText: { color: colors.muted, fontFamily: fonts.medium, fontSize: 11 },
  form: { marginTop: 22 },
  sectionTitle: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginBottom: 15,
  },
  inputShell: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    height: 52,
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
  readOnlyValue: {
    color: colors.muted,
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginLeft: 11,
  },
  emailHint: { color: colors.muted, fontFamily: fonts.regular, fontSize: 11 },
  errorText: { color: "#FFB1B1", fontFamily: fonts.medium, fontSize: 12, marginTop: 12 },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: 15,
    height: 52,
    justifyContent: "center",
    marginTop: 20,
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
});
