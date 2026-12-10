import React, { useContext } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { DrawerActions, useNavigation, useRoute } from "@react-navigation/native";
import Home from "../assets/home.svg";
import Menu from "../assets/Menu.svg";
import Search from "../assets/Search.svg";
import Bag from "../assets/Bag.svg";
import User from "../assets/User.svg";
import Avatar from "./Avatar";
import { MyContext } from "./MyContext";
import { fonts, Text } from "./Typography";
import bagQuantity from "./bagQuantity";

export default function Menu_bar() {
  const navigation = useNavigation();
  const routeName = useRoute().name;
  const { AvatarImage, BagData } = useContext(MyContext);
  const bagCount = bagQuantity(BagData);
  const buttonStyle = (active) => ({ pressed }) => [styles.action, active && styles.active, pressed && styles.pressed];

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityLabel="Home"
        accessibilityRole="button"
        accessibilityState={{ selected: ["Home", "SeeAll", "Item", "Buy Now"].includes(routeName) }}
        onPress={() => navigation.navigate("Main", { screen: "Home" })}
        style={buttonStyle(["Home", "SeeAll", "Item", "Buy Now"].includes(routeName))}
      >
        <Home width={30} height={30} />
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          accessibilityLabel="Search"
          accessibilityRole="button"
          accessibilityState={{ selected: routeName === "Search" }}
          onPress={() => navigation.navigate("Main", { screen: "Search" })}
          style={buttonStyle(routeName === "Search")}
        >
          <Search width={30} height={30} />
        </Pressable>
        <Pressable
          accessibilityLabel={bagCount ? `Bag, ${bagCount} items` : "Bag, empty"}
          accessibilityRole="button"
          accessibilityState={{ selected: ["Bag", "CheckOut"].includes(routeName) }}
          onPress={() => navigation.navigate("MyBag", { screen: "Bag" })}
          style={buttonStyle(["Bag", "CheckOut"].includes(routeName))}
        >
          <Bag width={30} height={30} />
          {bagCount > 0 ? <View style={styles.badge}>
            <Text style={styles.badgeText}>{bagCount > 99 ? "99+" : bagCount}</Text>
          </View> : null}
        </Pressable>
        <Pressable
          accessibilityLabel="Profile"
          accessibilityRole="button"
          accessibilityState={{ selected: ["Profile", "EditProfile"].includes(routeName) }}
          onPress={() => navigation.navigate("MyProfile", { screen: "Profile" })}
          style={buttonStyle(["Profile", "EditProfile"].includes(routeName))}
        >
          {AvatarImage ? <Avatar image={AvatarImage} size={30} /> : <User width={30} height={30} />}
        </Pressable>
        <Pressable
          accessibilityLabel="Open menu"
          accessibilityRole="button"
          onPress={() => navigation.dispatch(DrawerActions.toggleDrawer())}
          style={buttonStyle(false)}
        >
          <Menu width={30} height={30} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: "center", flex: 1, flexDirection: "row", justifyContent: "space-between" },
  actions: { alignItems: "center", flexDirection: "row" },
  action: { alignItems: "center", height: 48, justifyContent: "center", width: 48 },
  active: { borderBottomColor: "#9FF8EF", borderBottomWidth: 2 },
  pressed: { opacity: 0.65 },
  badge: {
    alignItems: "center", backgroundColor: "#9FF8EF", borderColor: "#232832", borderRadius: 11,
    borderWidth: 2, height: 22, justifyContent: "center", minWidth: 22, paddingHorizontal: 2,
    position: "absolute", right: 0, top: 0,
  },
  badgeText: { color: "#232832", fontFamily: fonts.bold, fontSize: 10, lineHeight: 14 },
});
