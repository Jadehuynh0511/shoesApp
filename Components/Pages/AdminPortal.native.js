import React, { useContext, useMemo, useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";

export default function AdminPortal() {
  const { Admin, Localhost, AdminHandoffComplete, LogoutAdmin } = useContext(MyContext);
  const [error, setError] = useState("");
  const source = useMemo(() => Admin.handoff ? ({
    uri: `${Localhost}admin/mobile-handoff`, method: "POST",
    body: `code=${encodeURIComponent(Admin.handoff)}`,
  }) : ({ uri: `${Localhost}admin` }), [Admin.handoff, Localhost]);

  if (error) {
    return (
      <SafeAreaView style={styles.errorScreen}>
        <Text style={styles.title}>Can't open admin</Text>
        <Text style={styles.message}>{error}</Text>
        <TouchableOpacity accessibilityRole="button" onPress={LogoutAdmin} style={styles.button}>
          <Text style={styles.buttonText}>Back to sign in</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <WebView
        source={source}
        style={styles.webview}
        onMessage={(event) => {
          if (event.nativeEvent.data === "admin-logout") LogoutAdmin();
        }}
        onNavigationStateChange={(state) => {
          if (Admin.handoff && !state.loading &&
              (state.url === `${Localhost}admin` || state.url === `${Localhost}admin/`)) {
            AdminHandoffComplete();
          }
        }}
        onError={(event) => {
          const { code, description } = event.nativeEvent;
          const detail = description || "The admin page could not be loaded.";
          setError(`${detail}${code == null ? "" : ` (WebView ${code})`}`);
        }}
        onHttpError={(event) => {
          if (event.nativeEvent.url.includes("/admin/mobile-handoff")) {
            setError("Your sign-in expired. Please sign in again.");
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#232832" },
  webview: { flex: 1, backgroundColor: "#232832" },
  errorScreen: { flex: 1, backgroundColor: "#232832", justifyContent: "center", padding: 26 },
  title: { color: "#9FF8EF", fontFamily: fonts.semiBold, fontSize: 22 },
  message: { color: "#C5CDD7", fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, marginTop: 12 },
  button: { alignItems: "center", backgroundColor: "#9FF8EF", borderRadius: 14, marginTop: 26, padding: 16 },
  buttonText: { color: "#232832", fontFamily: fonts.semiBold, fontSize: 14 },
});
