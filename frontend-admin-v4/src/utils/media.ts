/** 媒体路径与文件名的公共小工具（设置页与轮播面板共用） */

/** 站内相对路径（/media/xx.jpg）要按站点根解析 */
export function assetUrl(raw: unknown): string {
  const path = String(raw || "").trim();
  if (!path) return "";
  if (/^(?:https?:)?\/\//.test(path)) return path;
  // 开发环境后端在另一个端口：/media 不在 /api 下，用 VITE_MEDIA_ORIGIN 指过去；
  // 生产同源部署时该变量为空，仍按当前 origin 解析。
  const mediaOrigin = String(import.meta.env.VITE_MEDIA_ORIGIN || "").replace(/\/+$/, "");
  const origin =
    mediaOrigin || (typeof window !== "undefined" ? window.location?.origin || "" : "");
  return origin ? `${origin}/${path.replace(/^\/+/, "")}` : path;
}

/** 只取路径最后一段，用于展示文件名 */
export function fileName(path: unknown): string {
  return (
    String(path || "")
      .split("/")
      .pop() || ""
  );
}
