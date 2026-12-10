export interface PwaPlatform {
  isIOS: boolean;
  isAndroid: boolean;
}

export function detectPwaPlatform(userAgent: string, platform: string, maxTouchPoints: number): PwaPlatform {
  const normalizedAgent = userAgent.toLowerCase();
  const isIPadOS = platform === 'MacIntel' && maxTouchPoints > 1;
  return {
    isIOS: /iphone|ipad|ipod/.test(normalizedAgent) || isIPadOS,
    isAndroid: /android/.test(normalizedAgent),
  };
}
