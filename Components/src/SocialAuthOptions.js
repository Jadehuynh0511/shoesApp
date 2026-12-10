import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { FontAwesome5 } from "@expo/vector-icons";
import { Text } from "./Typography";

const providers = [
  { name: "Google", icon: "google" },
  { name: "Facebook", icon: "facebook-f" },
];

export default function SocialAuthOptions({ mode = "login" }) {
  return (
    <View style={styles.container}>
      <View style={styles.separator}>
        <View style={styles.line} />
        <Text style={styles.separatorText}>{mode === "link" ? "Link another sign-in method" : "Or continue with"}</Text>
        <View style={styles.line} />
      </View>
      <View style={styles.buttons}>
        {providers.map(({ name, icon }) => (
          <TouchableOpacity
            accessibilityLabel={`${mode === "link" ? "Link" : "Sign in with"} ${name}, available on mobile`}
            accessibilityState={{ disabled: true }}
            disabled
            key={name}
            style={styles.button}
          >
            <FontAwesome5 name={icon} size={17} color="#9FF8EF" />
            <Text style={styles.buttonText}>{name}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.hint}>Google & Facebook are available on Android and iOS development builds.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 24 },
  separator: { alignItems: "center", flexDirection: "row" },
  line: { backgroundColor: "#46505E", flex: 1, height: 1 },
  separatorText: { color: "#9EA8B6", fontSize: 11, marginHorizontal: 12 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
  button: {
    alignItems: "center",
    backgroundColor: "#303744",
    borderColor: "#46505E",
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    height: 48,
    justifyContent: "center",
    gap: 9,
  },
  buttonText: { color: "#FFFFFF", fontSize: 13 },
  hint: { color: "#9EA8B6", fontSize: 10, marginTop: 10, textAlign: "center" },
});
