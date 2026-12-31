import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import { IRoomsReporterPort } from '../ports/rooms-reporter.port.js';

import { RoomRegistryService } from './room-registry.service.js';


const HEARTBEAT_MS = 60_000;
const MIN_SEND_SPACING_MS = 5_000;

@Injectable()
export class RoomsReportingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RoomsReportingService.name);
  private unsubscribe?: () => void;
  private heartbeat?: ReturnType<typeof setInterval>;
  private sendTimer?: ReturnType<typeof setTimeout>;
  private heartbeatDue = false;
  private sending = false;
  private failing = false;
  private lastAttempt?: { active: number; time: number };

  constructor(
    private readonly registry: RoomRegistryService,
    @Inject(IRoomsReporterPort) private readonly reporter: IRoomsReporterPort,
  ) {}

  onModuleInit(): void {
    if (!this.reporter.enabled) {
      return;
    }
    this.unsubscribe = this.registry.onRoomsChange(() => this.sendIfDue());
    this.heartbeat = setInterval(() => this.sendIfDue(true), HEARTBEAT_MS);
    this.sendIfDue();
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    clearInterval(this.heartbeat);
    clearTimeout(this.sendTimer);
  }

  private sendIfDue(heartbeat = false): void {
    if (!this.unsubscribe || this.sending) {
      return;
    }
    this.heartbeatDue ||= heartbeat;
    const active = this.registry.activeRoomCount();
    if (active === this.lastAttempt?.active && !this.heartbeatDue) {
      return;
    }
    const now = performance.now();
    const remaining = this.lastAttempt ? MIN_SEND_SPACING_MS - (now - this.lastAttempt.time) : 0;
    if (remaining > 0) {
      this.sendTimer ??= setTimeout(() => {
        this.sendTimer = undefined;
        this.sendIfDue();
      }, Math.ceil(remaining));
      return;
    }
    this.heartbeatDue = false;
    this.lastAttempt = { active, time: now };
    void this.send(active);
  }

  private async send(active: number): Promise<void> {
    this.sending = true;
    try {
      await this.reporter.report(active);
      this.failing = false;
    } catch (error) {
      if (!this.failing) {
        this.logger.warn(error instanceof Error ? error.message : 'Could not report the active room count');
      }
      this.failing = true;
    } finally {
      this.sending = false;
      this.sendIfDue();
    }
  }
}
