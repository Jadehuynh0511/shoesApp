import React, { useContext, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Menu_bar from "../src/Menu_bar";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";
import Avatar from "../src/Avatar";
import SocialAuthOptions from "../src/SocialAuthOptions";

const colors = {
  background: "#232832",
  surface: "#303744",
  accent: "#9FF8EF",
  text: "#FFFFFF",
  muted: "#9EA8B6",
  line: "#404A58",
  danger: "#C83F4D",
  dangerIcon: "#FF8790",
};

function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={19} color={colors.accent} style={styles.detailIcon} />
      <View style={styles.detailText}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value || "Not set"}</Text>
      </View>
    </View>
  );
}

export default function Profile() {
  const navigation = useNavigation();
  const { User, Logout, AvatarImage } = useContext(MyContext);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const editProfile = () => navigation.navigate("EditProfile");

  const logout = () => {
    setConfirmLogout(false);
    Logout();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.menuBar}>
        <Menu_bar />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
          <Text style={styles.title}>My profile</Text>

          <View style={styles.identityRow}>
            <TouchableOpacity
              accessibilityLabel="Edit profile photo"
              accessibilityRole="button"
              onPress={editProfile}
              style={styles.avatarButton}
            >
              <Avatar image={AvatarImage} size={88} />
              <View style={styles.avatarEditBadge}>
                <Ionicons name="pencil" size={14} color={colors.background} />
              </View>
            </TouchableOpacity>
            <View style={styles.identityText}>
              <Text numberOfLines={2} style={styles.identityName}>
                {User.name || "Your name"}
              </Text>
              <Text numberOfLines={2} style={styles.identityEmail}>
                {User.email || "No email address"}
              </Text>
            </View>
          </View>

          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>PERSONAL INFORMATION</Text>
            <TouchableOpacity accessibilityLabel="Edit profile" accessibilityRole="button" onPress={editProfile} style={styles.editLink}>
              <Text style={styles.editText}>Edit</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.accent} />
            </TouchableOpacity>
          </View>

          <DetailRow icon="person-outline" label="Full name" value={User.name} />
          <DetailRow icon="mail-outline" label="Email address" value={User.email} />
          <DetailRow icon="call-outline" label="Phone number" value={User.phone} />
          <DetailRow icon="location-outline" label="Delivery address" value={User.address} />

          <SocialAuthOptions mode="link" />

          <TouchableOpacity
            accessibilityLabel="Log out"
            accessibilityRole="button"
            onPress={() => setConfirmLogout(true)}
            style={styles.logoutButton}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.text} />
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        onRequestClose={() => setConfirmLogout(false)}
        transparent
        visible={confirmLogout}
      >
        <View style={styles.modalOverlay}>
          <View accessibilityViewIsModal style={styles.modalDialog}>
            <View style={styles.modalIcon}>
              <Ionicons name="log-out-outline" size={26} color={colors.dangerIcon} />
            </View>
            <Text style={styles.modalTitle}>Log out?</Text>
            <Text style={styles.modalMessage}>
              You will need to sign in again to access your account.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                accessibilityLabel="Cancel logout"
                accessibilityRole="button"
                onPress={() => setConfirmLogout(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityLabel="Confirm logout"
                accessibilityRole="button"
                onPress={logout}
                style={styles.confirmButton}
              >
                <Text style={styles.confirmText}>Log out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background, flex: 1 },
  menuBar: { height: 68, paddingHorizontal: 24, paddingTop: 16 },
  scrollContent: { alignItems: "center", paddingBottom: 42, paddingHorizontal: 24 },
  content: { maxWidth: 520, width: "100%" },
  eyebrow: {
    color: colors.accent,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.8,
    marginTop: 19,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 27,
    marginTop: 7,
  },
  identityRow: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: 30,
    marginTop: 26,
  },
  avatarButton: { marginRight: 18 },
  avatarEditBadge: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderColor: colors.background,
    borderRadius: 14,
    borderWidth: 2,
    bottom: 0,
    height: 28,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    width: 28,
  },
  identityText: { flex: 1 },
  identityName: { color: colors.text, fontFamily: fonts.semiBold, fontSize: 19 },
  identityEmail: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, marginTop: 5 },
  sectionHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  sectionTitle: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  editLink: { alignItems: "center", flexDirection: "row", gap: 5, minHeight: 48, paddingHorizontal: 8 },
  editText: { color: colors.accent, fontFamily: fonts.semiBold, fontSize: 12 },
  detailRow: {
    alignItems: "flex-start",
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
    flexDirection: "row",
    paddingVertical: 16,
  },
  detailIcon: { marginRight: 16, marginTop: 9 },
  detailText: { flex: 1 },
  detailLabel: { color: colors.muted, fontFamily: fonts.regular, fontSize: 11 },
  detailValue: { color: colors.text, fontFamily: fonts.medium, fontSize: 14, marginTop: 4 },
  logoutButton: {
    alignItems: "center",
    backgroundColor: colors.danger,
    borderRadius: 15,
    flexDirection: "row",
    height: 52,
    justifyContent: "center",
    marginTop: 34,
  },
  logoutText: { color: colors.text, fontFamily: fonts.semiBold, fontSize: 14, marginLeft: 9 },
  modalOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(10, 13, 18, 0.76)",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalDialog: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 24,
    borderWidth: 1,
    maxWidth: 380,
    padding: 24,
    width: "100%",
  },
  modalIcon: {
    alignItems: "center",
    backgroundColor: "rgba(228, 91, 100, 0.15)",
    borderRadius: 24,
    height: 48,
    justifyContent: "center",
    marginBottom: 16,
    width: 48,
  },
  modalTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 20 },
  modalMessage: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
  },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 25 },
  cancelButton: {
    alignItems: "center",
    borderColor: colors.line,
    borderRadius: 13,
    borderWidth: 1,
    flex: 1,
    height: 48,
    justifyContent: "center",
  },
  cancelText: { color: colors.text, fontFamily: fonts.medium, fontSize: 13 },
  confirmButton: {
    alignItems: "center",
    backgroundColor: colors.danger,
    borderRadius: 13,
    flex: 1,
    height: 48,
    justifyContent: "center",
  },
  confirmText: { color: colors.text, fontFamily: fonts.semiBold, fontSize: 13 },
});
