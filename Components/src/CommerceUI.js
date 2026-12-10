import React, { useContext } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import Menu_bar from "./Menu_bar";
import { MyContext } from "./MyContext";
import { fonts, Text } from "./Typography";

export const palette = {
  background: "#232832",
  surface: "#303744",
  surfaceRaised: "#37404D",
  mint: "#9FF8EF",
  text: "#FFFFFF",
  muted: "#AAB5C2",
  border: "#46505E",
  danger: "#D84B57",
};

export function formatPrice(value) {
  return `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} ₫`;
}

export function productImages(product) {
  const images = Array.isArray(product?.images) ? product.images : [];
  return images.flatMap((image) => typeof image === "string" ? image.split("|") : [])
    .map((image) => image.trim()).filter(Boolean);
}

export function imageUrl(baseUrl, image) {
  if (!image) return null;
  return /^https?:\/\//i.test(image) ? image :
    `${baseUrl}images/${image.split("/").map(encodeURIComponent).join("/")}`;
}

export function AppScreen({ children, style }) {
  return (
    <SafeAreaView style={[styles.screen, style]}>
      <View style={styles.topBar}><Menu_bar /></View>
      <View style={styles.body}>{children}</View>
    </SafeAreaView>
  );
}

export function PageHeading({ eyebrow, title, description }) {
  return (
    <View style={styles.heading}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.pageTitle}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

export function ActionButton({ title, onPress, disabled, loading, secondary, danger, style }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.action, secondary && styles.actionSecondary, danger && styles.actionDanger,
        (disabled || loading) && styles.actionDisabled, pressed && styles.pressed, style]}
    >
      {loading ? <ActivityIndicator color={secondary ? palette.mint : palette.background} /> :
        <Text style={[styles.actionText, secondary && styles.actionTextSecondary]}>{title}</Text>}
    </Pressable>
  );
}

export function StateMessage({ icon = "cube-outline", title, description, action, onAction, loading }) {
  return (
    <View style={styles.state}>
      {loading ? <ActivityIndicator size="large" color={palette.mint} /> :
        <View style={styles.stateIcon}><Ionicons name={icon} size={32} color={palette.mint} /></View>}
      <Text style={styles.stateTitle}>{title}</Text>
      {description ? <Text style={styles.stateDescription}>{description}</Text> : null}
      {action ? <ActionButton title={action} onPress={onAction} secondary style={styles.stateAction} /> : null}
    </View>
  );
}

export function ProductPhoto({ product, style }) {
  const { Localhost } = useContext(MyContext);
  const uri = imageUrl(Localhost, productImages(product)[0]);
  return uri ? <Image source={{ uri }} resizeMode="cover" style={[styles.photo, style]} /> :
    <View style={[styles.photo, styles.noPhoto, style]}><Ionicons name="image-outline" size={30} color={palette.muted} /></View>;
}

export function CatalogCard({ product, compact = false }) {
  const navigation = useNavigation();
  const soldOut = Boolean(product?.soldOut) || (product?.stockTotal !== undefined && Number(product.stockTotal) <= 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product?.name || product?.nameProduct || "Product"}, ${formatPrice(product?.price)}${soldOut ? ", hết hàng" : ""}`}
      onPress={() => navigation.navigate("Main", { screen: "Item", params: { product } })}
      style={({ pressed }) => [styles.card, compact && styles.cardCompact, pressed && styles.pressed]}
    >
      <View style={styles.cardVisual}>
        <ProductPhoto product={product} style={styles.cardPhoto} />
        {soldOut ? <Text style={styles.soldOutTag}>HẾT HÀNG</Text> :
          Number(product?.isNew) === 1 ? <Text style={styles.newTag}>NEW</Text> : null}
      </View>
      <View style={styles.cardCopy}>
        {product?.nameType ? <Text numberOfLines={1} style={styles.cardCategory}>{product.nameType}</Text> : null}
        <Text numberOfLines={2} style={styles.cardName}>{product?.name || product?.nameProduct || "Product"}</Text>
        <Text style={styles.cardPrice}>{formatPrice(product?.price)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: palette.background, flex: 1 },
  topBar: { height: 64, paddingHorizontal: 18, paddingTop: 8 },
  body: { flex: 1 },
  heading: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 18 },
  eyebrow: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 11, letterSpacing: 1.2, marginBottom: 5 },
  pageTitle: { color: palette.text, fontFamily: fonts.bold, fontSize: 27 },
  description: { color: palette.muted, fontSize: 14, lineHeight: 20, marginTop: 6 },
  action: { alignItems: "center", backgroundColor: palette.mint, borderRadius: 14, justifyContent: "center", minHeight: 50, paddingHorizontal: 18 },
  actionSecondary: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1 },
  actionDanger: { backgroundColor: palette.danger },
  actionDisabled: { opacity: 0.5 },
  actionText: { color: palette.background, fontFamily: fonts.semiBold, fontSize: 15 },
  actionTextSecondary: { color: palette.mint },
  pressed: { opacity: 0.72 },
  state: { alignItems: "center", flex: 1, justifyContent: "center", padding: 28 },
  stateIcon: { alignItems: "center", backgroundColor: palette.surface, borderRadius: 26, height: 78, justifyContent: "center", width: 78 },
  stateTitle: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 20, marginTop: 19, textAlign: "center" },
  stateDescription: { color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: 8, textAlign: "center" },
  stateAction: { marginTop: 20, minWidth: 154 },
  photo: { backgroundColor: palette.surface, height: 160, width: "100%" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: palette.surface, borderRadius: 16, margin: 5, overflow: "hidden" },
  cardCompact: { width: 162, flexShrink: 0 },
  cardVisual: { backgroundColor: "#F4F4F2" },
  cardPhoto: { backgroundColor: "#F4F4F2", height: 146 },
  newTag: { backgroundColor: palette.background, borderRadius: 5, color: palette.text, fontFamily: fonts.semiBold,
    fontSize: 10, left: 9, overflow: "hidden", paddingHorizontal: 7, paddingVertical: 5, position: "absolute", top: 9 },
  soldOutTag: { backgroundColor: palette.danger, borderRadius: 5, color: palette.text, fontFamily: fonts.semiBold,
    fontSize: 10, left: 9, overflow: "hidden", paddingHorizontal: 7, paddingVertical: 5, position: "absolute", top: 9 },
  cardCopy: { minHeight: 92, padding: 12 },
  cardCategory: { color: palette.muted, fontFamily: fonts.semiBold, fontSize: 10, letterSpacing: 0.5, marginBottom: 5 },
  cardName: { color: palette.text, fontFamily: fonts.medium, fontSize: 14, minHeight: 34 },
  cardPrice: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 14, marginTop: 5 },
});
