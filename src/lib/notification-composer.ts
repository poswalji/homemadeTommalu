export const destinations = [
  ["/homemade", "Today’s menu"],
  ["/#subscription-plans", "Tiffin plans"],
  ["/customer/orders", "My orders"],
  ["/customer/subscriptions", "My subscriptions"],
  ["/customer/reviews", "My reviews"],
  ["/customer/refer-and-earn", "Refer & earn"],
  ["/", "Home"],
] as const;

export type Draft = { title: string; message: string; destination: string; link: string };

export const templates = {
  Custom: { title: "", message: "", destination: "/homemade" },
  Menu: {
    title: "Aaj ka menu 🍲",
    message: "Aaj ki thali mein kya hai? Menu dekhein aur apni pasand ki thali order karein.",
    destination: "/homemade",
  },
  Lunch: {
    title: "Lunch mein ghar jaisa khana ☀️",
    message: "Aaj ka lunch menu dekhein aur apni thali order karein. Lunch delivery 11:30 AM se 2 PM tak.",
    destination: "/homemade",
  },
  Dinner: {
    title: "Dinner ka kya plan hai? 🌙",
    message: "Tommalu ka dinner menu dekhein aur thali order karein. Dinner delivery 7:30 PM se 10 PM tak.",
    destination: "/homemade",
  },
  Offer: {
    title: "Aaj ka special offer 🎁",
    message: "",
    destination: "/homemade",
  },
  Tiffin: {
    title: "Roz ka khana, ghar jaisa",
    message: "Lunch, dinner ya dono ke liye apne routine ke hisaab se Tommalu tiffin plan chunein.",
    destination: "/#subscription-plans",
  },
  Delivery: {
    title: "Delivery update 🛵",
    message: "Apne order ka latest delivery status dekhne ke liye My Orders kholein.",
    destination: "/customer/orders",
  },
  Update: { title: "Tommalu update", message: "", destination: "/" },
} satisfies Record<string, Omit<Draft, "link">>;

export type Template = keyof typeof templates;

// Both the bell and the service worker need a path on this site.
export function notificationPath(input: string, origin: string) {
  const raw = input.trim();
  if (!/^(?:\/(?!\/)|https?:\/\/)/i.test(raw) || /[\\\r\n\t]/.test(raw)) return null;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin || url.username || url.password || url.pathname.startsWith("//")) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
