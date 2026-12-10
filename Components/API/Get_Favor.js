import axios from "axios";
import Auth_Config from "./Auth_Config";

export default async function Get_Favor({ setFavoriteData, Localhost, User, Token }) {
  try {
    const response = await axios.get(`${Localhost}get_favor.php`, {
      ...Auth_Config(Token), params: { user_id: User.id },
    });
    const favorites = Array.isArray(response.data) ? response.data : [];
    setFavoriteData(favorites);
    return favorites;
  } catch {
    return null;
  }
}
