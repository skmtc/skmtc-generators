export const getApiCakes = async () => {
  const res = await fetch("/cakes", { method: "GET" });

  return res.json();
};
