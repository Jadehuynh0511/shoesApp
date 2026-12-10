import axios from "axios";
import Auth_Config from "./Auth_Config";

export default async function Get_Cart({ User, Localhost, Token, setBagData, setTotalPrice }) {
  try {
    const response = await axios.get(`${Localhost}get_cart.php`, {
      ...Auth_Config(Token), params: { user_id: User.id },
    });
    const cart = Array.isArray(response.data) ? response.data : [];
    setBagData(cart);
    setTotalPrice(cart.reduce((sum, line) => sum + Number(line.price || 0) * Number(line.quantity || 0), 0));
    return cart;
  } catch {
    return null;
  }
}
