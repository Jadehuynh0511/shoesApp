import React, { forwardRef } from "react";
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
} from "react-native";

export const fonts = {
  light: "Inter_300Light",
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semiBold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extraBold: "Inter_800ExtraBold",
};

function familyForStyle(style) {
  const flattenedStyle = StyleSheet.flatten(style) || {};

  if (flattenedStyle.fontFamily) {
    return flattenedStyle.fontFamily;
  }

  const weight = String(flattenedStyle.fontWeight || "400");
  if (weight === "bold" || Number(weight) >= 700) return fonts.bold;
  if (Number(weight) >= 600) return fonts.semiBold;
  if (Number(weight) >= 500) return fonts.medium;
  if (Number(weight) <= 300) return fonts.light;
  return fonts.regular;
}

function sizeForStyle(style) {
  const size = StyleSheet.flatten(style)?.fontSize;
  if (typeof size !== "number") return 13;
  if (size >= 25) return Math.round(size * 0.8);
  if (size >= 20) return Math.round(size * 0.86);
  if (size >= 13) return Math.round(size * 0.92);
  return size;
}

export const Text = forwardRef(function Text({ style, ...props }, ref) {
  return (
    <NativeText
      ref={ref}
      {...props}
      style={[style, { fontFamily: familyForStyle(style), fontSize: sizeForStyle(style), fontWeight: "normal" }]}
    />
  );
});

export const TextInput = forwardRef(function TextInput(
  { style, ...props },
  ref
) {
  return (
    <NativeTextInput
      ref={ref}
      {...props}
      style={[style, { fontFamily: familyForStyle(style), fontSize: sizeForStyle(style), fontWeight: "normal" }]}
    />
  );
});
