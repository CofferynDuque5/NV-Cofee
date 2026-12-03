export const money = (n: number) =>
  "S/ " +
  (Number.isFinite(n) ? n : 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const num = (n: number, d = 0) =>
  n.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d });

export const pct = (n: number, d = 1) => `${num(n * 100, d)}%`;

export const round2 = (n: number) => Math.round(n * 100) / 100;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

export const dayKey = (d: Date | string) => {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

export const unitLabel = (u: string, qty: number) => {
  if (u === "g") return qty >= 1000 ? `${num(qty / 1000, 2)} kg` : `${num(qty, 0)} g`;
  if (u === "ml") return qty >= 1000 ? `${num(qty / 1000, 2)} L` : `${num(qty, 0)} ml`;
  return `${num(qty, 0)} ud.`;
};

export const uid = (p = "id") => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
