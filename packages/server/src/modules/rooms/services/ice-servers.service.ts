import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { createHmac } from 'node:crypto';

import type { IceServer } from '../models/room-message.model.js';


const DEFAULT_STUN_URLS = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
const DEFAULT_TURN_TTL_SECONDS = 2 * 60 * 60;

@Injectable()
export class IceServersService implements OnModuleInit {
  private readonly logger = new Logger(IceServersService.name);
  private readonly stunUrls = this.parseUrls(process.env.STUN_URLS) ?? DEFAULT_STUN_URLS;
  private readonly turnUrls = this.parseUrls(process.env.TURN_URLS) ?? [];
  private readonly turnSecret = process.env.TURN_SECRET?.trim() ?? '';
  private readonly turnTtlSeconds = this.parseTtl(process.env.TURN_TTL_SECONDS);

  onModuleInit(): void {
    this.logger.log(this.turnEnabled() ? `TURN relay: ${this.turnUrls.join(', ')}` : 'TURN relay: off');
  }

  stunOnly(): IceServer[] {
    return [{ urls: this.stunUrls }];
  }

  /**
   * STUN plus a coturn REST credential (`use-auth-secret`): username `<expiry>:<deviceId>` and HMAC-SHA1 password
   * under `TURN_SECRET`, valid for `TURN_TTL_SECONDS`.
   */
  forTurn(deviceId: string): IceServer[] | undefined {
    if (!this.turnEnabled()) {
      return undefined;
    }
    const expiry = Math.floor(Date.now() / 1000) + this.turnTtlSeconds;
    const username = `${expiry}:${deviceId}`;
    const credential = createHmac('sha1', this.turnSecret).update(username).digest('base64');
    return [...this.stunOnly(), { urls: this.turnUrls, username, credential }];
  }

  private turnEnabled(): boolean {
    return this.turnUrls.length > 0 && this.turnSecret.length > 0;
  }

  private parseUrls(raw: string | undefined): string[] | undefined {
    const urls = (raw ?? '').split(',').map(url => url.trim()).filter(url => url.length > 0);
    return urls.length > 0 ? urls : undefined;
  }

  private parseTtl(raw: string | undefined): number {
    const seconds = Number(raw);
    return Number.isInteger(seconds) && seconds > 0 ? seconds : DEFAULT_TURN_TTL_SECONDS;
  }
}
