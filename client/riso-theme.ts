import type { PluginClientContext } from "@getpaseo/plugin/client";
import { bbStyle } from "./riso-style";

export function contributeRisoThemes(client: PluginClientContext) {
  const removeRiso = client.addTheme({
    id: "riso",
    name: "Riso",
    appearance: "light",
    colors: {
      background: "#f6f0e3",
      foreground: "#1d2752",
      raised: "#f1e9d8",
      control: "#efe6d3",
      border: "#c1c0c2",
      accent: "#0068a8",
      mutedForeground: "#46507a",
      ring: "#23305e",
      sidebar: "#efe6d3",
      sidebarHover: "#e8dcc2",
      sidebarSelected: "#f6f0e3",
      surface3: "#efe6d3",
      surface4: "#e2d4b5",
      foregroundExtraMuted: "#5d6587",
    },
  });
  const removeRisoNight = client.addTheme({
    id: "riso-night",
    name: "Riso Night",
    appearance: "dark",
    colors: {
      background: "#1b2145",
      foreground: "#f4ebd7",
      raised: "#212852",
      control: "#141936",
      border: "#51546a",
      accent: "#4cb2ff",
      mutedForeground: "#cbc2b1",
      ring: "#f4ebd7",
      sidebar: "#141936",
      sidebarHover: "#1f2549",
      sidebarSelected: "#1b2145",
      surface3: "#141936",
      surface4: "#29315f",
      foregroundExtraMuted: "#a39d98",
    },
  });
  const removeStyle = bbStyle();
  return () => {
    removeStyle();
    removeRiso();
    removeRisoNight();
  };
}
