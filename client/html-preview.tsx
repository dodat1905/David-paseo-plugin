import { Text, View } from "react-native";
import { useFileText, type PluginFilePanelProps } from "@getpaseo/plugin/client";
import { HtmlFrame, Loading } from "@getpaseo/plugin/client/ui";

const RESOURCE_DOMAINS = [
  "https://cdn.tailwindcss.com",
  "https://cdn.jsdelivr.net",
  "https://unpkg.com",
  "https://cdnjs.cloudflare.com",
  "https://esm.sh",
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
  "https://rsms.me",
];

export function HtmlPreviewPanel({ file, theme }: PluginFilePanelProps) {
  const state = useFileText(file);
  if (state.status === "loading") return <Loading />;
  if (state.status === "error") {
    return (
      <View style={{ flex: 1, padding: 16, backgroundColor: theme.colors.surface0 }}>
        <Text style={{ color: theme.colors.foreground }}>{state.error.message}</Text>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: "white" }}>
      <HtmlFrame html={state.text} csp={{ resourceDomains: RESOURCE_DOMAINS }} fill scrollEnabled />
    </View>
  );
}
