/**
 * 图拉接口响应码
 *
 * 与 `backend/app/Support/ApiResponseBuilder.php` 保持一致：成功为 0，未认证为 40100。
 */
export const enum ApiCodeEnum {
  /** 成功 */
  SUCCESS = 0,

  /** 未认证 / 令牌失效 */
  UNAUTHENTICATED = 40100,

  /** 无权限 */
  FORBIDDEN = 40300,

  /** 参数校验失败 */
  VALIDATION_FAILED = 42200,
}