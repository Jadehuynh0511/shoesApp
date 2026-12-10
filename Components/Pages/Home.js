import React, { useContext } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import axios from "axios";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";
import { AppScreen, CatalogCard, formatPrice, imageUrl, PageHeading, palette, productImages, StateMessage } from "../src/CommerceUI";

export default function Home() {
  const navigation = useNavigation();
  const { HomeData, Type, Localhost, catalogLoading, catalogError, setCatalogLoading, setCatalogError, setHomeData, setType } = useContext(MyContext);
  const featured = HomeData.filter((product) => Number(product.isNew) === 1).slice(0, 8);
  const spotlight = featured[0] || HomeData[0];
  const newArrivals = featured.length > 1 ? featured.slice(1) : featured;
  const spotlightImage = spotlight ? imageUrl(Localhost, productImages(spotlight)[0]) : null;
  const retry = async () => {
    setCatalogLoading(true); setCatalogError(false);
    try {
      const response = await axios.get(Localhost);
      setHomeData(response.data.product || []);
      setType(response.data.type || []);
    } catch { setCatalogError(true); }
    finally { setCatalogLoading(false); }
  };

  return <AppScreen>
    {catalogLoading ? <StateMessage loading title="Loading collection" description="Finding your next pair." /> :
      catalogError ? <StateMessage icon="cloud-offline-outline" title="Couldn't load shoes" description="Check your connection and try again." action="Try again" onAction={retry} /> :
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PageHeading eyebrow="THE SHOE EDIT" title="Find your next pair" description="Classics and new shapes, picked for your rotation." />
        {spotlight ? <View style={styles.hero}>
          <View style={styles.heroVisual}>
            {spotlightImage ? <Image source={{ uri: spotlightImage }} resizeMode="contain" style={styles.heroPhoto} /> :
              <Ionicons name="image-outline" size={38} color={palette.muted} />}
            <Text style={[styles.heroImageTag, spotlight.soldOut && styles.heroSoldOutTag]}>
              {spotlight.soldOut ? "HẾT HÀNG" : "THE WEEK'S PICK"}
            </Text>
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroKicker}>{spotlight.nameType || "FEATURED SHOE"}</Text>
            <Text numberOfLines={2} style={styles.heroTitle}>{spotlight.name || spotlight.nameProduct}</Text>
            <View style={styles.heroBottom}>
              <Text style={styles.heroPrice}>{formatPrice(spotlight.price)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`View ${spotlight.name || spotlight.nameProduct}`}
                onPress={() => navigation.navigate("Item", { product: spotlight })}
                style={({ pressed }) => [styles.heroLink, pressed && styles.pressed]}>
                <Text style={styles.heroLinkText}>View the pair</Text><Ionicons name="arrow-forward" size={17} color={palette.background} />
              </Pressable>
            </View>
          </View>
        </View> : <View style={styles.emptyHero}><Text style={styles.emptyHeroText}>New shoes are on their way.</Text></View>}
        {featured.length > 0 ? <View style={styles.section}>
          <Text style={styles.sectionTitle}>New arrivals</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontal}>
            {newArrivals.map((product) => <CatalogCard compact key={product.id} product={product} />)}
          </ScrollView>
        </View> : null}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Shop by collection</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{Type.map((type) => <Pressable key={type.id}
            accessibilityRole="button" onPress={() => navigation.navigate("SeeAll", { Type: type })}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
            <Text style={styles.chipText}>{type.name}</Text><Ionicons name="arrow-forward" size={15} color={palette.mint} />
          </Pressable>)}</ScrollView>
        </View>
        {Type.map((type) => {
          const products = HomeData.filter((product) => Number(product.idType) === Number(type.id));
          if (!products.length) return null;
          return <View key={type.id} style={styles.section}>
            <View style={styles.sectionHead}><Text style={[styles.sectionTitle, styles.headTitle]}>{type.name}</Text>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate("SeeAll", { Type: type })} style={styles.seeAll}>
                <Text style={styles.seeAllText}>See all</Text><Ionicons name="arrow-forward" size={16} color={palette.mint} />
              </Pressable></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontal}>
              {products.map((product) => <CatalogCard compact key={product.id} product={product} />)}
            </ScrollView>
          </View>;
        })}
      </ScrollView>}
  </AppScreen>;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 38 },
  hero: { backgroundColor: palette.surface, borderRadius: 20, marginHorizontal: 22, overflow: "hidden" },
  heroVisual: { alignItems: "center", backgroundColor: "#F4F4F2", height: 190, justifyContent: "center", position: "relative" },
  heroPhoto: { height: "100%", width: "100%" },
  heroImageTag: { backgroundColor: palette.background, borderRadius: 6, color: palette.text, fontFamily: fonts.semiBold,
    fontSize: 10, left: 15, letterSpacing: 1, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 7, position: "absolute", top: 15 },
  heroSoldOutTag: { backgroundColor: palette.danger },
  heroCopy: { padding: 19 },
  heroKicker: { color: palette.mint, fontFamily: fonts.semiBold, fontSize: 11, letterSpacing: 1.2 },
  heroTitle: { color: palette.text, fontFamily: fonts.bold, fontSize: 24, lineHeight: 29, marginTop: 7 },
  heroBottom: { alignItems: "center", flexDirection: "row", gap: 10, justifyContent: "space-between", marginTop: 16 },
  heroPrice: { color: palette.text, fontFamily: fonts.semiBold, fontSize: 15 },
  heroLink: { alignItems: "center", backgroundColor: palette.mint, borderRadius: 10, flexDirection: "row", gap: 7,
    justifyContent: "center", minHeight: 44, paddingHorizontal: 13 },
  heroLinkText: { color: palette.background, fontFamily: fonts.semiBold, fontSize: 12 },
  emptyHero: { backgroundColor: palette.surface, borderRadius: 20, marginHorizontal: 22, padding: 25 },
  emptyHeroText: { color: palette.muted, fontSize: 14 },
  section: { marginTop: 28 },
  sectionHead: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginHorizontal: 22 },
  sectionTitle: { color: palette.text, fontFamily: fonts.bold, fontSize: 21, marginHorizontal: 22, marginBottom: 12 },
  headTitle: { marginHorizontal: 0 },
  horizontal: { paddingHorizontal: 17 },
  chips: { flexDirection: "row", gap: 9, paddingHorizontal: 22 },
  chip: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 9, minHeight: 44, paddingHorizontal: 13 },
  chipText: { color: palette.text, fontFamily: fonts.medium, fontSize: 13 },
  seeAll: { alignItems: "center", flexDirection: "row", gap: 4, minHeight: 44, marginTop: -12 },
  seeAllText: { color: palette.mint, fontFamily: fonts.medium, fontSize: 13 },
  pressed: { opacity: 0.7 },
});
