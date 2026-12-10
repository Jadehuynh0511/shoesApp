import React from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import { fonts, Text } from "../src/Typography";
import { ActionButton, AppScreen, PageHeading, palette } from "../src/CommerceUI";

const location = { latitude: 10.8703, longitude: 106.8032 };

export default function Help() {
  return <AppScreen><ScrollView contentContainerStyle={styles.content}>
    <PageHeading eyebrow="WE'RE HERE TO HELP" title="Contact & location" description="Questions about a shoe or an order? Get in touch with us." />
    <View style={styles.section}><Text style={styles.label}>HOTLINE</Text>
      <Text style={styles.value}>21520905</Text>
      <ActionButton title="Call now" onPress={() => Linking.openURL("tel:21520905")} style={styles.button} /></View>
    <View style={styles.section}><Text style={styles.label}>LOCATION</Text>
      <MapView style={styles.map} initialRegion={{ ...location, latitudeDelta: 0.01, longitudeDelta: 0.01 }}>
        <Marker coordinate={location} title="ShoesApp location" />
      </MapView>
      <ActionButton title="Open directions" secondary onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`)} style={styles.button} />
    </View>
  </ScrollView></AppScreen>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 35 }, section: { borderTopColor: palette.border, borderTopWidth: 1, marginHorizontal: 22, paddingVertical: 20 },
  label: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 11, letterSpacing: 1.2 },
  value: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 20, marginTop: 9 },
  button: { marginTop: 15 }, map: { borderRadius: 16, height: 265, marginTop: 14, width: "100%" },
});
