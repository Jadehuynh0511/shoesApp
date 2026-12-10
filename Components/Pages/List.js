import React, { useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import axios from "axios";
import { MyContext } from "../src/MyContext";
import { fonts, Text } from "../src/Typography";
import { AppScreen, CatalogCard, PageHeading, palette, StateMessage } from "../src/CommerceUI";

const sortOptions = [
  { key: "latest", label: "Latest" },
  { key: "price_asc", label: "Price: low" },
  { key: "price_desc", label: "Price: high" },
];
const priceOptions = [
  { key: "all", label: "All prices" },
  { key: "under2", label: "Under 2M", max_price: 1999999 },
  { key: "2to3", label: "2M–3M", min_price: 2000000, max_price: 3000000 },
  { key: "over3", label: "Over 3M", min_price: 3000001 },
];

export default function List({ Type }) {
  const { Localhost } = useContext(MyContext);
  const [products, setProducts] = useState([]);
  const [sort, setSort] = useState("latest");
  const [priceFilter, setPriceFilter] = useState("all");
  const [reload, setReload] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);
  const priceParams = priceOptions.find((option) => option.key === priceFilter);

  useEffect(() => {
    const version = ++requestVersion.current;
    loadingMoreRef.current = false;
    setLoadingMore(false); setProducts([]); setPage(1); setHasMore(true); setLoading(true); setError("");
    axios.get(`${Localhost}product_by_type.php`, { params: { id_type: Type.id, page: 1, sort,
      min_price: priceParams.min_price, max_price: priceParams.max_price } })
      .then((response) => {
        if (version !== requestVersion.current) return;
        const next = Array.isArray(response.data) ? response.data : [];
        setProducts(next); setHasMore(next.length === 10);
      })
      .catch(() => { if (version === requestVersion.current) setError("Could not load this collection."); })
      .finally(() => { if (version === requestVersion.current) setLoading(false); });
    return () => { requestVersion.current += 1; };
  }, [Localhost, Type.id, sort, priceFilter, reload]);

  const loadMore = async () => {
    if (loading || loadingMoreRef.current || !hasMore || error) return;
    const version = requestVersion.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const response = await axios.get(`${Localhost}product_by_type.php`, { params: { id_type: Type.id, page: page + 1, sort,
        min_price: priceParams.min_price, max_price: priceParams.max_price } });
      if (version !== requestVersion.current) return;
      const next = Array.isArray(response.data) ? response.data : [];
      setProducts((current) => [...current, ...next]);
      setPage((current) => current + 1);
      setHasMore(next.length === 10);
    } catch { if (version === requestVersion.current) setError("Could not load more shoes. Pull down to retry."); }
    finally { if (version === requestVersion.current) { loadingMoreRef.current = false; setLoadingMore(false); } }
  };

  return <AppScreen>
    <FlatList data={products} keyExtractor={(item) => String(item.id)} numColumns={2}
      contentContainerStyle={styles.list} onEndReached={loadMore} onEndReachedThreshold={0.4}
      refreshing={loading} onRefresh={() => setReload((current) => current + 1)}
      ListHeaderComponent={<>
        <PageHeading eyebrow="COLLECTION" title={Type.name} description="Find the pair that fits your style." />
        <View style={styles.sortRow}>{sortOptions.map((option) => <Pressable key={option.key}
          accessibilityRole="button" accessibilityState={{ selected: sort === option.key }}
          onPress={() => setSort(option.key)}
          style={[styles.sortButton, sort === option.key && styles.sortSelected]}>
          <Text style={[styles.sortText, sort === option.key && styles.sortTextSelected]}>{option.label}</Text>
        </Pressable>)}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.priceRow}>
          {priceOptions.map((option) => <Pressable key={option.key} accessibilityRole="button"
            accessibilityState={{ selected: priceFilter === option.key }} onPress={() => setPriceFilter(option.key)}
            style={[styles.priceButton, priceFilter === option.key && styles.priceSelected]}>
            <Text style={[styles.sortText, priceFilter === option.key && styles.sortTextSelected]}>{option.label}</Text>
          </Pressable>)}
        </ScrollView>
      </>}
      renderItem={({ item }) => <View style={styles.cell}><CatalogCard product={item} /></View>}
      ListEmptyComponent={loading ? <StateMessage loading title="Loading shoes" /> :
        <StateMessage icon={error ? "cloud-offline-outline" : "cube-outline"}
          title={error ? "Couldn't load collection" : "No shoes here yet"} description={error || "Explore another collection."} />}
      ListFooterComponent={loadingMore ? <ActivityIndicator color={palette.mint} style={styles.footer} /> :
        error && products.length ? <Text style={styles.footerError}>{error}</Text> : null}
    />
  </AppScreen>;
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  cell: { width: "50%" },
  sortRow: { flexDirection: "row", gap: 8, paddingHorizontal: 22, paddingBottom: 15 },
  sortButton: { borderColor: palette.border, borderRadius: 11, borderWidth: 1, justifyContent: "center", minHeight: 42, paddingHorizontal: 11 },
  sortSelected: { backgroundColor: palette.mint, borderColor: palette.mint },
  sortText: { color: palette.muted, fontFamily: fonts.medium, fontSize: 12 },
  sortTextSelected: { color: palette.background },
  priceRow: { gap: 8, paddingHorizontal: 22, paddingBottom: 16 },
  priceButton: { borderColor: palette.border, borderRadius: 11, borderWidth: 1, justifyContent: "center", minHeight: 42, paddingHorizontal: 12 },
  priceSelected: { backgroundColor: palette.mint, borderColor: palette.mint },
  footer: { padding: 20 }, footerError: { color: palette.muted, padding: 20, textAlign: "center" },
});
