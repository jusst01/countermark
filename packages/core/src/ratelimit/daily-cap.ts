import { createHmac } from 'node:crypto';

export interface RateLimitDecision {
  allowed: boolean;
  reason?: 'IP_DAILY_CAP_EXCEEDED' | 'GLOBAL_DAILY_CAP_EXCEEDED';
  bypassed_via_byok: boolean;
  utc_day: string;
  ip_used: number;
  ip_limit: number;
  global_used: number;
  global_limit: number;
}

export interface DailyCapConfig {
  maxPerIpDay?: number;
  maxGlobalDay?: number;
  hmacSecret?: string;
}

/**
 * Privacy-preserving HMAC-IP daily rate limiter protecting starter API credits.
 * Raw IP addresses are never stored in memory — only salted HMAC-SHA256 digests.
 */
export class DailyRateLimiter {
  private readonly maxPerIpDay: number;
  private readonly maxGlobalDay: number;
  private readonly hmacSecret: string;
  private currentDay = '';
  private globalUsed = 0;
  private ipCounts = new Map<string, number>();

  constructor(config: DailyCapConfig = {}) {
    this.maxPerIpDay = config.maxPerIpDay ?? Number(process.env.MAX_LIVE_PER_IP_DAY || 5);
    this.maxGlobalDay = config.maxGlobalDay ?? Number(process.env.MAX_LIVE_GLOBAL_DAY || 30);
    this.hmacSecret = config.hmacSecret || process.env.IP_HMAC_SECRET || 'countermark-default-ephemeral-secret';
  }

  private getUtcDay(now: Date): string {
    return now.toISOString().slice(0, 10);
  }

  private rollDay(day: string): void {
    if (this.currentDay !== day) {
      this.currentDay = day;
      this.globalUsed = 0;
      this.ipCounts.clear();
    }
  }

  public hashIp(ip: string): string {
    return createHmac('sha256', this.hmacSecret).update(ip.trim() || 'unknown', 'utf8').digest('hex').slice(0, 24);
  }

  public checkAndConsume(params: {
    ip: string;
    hasByokKeys?: boolean;
    now?: Date;
  }): RateLimitDecision {
    const day = this.getUtcDay(params.now ?? new Date());
    this.rollDay(day);
    const key = this.hashIp(params.ip);
    const ipUsed = this.ipCounts.get(key) ?? 0;

    if (params.hasByokKeys) {
      return {
        allowed: true,
        bypassed_via_byok: true,
        utc_day: day,
        ip_used: ipUsed,
        ip_limit: this.maxPerIpDay,
        global_used: this.globalUsed,
        global_limit: this.maxGlobalDay,
      };
    }

    if (this.globalUsed >= this.maxGlobalDay) {
      return {
        allowed: false,
        reason: 'GLOBAL_DAILY_CAP_EXCEEDED',
        bypassed_via_byok: false,
        utc_day: day,
        ip_used: ipUsed,
        ip_limit: this.maxPerIpDay,
        global_used: this.globalUsed,
        global_limit: this.maxGlobalDay,
      };
    }

    if (ipUsed >= this.maxPerIpDay) {
      return {
        allowed: false,
        reason: 'IP_DAILY_CAP_EXCEEDED',
        bypassed_via_byok: false,
        utc_day: day,
        ip_used: ipUsed,
        ip_limit: this.maxPerIpDay,
        global_used: this.globalUsed,
        global_limit: this.maxGlobalDay,
      };
    }

    this.globalUsed += 1;
    this.ipCounts.set(key, ipUsed + 1);

    return {
      allowed: true,
      bypassed_via_byok: false,
      utc_day: day,
      ip_used: ipUsed + 1,
      ip_limit: this.maxPerIpDay,
      global_used: this.globalUsed,
      global_limit: this.maxGlobalDay,
    };
  }
}

export const sharedDailyRateLimiter = new DailyRateLimiter();
