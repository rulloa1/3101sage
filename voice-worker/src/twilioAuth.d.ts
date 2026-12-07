export declare const CALL_TOKEN_TTL_MS: number;
export declare function timingSafeEqual(a: string, b: string): boolean;
export declare function verifyTwilioSignature(request: Request, authToken: string | undefined, fullUrl: string): Promise<boolean>;
export declare function signCallToken(secret: string, expMs: number): Promise<string>;
export declare function verifyCallToken(token: string | null | undefined, secret: string | undefined, now?: number): Promise<boolean>;
