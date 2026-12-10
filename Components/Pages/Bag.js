import React, { useCallback, useContext, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import axios from "axios";
import Auth_Config from "../API/Auth_Config";
import Get_Cart from "../API/Get_Cart";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";
import bagQuantity from "../src/bagQuantity";
import { ActionButton, AppScreen, formatPrice, PageHeading, palette, ProductPhoto, StateMessage } from "../src/CommerceUI";

export default function Bag() {
  const navigation = useNavigation();
  const auth = useContext(MyContext);
  const { User, Localhost, Token, BagData, totalPrice } = auth;
  const itemCount = bagQuantity(BagData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const busyRef = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    const result = await Get_Cart(auth);
    if (!result) setError("Could not load your bag. Check your connection.");
    setLoading(false);
  }, [User.id, Localhost, Token]);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const changeLine = async (item, quantity) => {
    const key = `${item.product_id}-${item.size}`;
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(key); setError("");
    try {
      await axios.post(`${Localhost}${quantity === 0 ? "delete_cart.php" : "change_quantity_cart.php"}`,
        { user_id: User.id, product_id: item.product_id, size: item.size, ...(quantity ? { quantity } : {}) }, Auth_Config(Token));
      const result = await Get_Cart(auth);
      if (!result) setError("The bag changed, but it could not be refreshed. Pull down to retry.");
    } catch (requestError) { setError(requestError.response?.data?.code === "OUT_OF_STOCK" ?
      "This size no longer has enough stock. Remove it or choose a smaller quantity." :
      "Could not update your bag. Please try again."); }
    finally { busyRef.current = false; setBusy(""); }
  };

  const openProduct = (item) => navigation.navigate("Main", { screen: "Item", params: { product: { ...item, id: item.product_id } } });

  return <AppScreen>
    {loading && !BagData.length ? <StateMessage loading title="Loading bag" /> : error && !BagData.length ?
      <StateMessage icon="cloud-offline-outline" title="Bag unavailable" description={error} action="Try again" onAction={refresh} /> :
      !BagData.length ? <StateMessage icon="bag-outline" title="Your bag is empty" description="Find a pair you love and add it to your bag."
        action="Explore shoes" onAction={() => navigation.navigate("Main", { screen: "Home" })} /> : <>
        <FlatList data={BagData} keyExtractor={(item) => String(item.id || `${item.product_id}-${item.size}`)}
          contentContainerStyle={styles.list} refreshing={loading} onRefresh={refresh}
          ListHeaderComponent={<><PageHeading eyebrow="YOUR SELECTION" title="My bag" description={`${itemCount} item${itemCount === 1 ? "" : "s"} ready for checkout`} />
            {error ? <Text style={styles.error}>{error}</Text> : null}</>}
          renderItem={({ item }) => <View style={styles.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.name}`} onPress={() => openProduct(item)}>
              <ProductPhoto product={item} style={styles.photo} /></Pressable>
            <View style={styles.info}><Pressable accessibilityRole="button" onPress={() => openProduct(item)}>
              <Text numberOfLines={2} style={styles.name}>{item.name || `Product #${item.product_id}`}</Text></Pressable>
              <Text style={styles.meta}>Size {item.size}</Text>
              <Text style={styles.price}>{formatPrice(Number(item.price) * Number(item.quantity))}</Text>
              <View style={styles.controls}>
                <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" disabled={Boolean(busy) || Number(item.quantity) <= 1}
                  onPress={() => changeLine(item, Number(item.quantity) - 1)} style={styles.control}>
                  <Ionicons name="remove" size={19} color={palette.text} /></Pressable>
                <Text style={styles.quantity}>{item.quantity}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" disabled={Boolean(busy) || Number(item.quantity) >= 99}
                  onPress={() => changeLine(item, Number(item.quantity) + 1)} style={styles.control}>
                  <Ionicons name="add" size={19} color={palette.text} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.name} from bag`} disabled={Boolean(busy)}
                  onPress={() => changeLine(item, 0)} style={styles.remove}>
                  <Ionicons name="trash-outline" size={19} color="#FF9CA4" /></Pressable>
              </View>
            </View></View>} />
        <View style={styles.footer}><View style={styles.totalRow}><Text style={styles.totalLabel}>Subtotal</Text><Text style={styles.total}>{formatPrice(totalPrice)}</Text></View>
          <ActionButton title="Continue to checkout" onPress={() => navigation.navigate("CheckOut")} disabled={Boolean(busy)} /></View>
      </>}
  </AppScreen>;
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24 },
  row: { borderBottomColor: palette.border, borderBottomWidth: 1, flexDirection: "row", marginHorizontal: 22, paddingVertical: 16 },
  photo: { borderRadius: 12, height: 104, width: 104 },
  info: { flex: 1, marginLeft: 15 },
  name: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 15 },
  meta: { color: palette.muted, fontSize: 12, marginTop: 5 },
  price: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 14, marginTop: 7 },
  controls: { alignItems: "center", flexDirection: "row", marginTop: 9 },
  control: { alignItems: "center", backgroundColor: palette.surface, borderRadius: 9, height: 42, justifyContent: "center", width: 42 },
  quantity: { color: palette.text, fontFamily: fonts.medium, fontSize: 14, minWidth: 36, textAlign: "center" },
  remove: { alignItems: "center", height: 44, justifyContent: "center", marginLeft: "auto", width: 44 },
  footer: { borderTopColor: palette.border, borderTopWidth: 1, paddingBottom: 10, paddingHorizontal: 22, paddingTop: 15 },
  totalRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 13 },
  totalLabel: { color: palette.muted, fontSize: 14 }, total: { color: palette.mint, fontFamily: fonts.bold, fontSize: 20 },
  error: { color: "#FFB1B1", fontSize: 13, marginHorizontal: 22, marginBottom: 8 },
});
