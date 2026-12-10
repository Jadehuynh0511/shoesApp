import React, { useContext } from "react";
import { MyContext } from "../src/MyContext";
import CheckoutFlow from "../src/CheckoutFlow";

export default function CheckOut() {
  const { BagData } = useContext(MyContext);
  const items = BagData.map(({ product_id, size, quantity, ...product }) => ({
    id: product_id, size, quantity, product: { ...product, id: product_id },
  }));
  return <CheckoutFlow items={items} fromBag />;
}
