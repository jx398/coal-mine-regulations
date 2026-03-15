/**
 * 设备检测工具
 */

/**
 * 检测是否为移动设备
 */
export function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);
}

/**
 * 检测是否为平板设备
 */
export function isTabletDevice(): boolean {
  return /iPad|Tablet/i.test(navigator.userAgent);
}

/**
 * 检测是否为手机设备（排除平板）
 */
export function isPhoneDevice(): boolean {
  return isMobileDevice() && !isTabletDevice();
}

/**
 * 获取设备类型
 */
export function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (isPhoneDevice()) return "mobile";
  if (isTabletDevice()) return "tablet";
  return "desktop";
}
