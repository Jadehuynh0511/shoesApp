import React, { useContext, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";

export default function AdminPortal() {
  const { Admin, Localhost } = useContext(MyContext);

  useEffect(() => {
    const form = document.createElement("form");
    const input = document.createElement("input");
    form.method = "POST";
    form.action = `${Localhost}admin/mobile-handoff`;
    form.style.display = "none";
    input.name = "code";
    input.value = Admin.handoff;
    form.append(input);
    document.body.append(form);
    form.submit();
    return () => form.remove();
  }, [Admin.handoff, Localhost]);

  return (
    <View style={styles.screen}>
      <Text style={styles.message}>Opening admin dashboard…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: "center", backgroundColor: "#232832", flex: 1, justifyContent: "center" },
  message: { color: "#9FF8EF", fontFamily: fonts.medium, fontSize: 15 },
});
