export const getApiCategories = async () => {
  const res = await fetch("/categories", { method: "GET" });

  return res.json();
};
