import axios from "axios";
import Auth_Config from "./Auth_Config";

export default async function Get_Orders({ Localhost, setOrders, Token }) {
  const response = await axios.post(`${Localhost}order_history.php`, {}, Auth_Config(Token));
  const orders = Array.isArray(response.data) ? response.data : [];
  setOrders(orders);
  return orders;
}
