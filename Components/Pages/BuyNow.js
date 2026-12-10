import React from "react";
import { useRoute } from "@react-navigation/native";
import CheckoutFlow from "../src/CheckoutFlow";

export default function BuyNow() {
  const { product_id, size, quantity, product } = useRoute().params || {};
  const items = product_id ? [{ id: product_id, size, quantity, product }] : [];
  return <CheckoutFlow items={items} />;
}
