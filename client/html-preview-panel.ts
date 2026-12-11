import type { PluginClientContext } from "@getpaseo/plugin/client";
import { HtmlPreviewPanel } from "./html-preview";

export function contributeHtmlPreview(client: PluginClientContext) {
  return client.addFilePanel({
    id: "html-preview",
    title: "HTML (CDN allowed)",
    icon: "Globe",
    files: { extensions: ["html", "htm"] },
    Component: HtmlPreviewPanel,
  });
}
