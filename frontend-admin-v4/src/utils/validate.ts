/**
 * 按协议前缀识别外部链接
 */
export function isExternal(path: string): boolean {
  return /^(https?:|http?:|mailto:|tel:)/.test(path);
}

/**
 * 判断是否能解析为绝对 URL
 */
