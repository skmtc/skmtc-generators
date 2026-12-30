export const createApiOrders = async (body: unknown) => {
  const res = await fetch("/orders", { method: "POST", body: JSON.stringify(body) });

  return res.json();
};
