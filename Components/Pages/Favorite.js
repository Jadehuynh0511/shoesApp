import React, { useCallback, useContext, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import axios from "axios";
import Auth_Config from "../API/Auth_Config";
import Get_Favor from "../API/Get_Favor";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";
import { AppScreen, formatPrice, PageHeading, palette, ProductPhoto, StateMessage } from "../src/CommerceUI";

export default function Favorite() {
  const navigation = useNavigation();
  const auth = useContext(MyContext);
  const { FavoriteData, Localhost, User, Token, setFavoriteData } = auth;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    const result = await Get_Favor({ setFavoriteData, Localhost, User, Token });
    if (!result) setError("Could not load favorites. Check your connection.");
    setLoading(false);
  }, [Localhost, Token, User.id, setFavoriteData]);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const remove = async (item) => {
    if (busy) return;
    setBusy(item.product_id); setError("");
    try {
      await axios.post(`${Localhost}delete_favor.php`, { user_id: User.id, product_id: item.product_id }, Auth_Config(Token));
      setFavoriteData((current) => current.filter((entry) => Number(entry.product_id) !== Number(item.product_id)));
    } catch { setError("Could not remove this item. Please try again."); }
    finally { setBusy(null); }
  };

  return <AppScreen>
    {loading && !FavoriteData.length ? <StateMessage loading title="Loading favorites" /> : error && !FavoriteData.length ?
      <StateMessage icon="cloud-offline-outline" title="Favorites unavailable" description={error} action="Try again" onAction={refresh} /> :
      !FavoriteData.length ? <StateMessage icon="heart-outline" title="No favorites yet" description="Save the shoes you love so you can find them again."
        action="Explore shoes" onAction={() => navigation.navigate("Main", { screen: "Home" })} /> :
      <FlatList data={FavoriteData} keyExtractor={(item) => String(item.product_id)}
        refreshing={loading} onRefresh={refresh} contentContainerStyle={styles.list}
        ListHeaderComponent={<><PageHeading eyebrow="SAVED FOR LATER" title="Favorites" description={`${FavoriteData.length} saved pair${FavoriteData.length === 1 ? "" : "s"}`} />
          {error ? <Text style={styles.error}>{error}</Text> : null}</>}
        renderItem={({ item }) => <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.name}`} onPress={() => navigation.navigate("Main", { screen: "Item", params: { product: item } })}>
            <ProductPhoto product={item} style={styles.photo} /></Pressable>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Main", { screen: "Item", params: { product: item } })} style={styles.copy}>
            <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
            <Text style={styles.price}>{formatPrice(item.price)}</Text>
            <Text style={styles.meta}>{[item.color, item.material].filter(Boolean).join(" · ")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.name} from favorites`} disabled={busy === item.product_id}
            onPress={() => remove(item)} style={styles.remove}>
            <Ionicons name="heart" size={23} color={palette.danger} /></Pressable>
        </View>} />}
  </AppScreen>;
}

const styles = StyleSheet.create({
  list: { paddingBottom: 34 }, row: { alignItems: "center", borderBottomColor: palette.border, borderBottomWidth: 1, flexDirection: "row", marginHorizontal: 22, paddingVertical: 14 },
  photo: { borderRadius: 12, height: 92, width: 92 }, copy: { flex: 1, marginLeft: 14, paddingVertical: 4 },
  name: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 15 }, price: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 14, marginTop: 7 },
  meta: { color: palette.muted, fontSize: 12, marginTop: 4 }, remove: { alignItems: "center", height: 48, justifyContent: "center", width: 48 },
  error: { color: "#FFB1B1", fontSize: 13, marginHorizontal: 22, marginBottom: 8 },
});
