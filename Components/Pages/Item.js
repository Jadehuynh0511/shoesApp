import React, { useContext, useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import axios from "axios";
import Auth_Config from "../API/Auth_Config";
import Get_Cart from "../API/Get_Cart";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";
import { ActionButton, AppScreen, CatalogCard, formatPrice, imageUrl, palette, productImages, StateMessage } from "../src/CommerceUI";

export default function Item() {
  const navigation = useNavigation();
  const { product } = useRoute().params || {};
  const auth = useContext(MyContext);
  const { Localhost, User, Token, BagData, FavoriteData, HomeData } = auth;
  const { width } = useWindowDimensions();
  const galleryWidth = Math.min(width - 44, 520);
  const [size, setSize] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const bagRequestRef = useRef(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [stock, setStock] = useState({ tracked: false, sizes: [] });
  const [stockError, setStockError] = useState(false);

  useEffect(() => {
    if (!product?.id) return;
    let active = true;
    setStock({ tracked: false, sizes: [] });
    setStockError(false);
    setSize(null);
    setQuantity(1);
    axios.get(`${Localhost}product_stock.php`, { params: { id: product.id } })
      .then(({ data }) => {
        if (!active) return;
        const nextSizes = data.sizes || [];
        setStock({ tracked: Boolean(data.tracked), sizes: nextSizes });
        if (data.tracked) setSize((current) => nextSizes.some((entry) =>
          String(entry.size) === current && Number(entry.quantity) > 0) ? current : null);
        setQuantity(1);
      })
      .catch(() => { if (active) setStockError(true); });
    return () => { active = false; };
  }, [Localhost, product?.id]);

  if (!product?.id) return <AppScreen><StateMessage title="Product unavailable" description="This shoe could not be opened." /></AppScreen>;
  const images = productImages(product);
  const stockBySize = new Map(stock.sizes.map((entry) => [String(entry.size), Number(entry.quantity)]));
  const listedSizes = stock.sizes.map((entry) => String(entry.size));
  const selectedAvailable = stockBySize.get(size) || 0;
  const maxQuantity = size ? selectedAvailable : 1;
  const soldOut = stock.tracked && !stock.sizes.some((entry) => Number(entry.quantity) > 0);
  const favorite = FavoriteData.some((entry) => Number(entry.product_id) === Number(product.id));
  const related = HomeData.filter((entry) => Number(entry.idType ?? entry.id_type) === Number(product.idType ?? product.id_type) && entry.id !== product.id).slice(0, 4);

  const addToBag = async () => {
    if (bagRequestRef.current) return;
    if (!stock.tracked) { setMessage("Stock is unavailable. Please try again shortly."); return; }
    if (!size) { setMessage("Choose a size first."); return; }
    const existing = BagData.find((entry) => Number(entry.product_id) === Number(product.id) && String(entry.size) === size);
    const nextQuantity = Number(existing?.quantity || 0) + quantity;
    if (nextQuantity > 99) { setMessage("The maximum quantity is 99."); return; }
    if (stock.tracked && nextQuantity > selectedAvailable) {
      setMessage(`Only ${selectedAvailable} available in size ${size}.`); return;
    }
    bagRequestRef.current = true; setBusy(true); setMessage("");
    try {
      await axios.post(`${Localhost}${existing ? "change_quantity_cart.php" : "add_cart.php"}`,
        { user_id: User.id, product_id: product.id, size, quantity: nextQuantity }, Auth_Config(Token));
      await Get_Cart(auth);
      setMessage("Added to your bag.");
    } catch (error) { setMessage(error.response?.data?.code === "OUT_OF_STOCK" ?
      "This size no longer has enough stock. Please choose a smaller quantity." : "Could not update your bag. Please try again."); }
    finally { bagRequestRef.current = false; setBusy(false); }
  };

  const toggleFavorite = async () => {
    if (favoriteBusy) return;
    setFavoriteBusy(true); setMessage("");
    try {
      await axios.post(`${Localhost}${favorite ? "delete_favor.php" : "add_favor.php"}`,
        { user_id: User.id, product_id: product.id }, Auth_Config(Token));
      auth.setFavoriteData((current) => favorite ? current.filter((entry) => Number(entry.product_id) !== Number(product.id)) :
        [...current, { product_id: product.id }]);
    } catch { setMessage("Could not update favorites. Please try again."); }
    finally { setFavoriteBusy(false); }
  };

  const buyNow = () => {
    if (!stock.tracked) { setMessage("Stock is unavailable. Please try again shortly."); return; }
    if (!size) { setMessage("Choose a size first."); return; }
    if (stock.tracked && quantity > selectedAvailable) {
      setMessage(`Only ${selectedAvailable} available in size ${size}.`); return;
    }
    navigation.navigate("Buy Now", { product_id: product.id, size, quantity, product });
  };

  return <AppScreen>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}><View style={styles.titleCopy}>
        <Text style={styles.eyebrow}>{product.nameType || "SHOES"}</Text>
        <Text style={styles.title}>{product.name || product.nameProduct}</Text>
        {soldOut ? <Text style={styles.soldOutLabel}>HẾT HÀNG</Text> : null}
        <Text style={styles.price}>{formatPrice(product.price)}</Text>
      </View>
        <Pressable accessibilityRole="button" accessibilityLabel={favorite ? "Remove from favorites" : "Add to favorites"}
          disabled={favoriteBusy} onPress={toggleFavorite} style={styles.favorite}>
          <Ionicons name={favorite ? "heart" : "heart-outline"} size={24} color={favorite ? palette.danger : palette.mint} />
        </Pressable></View>
      <View style={[styles.gallery, { width: galleryWidth, height: galleryWidth }]}>
        {images.length ? <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          onScroll={(event) => setGalleryIndex(Math.round(event.nativeEvent.contentOffset.x / galleryWidth))}
          scrollEventThrottle={32}>
          {images.map((image, index) => <Image key={`${image}-${index}`} source={{ uri: imageUrl(Localhost, image) }}
            resizeMode="contain" style={{ width: galleryWidth, height: galleryWidth }} />)}
        </ScrollView> : <View style={styles.noImage}><Ionicons name="image-outline" size={46} color={palette.muted} />
          <Text style={styles.muted}>No photo available</Text></View>}
      </View>
      {images.length > 1 ? <View style={styles.dots}>{images.map((_, index) => <View key={index} style={[styles.dot, index === galleryIndex && styles.dotActive]} />)}</View> : null}
      <View style={styles.section}><Text style={styles.label}>Select size</Text>
        <View style={styles.sizes}>{listedSizes.map((option) => {
          const unavailable = !stock.tracked || !stockBySize.get(option);
          return <Pressable key={option} accessibilityRole="button"
            accessibilityLabel={`Size ${option}${unavailable ? ", sold out" : ""}`}
            accessibilityState={{ selected: size === option, disabled: unavailable }} disabled={unavailable}
            onPress={() => { setSize(option); setQuantity(1); setMessage(""); }}
            style={[styles.size, size === option && styles.sizeSelected, unavailable && styles.sizeUnavailable]}>
            <Text style={[styles.sizeText, size === option && styles.sizeTextSelected,
              unavailable && styles.sizeTextUnavailable]}>{option}</Text></Pressable>;
        })}</View>
        <Text style={styles.stockHint}>{stockError ? "Could not check stock. Reopen this product to try again." :
          !stock.tracked ? "Checking sizes..." : soldOut ? "Sold out in every size" :
          size ? `${selectedAvailable} available in size ${size}` : "Unavailable sizes are crossed out"}</Text>
      </View>
      <View style={styles.section}><Text style={styles.label}>Quantity</Text>
        <View style={styles.quantityRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity"
            accessibilityState={{ disabled: quantity <= 1 }} disabled={quantity <= 1}
            onPress={() => setQuantity((current) => Math.max(1, current - 1))}
            style={[styles.quantityButton, quantity <= 1 && styles.quantityDisabled]}>
            <Ionicons name="remove" size={20} color={palette.text} /></Pressable>
          <Text style={styles.quantityText}>{quantity}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity"
            accessibilityState={{ disabled: !stock.tracked || soldOut || quantity >= maxQuantity }}
            disabled={!stock.tracked || soldOut || quantity >= maxQuantity}
            onPress={() => setQuantity((current) => Math.min(99, maxQuantity, current + 1))}
            style={[styles.quantityButton, (!stock.tracked || soldOut || quantity >= maxQuantity) && styles.quantityDisabled]}>
            <Ionicons name="add" size={20} color={palette.text} /></Pressable>
        </View></View>
      {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
      <View style={styles.actions}><ActionButton title="Add to bag" onPress={addToBag} loading={busy} disabled={!stock.tracked || soldOut} secondary style={styles.actionHalf} />
        <ActionButton title="Buy now" onPress={buyNow} disabled={!stock.tracked || soldOut} style={styles.actionHalf} /></View>
      <View style={styles.section}><Text style={styles.label}>Details</Text>
        <Text style={styles.meta}>{[product.color, product.material].filter(Boolean).join(" · ")}</Text>
        <Text numberOfLines={expanded ? undefined : 5} style={styles.description}>{product.description}</Text>
        {product.description?.length > 300 ? <Pressable accessibilityRole="button" onPress={() => setExpanded(!expanded)} style={styles.readMore}>
          <Text style={styles.readMoreText}>{expanded ? "Show less" : "Read more"}</Text></Pressable> : null}</View>
      {related.length ? <View style={styles.related}><Text style={styles.label}>You might also like</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.relatedList}>
          {related.map((entry) => <CatalogCard compact key={entry.id} product={entry} />)}</ScrollView></View> : null}
    </ScrollView>
  </AppScreen>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 38 },
  titleRow: { flexDirection: "row", paddingHorizontal: 22, paddingTop: 12 },
  titleCopy: { flex: 1 }, eyebrow: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 11, letterSpacing: 1.1 },
  title: { color: palette.text, fontFamily: fonts.bold, fontSize: 27, lineHeight: 31, marginTop: 6 },
  soldOutLabel: { alignSelf: "flex-start", backgroundColor: palette.danger, borderRadius: 6, color: palette.text,
    fontFamily: fonts.semiBold, fontSize: 11, marginTop: 10, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 5 },
  price: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 19, marginTop: 8 },
  favorite: { alignItems: "center", backgroundColor: palette.surface, borderRadius: 14, height: 48, justifyContent: "center", marginLeft: 12, width: 48 },
  gallery: { alignSelf: "center", backgroundColor: palette.surface, borderRadius: 20, marginTop: 19, overflow: "hidden" },
  noImage: { alignItems: "center", flex: 1, justifyContent: "center" }, muted: { color: palette.muted, marginTop: 8 },
  dots: { alignSelf: "center", flexDirection: "row", gap: 6, marginTop: 12 }, dot: { backgroundColor: palette.border, borderRadius: 4, height: 6, width: 6 }, dotActive: { backgroundColor: palette.mint, width: 20 },
  section: { marginHorizontal: 22, marginTop: 26 }, label: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 17, marginBottom: 12 },
  sizes: { flexDirection: "row", flexWrap: "wrap", gap: 9 }, size: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: 11, borderWidth: 1, height: 46, justifyContent: "center", width: 52 },
  sizeSelected: { backgroundColor: palette.mint, borderColor: palette.mint }, sizeText: { color: palette.text, fontFamily: fonts.medium, fontSize: 14 }, sizeTextSelected: { color: palette.background },
  sizeUnavailable: { opacity: 0.45 }, sizeTextUnavailable: { textDecorationLine: "line-through" },
  stockHint: { color: palette.muted, fontSize: 12, marginTop: 10 },
  quantityRow: { alignItems: "center", flexDirection: "row" }, quantityButton: { alignItems: "center", backgroundColor: palette.surface, borderRadius: 11, height: 46, justifyContent: "center", width: 46 }, quantityText: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 17, minWidth: 50, textAlign: "center" },
  quantityDisabled: { opacity: 0.45 },
  message: { color: palette.mint, fontSize: 13, marginHorizontal: 22, marginTop: 18 },
  actions: { flexDirection: "row", gap: 10, marginHorizontal: 22, marginTop: 20 }, actionHalf: { flex: 1 },
  meta: { color: palette.mint, fontSize: 13, marginBottom: 8 }, description: { color: palette.muted, fontSize: 14, lineHeight: 22 },
  readMore: { alignSelf: "flex-start", minHeight: 40, justifyContent: "center" }, readMoreText: { color: palette.mint, fontFamily: fonts.medium, fontSize: 13 },
  related: { marginTop: 30, paddingLeft: 22 }, relatedList: { paddingRight: 18 },
});
