export const createApiCakes = async (body: unknown) => {
  const res = await fetch("/cakes", { method: "POST", body: JSON.stringify(body) });

  return res.json();
};
