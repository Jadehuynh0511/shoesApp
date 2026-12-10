import React from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { fonts, Text } from "../src/Typography";
import { ActionButton, AppScreen, PageHeading, palette } from "../src/CommerceUI";

export default function Help() {
  return <AppScreen><ScrollView contentContainerStyle={styles.content}>
    <PageHeading eyebrow="WE'RE HERE TO HELP" title="Contact & location" description="Questions about a shoe or an order? Get in touch with us." />
    <View style={styles.section}><Text style={styles.label}>HOTLINE</Text>
      <Text style={styles.value}>21520905</Text>
      <ActionButton title="Call now" onPress={() => Linking.openURL("tel:21520905")} style={styles.button} /></View>
    <View style={styles.section}><Text style={styles.label}>LOCATION</Text>
      <Text style={styles.description}>Open the location in your maps app for directions.</Text>
      <ActionButton title="Open directions" secondary onPress={() => Linking.openURL("https://www.google.com/maps/search/?api=1&query=10.8703,106.8032")} style={styles.button} />
    </View>
  </ScrollView></AppScreen>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 35 }, section: { borderTopColor: palette.border, borderTopWidth: 1, marginHorizontal: 22, paddingVertical: 20 },
  label: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 11, letterSpacing: 1.2 },
  value: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 20, marginTop: 9 },
  description: { color: palette.muted, fontSize: 14, marginTop: 9 }, button: { marginTop: 15 },
});
