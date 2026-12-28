import type { Handshake, IHandshakeReporterPort } from '../ports/handshake-reporter.port.js';


export class FakeHandshakeReporter implements IHandshakeReporterPort {
  readonly reported: Handshake[] = [];

  report(handshake: Handshake): void {
    this.reported.push(handshake);
  }
}
