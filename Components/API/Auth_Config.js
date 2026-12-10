export default function Auth_Config(token) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
}
