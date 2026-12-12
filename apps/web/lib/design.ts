export const themes = {
  workshop: {
    name: "Workshop",
    background: "#111317",
    ink: "#f5f7fa",
    accent: "#d7ff3e",
    font: "Arial",
  },
  atelier: {
    name: "Atelier",
    background: "#faf5eb",
    ink: "#30251f",
    accent: "#79391e",
    font: "Georgia",
  },
  coast: {
    name: "Coast",
    background: "#ebf6f7",
    ink: "#113142",
    accent: "#00656c",
    font: "Verdana",
  },
};
export type Section = {
  kind: "hero" | "text" | "products" | "categories" | "faq" | "bundle";
  productIds?: string[];
  title: string;
  body: string;
  image?: string;
};
export type Design = {
  theme: keyof typeof themes;
  font: string;
  accent: string;
  links: string[];
  sections: Section[];
};
export const industries = {
  general: ["Find your next rental", "Rentals"],
  events: ["Make the occasion yours", "Marquees", "Tables & seating", "Lighting"],
  tools: ["Get the job done", "Power tools", "Access", "Garden"],
  equipment: ["Gear for your next production", "Cameras", "Sound", "Lighting"],
  bikes: ["Explore on two wheels", "City bikes", "E-bikes", "Accessories"],
  furniture: ["Furnish your space", "Seating", "Tables", "Storage"],
};
export function template(key: keyof typeof industries): Design {
  const theme =
    key === "bikes" ? "coast" : ["furniture", "events"].includes(key) ? "atelier" : "workshop";
  return {
    theme,
    font: themes[theme].font,
    accent: themes[theme].accent,
    links: [],
    sections: [
      {
        kind: "hero",
        title: industries[key][0]!,
        body: "Choose your dates to check availability and see the full rental price.",
      },
      { kind: "categories", title: "Browse by category", body: "" },
      { kind: "products", title: "Featured rentals", body: "" },
      {
        kind: "faq",
        title: "How does pickup work?",
        body: "Choose your rental dates and request a booking. We’ll confirm your collection details.",
      },
    ],
  };
}
