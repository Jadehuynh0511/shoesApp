import React from "react";
import { useRoute } from "@react-navigation/native";
import List from "./List";
import { AppScreen, StateMessage } from "../src/CommerceUI";

export default function SeeAll() {
  const type = useRoute().params?.Type;
  return type?.id ? <List Type={type} /> :
    <AppScreen><StateMessage title="Collection unavailable" description="Choose another collection from the home page." /></AppScreen>;
}
