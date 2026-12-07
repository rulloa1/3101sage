export declare const STREAM_TOKEN_TTL_MS: number;
export declare function timingSafeEqual(a: string, b: string): boolean;
export declare function verifyTwilioSignature(request: Request, authToken: string | undefined, fullUrl: string): Promise<boolean>;
export declare function issueStreamToken(secret: string, now?: number): Promise<string>;
export declare function verifyStreamToken(secret: string | undefined, token: string | undefined, now?: number): Promise<boolean>;
