import React, { createContext, useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import Auth_Config from "../API/Auth_Config";

const MyContext = createContext();

function AuthProvider({ children }) {
  const [Auth, setAuth] = useState(false);
  const [Admin, setAdmin] = useState(null);
  const [Type, setType] = useState([]);
  const [HomeData, setHomeData] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [BagData, setBagData] = useState([]);
  const [FavoriteData, setFavoriteData] = useState([]);
  const [User, setUser] = useState({});
  const [AvatarImage, setAvatarImageState] = useState(null);
  const [SocialPhoto, setSocialPhoto] = useState(null);
  const avatarVersion = useRef(0);
  const setAvatarImage = useCallback((image) => {
    avatarVersion.current += 1;
    setAvatarImageState(image);
  }, []);
  const [totalPrice, setTotalPrice] = useState(0);
  const [Orders, setOrders]= useState([]);
  const Signin = (data) => {
    const socialPhoto = data.socialPhoto ?? null;
    setSocialPhoto(socialPhoto);
    setAvatarImage(socialPhoto);
    setBagData([]);
    setTotalPrice(0);
    const url = `${Localhost}get_favor.php?user_id=${data.user.id}`;
    axios
      .get(url, Auth_Config(data.token))
      .then((response) => {
        if(typeof(response.data)=="string")
          setFavoriteData([]);
        else 
          setFavoriteData(response.data)})
      .catch((error) => console.log(error));

    setUser(data.user);
    // console.log(user);
    setToken(data.token);
    
    setAuth(true);
  };  
  const configuredApiUrl =
    process.env.EXPO_PUBLIC_API_URL || "http://192.168.1.2:3000/";
  const Localhost = `${configuredApiUrl.replace(/\/+$/, "")}/`;
  const [Token, setToken] = useState("");

  useEffect(() => {
    if (!Token || !User.id) return;
    let active = true;
    axios.get(`${Localhost}get_cart.php`, {
      ...Auth_Config(Token), params: { user_id: User.id },
    }).then((response) => {
      if (!active) return;
      const cart = Array.isArray(response.data) ? response.data : [];
      setBagData(cart);
      setTotalPrice(cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0));
    }).catch(() => {});
    return () => { active = false; };
  }, [Localhost, Token, User.id]);

  useEffect(() => {
    if (!Token) return;
    let active = true;
    const requestedVersion = avatarVersion.current;
    axios.get(`${Localhost}avatar`, Auth_Config(Token))
      .then((response) => {
        if (active && avatarVersion.current === requestedVersion) {
          setAvatarImage(response.data.image || SocialPhoto);
        }
      })
      .catch((error) => console.log(error));
    return () => { active = false; };
  }, [Localhost, Token, SocialPhoto, setAvatarImage]);

  const Logout = () => {
    setAvatarImage(null);
    setSocialPhoto(null);
    setUser({});
    setToken("");
    setBagData([]);
    setFavoriteData([]);
    setOrders([]);
    setTotalPrice(0);
    setAuth(false);
  };
  const SigninAdmin = (data) => {
    Logout();
    setAdmin({ email: data.email, handoff: data.handoff });
  };
  const AdminHandoffComplete = () => {
    setAdmin((current) => current?.handoff ? { ...current, handoff: null } : current);
  };
  const LogoutAdmin = () => setAdmin(null);
  const value = {
    Auth,
    Signin,
    Admin,
    SigninAdmin,
    AdminHandoffComplete,
    LogoutAdmin,
    Type,
    setType,
    HomeData,
    setHomeData,
    catalogLoading, setCatalogLoading,
    catalogError, setCatalogError,
    Localhost,
    BagData,
    setBagData,
    User,
    setUser,
    AvatarImage,
    SocialPhoto,
    setAvatarImage,
    Logout,
    Token,
    FavoriteData, setFavoriteData,
    totalPrice, setTotalPrice,
    Orders, setOrders
  };

  return <MyContext.Provider value={value}>{children}</MyContext.Provider>;
}

export { MyContext, AuthProvider };
