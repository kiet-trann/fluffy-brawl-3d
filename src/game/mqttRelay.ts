/**
 * Lightweight zero-dependency MQTT v3.1.1 over WebSocket (WSS) relay client.
 * Works through 100% of NATs, 4G/5G CGNAT, AP-isolated Wi-Fi, and firewalls where UDP WebRTC fails.
 */

export const RELAY_BROKERS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
] as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeRemainingLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let b = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) b |= 128;
    out.push(b);
  } while (x > 0);
  return out;
}

function encodeUtf8(str: string): Uint8Array {
  const bytes = encoder.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function buildPacket(headerByte: number, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const rem = new Uint8Array(encodeRemainingLength(body.length));
  const out = new Uint8Array(new ArrayBuffer(1 + rem.length + body.length));
  out[0] = headerByte;
  out.set(rem, 1);
  out.set(body, 1 + rem.length);
  return out;
}

function buildConnectPacket(clientId: string, keepAliveSec = 25): Uint8Array<ArrayBuffer> {
  // MQTT 3.1.1 variable header: "MQTT", level=4, flags=0x02 (clean session), keepAlive
  const varHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54,
    0x04,
    0x02,
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const payload = encodeUtf8(clientId);
  return buildPacket(0x10, concatBytes([varHeader, payload]));
}

function buildSubscribePacket(packetId: number, topics: string[]): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff])];
  for (const topic of topics) {
    parts.push(encodeUtf8(topic));
    parts.push(new Uint8Array([0x00])); // QoS 0
  }
  return buildPacket(0x82, concatBytes(parts));
}

function buildPublishPacket(topic: string, payloadText: string, retain = false): Uint8Array<ArrayBuffer> {
  const headerByte = retain ? 0x31 : 0x30; // QoS 0, optional retain
  const topicBytes = encodeUtf8(topic);
  const payloadBytes = encoder.encode(payloadText);
  return buildPacket(headerByte, concatBytes([topicBytes, payloadBytes]));
}

const PINGREQ_PACKET = new Uint8Array([0xc0, 0x00]);
const DISCONNECT_PACKET = new Uint8Array([0xe0, 0x00]);

export interface MqttRelayOptions {
  brokerUrl: string;
  clientId: string;
  topics: string[];
  onReady: () => void;
  onMessage: (topic: string, payload: string) => void;
  onError: (reason: string) => void;
  onClose?: () => void;
}

export class MqttRelayClient {
  private ws: WebSocket | null = null;
  private opts: MqttRelayOptions;
  private rxBuf: Uint8Array = new Uint8Array(0);
  private pingTimer: number | null = null;
  private readyTimer: number | null = null;
  private packetId = 1;
  private closed = false;
  private errorNotified = false;
  public isReady = false;

  constructor(opts: MqttRelayOptions) {
    this.opts = opts;
    this.connect();
  }

  private emitError(reason: string) {
    if (this.errorNotified || this.closed) return;
    this.errorNotified = true;
    this.opts.onError(reason);
  }

  private connect() {
    if (this.closed) return;
    try {
      const ws = new WebSocket(this.opts.brokerUrl, ['mqtt']);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      this.readyTimer = window.setTimeout(() => {
        if (!this.isReady && !this.closed) {
          this.emitError('relay-timeout');
          this.close();
        }
      }, 8500);

      ws.onopen = () => {
        if (this.closed || this.ws !== ws) return;
        ws.send(buildConnectPacket(this.opts.clientId, 25));
      };

      ws.onmessage = (ev) => {
        if (this.closed || this.ws !== ws) return;
        if (!(ev.data instanceof ArrayBuffer)) return;
        const incoming = new Uint8Array(ev.data);
        if (this.rxBuf.length === 0) {
          this.rxBuf = incoming;
        } else {
          const merged = new Uint8Array(this.rxBuf.length + incoming.length);
          merged.set(this.rxBuf, 0);
          merged.set(incoming, this.rxBuf.length);
          this.rxBuf = merged;
        }
        this.processBuffer();
      };

      ws.onerror = () => {
        if (this.closed || this.ws !== ws) return;
        this.clearTimers();
        this.emitError('ws-error');
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.clearTimers();
        const wasReady = this.isReady;
        this.isReady = false;
        if (!this.closed) {
          if (!wasReady) {
            this.emitError('ws-closed-early');
          } else {
            this.opts.onClose?.();
          }
        }
      };
    } catch {
      this.emitError('ws-construct-failed');
    }
  }

  private processBuffer() {
    while (this.rxBuf.length >= 2) {
      // Decode MQTT variable-length remaining length (1–4 bytes)
      let multiplier = 1;
      let remLen = 0;
      let idx = 1;
      let completeHeader = false;
      while (idx < this.rxBuf.length && idx <= 4) {
        const encodedByte = this.rxBuf[idx];
        remLen += (encodedByte & 127) * multiplier;
        idx++;
        if ((encodedByte & 128) === 0) {
          completeHeader = true;
          break;
        }
        multiplier *= 128;
      }
      if (!completeHeader) return;
      const totalLen = idx + remLen;
      if (this.rxBuf.length < totalLen) return; // Wait for remaining bytes

      const headerByte = this.rxBuf[0];
      const body = this.rxBuf.subarray(idx, totalLen);
      this.rxBuf = totalLen === this.rxBuf.length ? new Uint8Array(0) : this.rxBuf.slice(totalLen);

      this.handlePacket(headerByte, body);
    }
  }

  private handlePacket(headerByte: number, body: Uint8Array) {
    const type = headerByte >> 4;
    if (type === 2) {
      // CONNACK
      if (body.length >= 2 && body[1] === 0) {
        // Subscribe to all room topics
        if (this.opts.topics.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(buildSubscribePacket(this.packetId++, this.opts.topics));
        } else {
          this.markReady();
        }
      } else {
        this.emitError('connack-refused');
        this.close();
      }
    } else if (type === 9) {
      // SUBACK
      if (!this.isReady) {
        this.markReady();
      }
    } else if (type === 3) {
      // PUBLISH
      if (body.length < 2) return;
      const topicLen = (body[0] << 8) | body[1];
      let offset = 2 + topicLen;
      if (offset > body.length) return;
      const topic = decoder.decode(body.subarray(2, offset));
      const qos = (headerByte >> 1) & 0x03;
      if (qos > 0) offset += 2; // skip packet id if broker sends QoS>0
      if (offset > body.length) return;
      const payload = decoder.decode(body.subarray(offset));
      this.opts.onMessage(topic, payload);
    }
  }

  private markReady() {
    if (this.readyTimer !== null) {
      window.clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }
    this.isReady = true;
    this.pingTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(PINGREQ_PACKET);
        } catch {
          // ignore
        }
      }
    }, 12000);
    this.opts.onReady();
  }

  public get bufferedAmount(): number {
    return this.ws?.bufferedAmount ?? 0;
  }

  public publish(topic: string, payload: string, retain = false): boolean {
    if (!this.isReady || this.ws?.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(buildPublishPacket(topic, payload, retain));
      return true;
    } catch {
      return false;
    }
  }

  /** Drops ephemeral frames when TCP/WS send buffer is congested to prevent latency snowballing */
  public publishIfClear(topic: string, payload: string, maxBufferedBytes = 10240): boolean {
    if (!this.isReady || this.ws?.readyState !== WebSocket.OPEN) return false;
    if (this.ws.bufferedAmount > maxBufferedBytes) return false;
    return this.publish(topic, payload, false);
  }

  private clearTimers() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.readyTimer !== null) {
      window.clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }
  }

  public close() {
    if (this.closed) return;
    this.closed = true;
    this.isReady = false;
    this.clearTimers();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(DISCONNECT_PACKET);
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
