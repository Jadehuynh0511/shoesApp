import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function Avatar({ image, size = 104 }) {
  const frame = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[styles.frame, frame]}>
      {image ? (
        <Image source={{ uri: image }} style={frame} resizeMode="cover" />
      ) : (
        <Ionicons name="person-outline" size={size * 0.48} color="#9FF8EF" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    backgroundColor: "#303744",
    borderColor: "#9FF8EF",
    borderWidth: 2,
    justifyContent: "center",
    overflow: "hidden",
  },
});
