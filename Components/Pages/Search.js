import React, { useContext, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import { MyContext } from "../src/MyContext";
import { fonts, Text, TextInput } from "../src/Typography";
import { AppScreen, CatalogCard, PageHeading, palette, StateMessage } from "../src/CommerceUI";

export default function Search() {
  const { Localhost } = useContext(MyContext);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const requestVersion = useRef(0);

  const search = async () => {
    const term = query.trim();
    if (term.length < 3) { setMessage("Enter at least 3 characters to search."); return; }
    const version = ++requestVersion.current;
    setMessage(""); setStatus("loading");
    try {
      const response = await axios.get(`${Localhost}search.php`, { params: { key: term } });
      if (version !== requestVersion.current) return;
      const next = Array.isArray(response.data) ? response.data : [];
      setResults(next);
      setStatus(next.length ? "results" : "empty");
    } catch {
      if (version === requestVersion.current) setStatus("error");
    }
  };

  return <AppScreen>
    <PageHeading eyebrow="FIND YOUR FIT" title="Search shoes" description="Search by model, style or material." />
    <View style={styles.searchBar}>
      <Ionicons name="search-outline" size={21} color={palette.muted} />
      <TextInput accessibilityLabel="Search shoes" autoCapitalize="none" autoCorrect={false}
        returnKeyType="search" onSubmitEditing={search} onChangeText={(text) => {
          requestVersion.current += 1; setQuery(text); setMessage(""); setResults([]); setStatus("idle");
        }}
        placeholder="What are you looking for?" placeholderTextColor={palette.muted} style={styles.input} value={query} />
      {query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => {
        requestVersion.current += 1; setQuery(""); setResults([]); setStatus("idle");
      }} style={styles.iconButton}>
        <Ionicons name="close-circle" size={20} color={palette.muted} /></Pressable> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Run search" onPress={search} style={styles.searchButton}>
        <Ionicons name="arrow-forward" size={20} color={palette.background} /></Pressable>
    </View>
    {message ? <Text accessibilityRole="alert" style={styles.validation}>{message}</Text> : null}
    {status === "results" ? <FlatList data={results} keyExtractor={(item) => String(item.id)}
      numColumns={2} contentContainerStyle={styles.results}
      ListHeaderComponent={<Text style={styles.count}>{results.length} result{results.length === 1 ? "" : "s"}</Text>}
      renderItem={({ item }) => <View style={styles.cell}><CatalogCard product={item} /></View>} /> :
      <StateMessage loading={status === "loading"}
        icon={status === "error" ? "cloud-offline-outline" : "search-outline"}
        title={status === "idle" ? "Ready when you are" : status === "loading" ? "Searching" : status === "empty" ? "No matches yet" : "Search unavailable"}
        description={status === "idle" ? "Type at least 3 letters to discover a pair." : status === "empty" ? "Try another model or a broader word." : status === "error" ? "Check your connection and try again." : ""}
        action={status === "error" ? "Try again" : null} onAction={search} />}
  </AppScreen>;
}

const styles = StyleSheet.create({
  searchBar: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: 14, borderWidth: 1, flexDirection: "row", marginHorizontal: 22, minHeight: 54, paddingLeft: 14 },
  input: { color: palette.text, flex: 1, fontSize: 15, minHeight: 52, paddingHorizontal: 11 },
  iconButton: { alignItems: "center", justifyContent: "center", minHeight: 44, minWidth: 36 },
  searchButton: { alignItems: "center", backgroundColor: palette.mint, borderRadius: 11, height: 42, justifyContent: "center", marginRight: 5, width: 44 },
  validation: { color: "#FFB1B1", fontSize: 12, marginHorizontal: 23, marginTop: 9 },
  results: { paddingBottom: 30 }, count: { color: palette.muted, fontFamily: fonts.medium, fontSize: 13, paddingHorizontal: 22, paddingVertical: 14 },
  cell: { width: "50%" },
});
