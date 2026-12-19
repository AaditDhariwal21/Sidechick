// Test helpers only. Excluded from the build.

import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { ROOM_TIMINGS, type ClientToServerEvents, type Reply, type RequestName, type Requests, type RoomTimings, type RoomView, type Seat, type SeatClosedReason, type ServerToClientEvents } from "@sidechick/shared";
import { io, type Socket } from "socket.io-client";
import { createApp } from "../app.js";
import { auditView } from "../rooms/audit.testing.js";
import { attachSockets, type SocketOptions, type SocketServer } from "./sockets.js";

/** Short enough to play a whole game in a few seconds over a real socket. */
export const QUICK: RoomTimings = {
  ...ROOM_TIMINGS,
  countdown: 100,
  roleReveal: 100,
  intro: 50,
  send: 150,
  accept: 150,
  discussion: 2000,
  flip: 50,
  finale: 100,
  grace: 50,
};

/** No limit a scripted game reaches. */
const TEST_SPEED = { burst: 10_000, perSecond: 10_000 };

export class TestServer {
  #phones: Phone[] = [];
  private constructor(
    readonly url: string,
    readonly sockets: SocketServer,
  ) {}

  static async open(options: SocketOptions = {}): Promise<TestServer> {
    const http = createServer(createApp());
    // Scripted phones play a whole game in seconds, far faster than thumbs, so
    // they get a limit to match unless a test asks for the real one.
    const sockets = attachSockets(http, { rateLimit: TEST_SPEED, log: () => {}, ...options });
    http.listen(0, "127.0.0.1");
    await once(http, "listening");
    return new TestServer(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, sockets);
  }

  async phone(): Promise<Phone> {
    const phone = new Phone(this.url);
    this.#phones.push(phone);
    await once(phone.socket as never, "connect");
    return phone;
  }

  async close(): Promise<void> {
    for (const phone of this.#phones) phone.socket.disconnect();
    await this.sockets.close();
  }
}

/** One scripted phone. Keeps, and audits, everything the server sends it. */
export class Phone {
  readonly socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  seat: Seat | null = null;
  views: RoomView[] = [];
  closed: SeatClosedReason[] = [];
  /** Everything received, as text, to search for secrets. */
  raw: string[] = [];
  problems: string[] = [];
  onView: ((view: RoomView) => void) | null = null;

  constructor(url: string) {
    this.socket = io(url, { transports: ["websocket"], reconnection: false, forceNew: true });
    this.socket.onAny((...message: unknown[]) => void this.raw.push(JSON.stringify(message)));
    this.socket.on("seat:closed", ({ reason }) => void this.closed.push(reason));
    this.socket.on("room:state", (view) => {
      this.views.push(view);
      this.problems.push(...auditView(view));
      this.onView?.(view);
    });
  }

  get view(): RoomView {
    const view = this.views.at(-1);
    if (!view) throw new Error("Nothing received yet");
    return view;
  }

  ask<K extends RequestName>(name: K, payload: Requests[K]["payload"]): Promise<Reply<Requests[K]["reply"]>> {
    return this.askRaw(name, payload) as Promise<Reply<Requests[K]["reply"]>>;
  }

  /** Like `ask`, for actions expected to work. Refusals are kept as problems. */
  async act<K extends RequestName>(name: K, payload: Requests[K]["payload"]): Promise<void> {
    const reply = await this.ask(name, payload);
    if (!reply.ok) this.problems.push(`${name} was refused: ${reply.error}`);
  }

  /** Sends anything at all, for testing bad messages. */
  askRaw(name: string, ...args: unknown[]): Promise<Reply<unknown>> {
    return (this.socket as Socket).timeout(5000).emitWithAck(name, ...args) as Promise<Reply<unknown>>;
  }

  rejoin({ code, token }: Seat): Promise<Seat> {
    return this.sit("room:rejoin", { code, token });
  }

  async sit(name: "room:create" | "room:join" | "room:rejoin", payload: object): Promise<Seat> {
    const reply = (await this.askRaw(name, payload)) as Reply<Seat>;
    if (!reply.ok) throw new Error(`${name} was refused: ${reply.error}`);
    this.seat = reply.data;
    await this.until(() => this.views.length > 0);
    return reply.data;
  }

  /** Waits until the newest view passes, or fails after a few seconds. */
  async until(test: (view: RoomView) => boolean, ms = 10_000): Promise<RoomView> {
    const deadline = Date.now() + ms;
    for (;;) {
      const view = this.views.at(-1);
      if (view && test(view)) return view;
      if (Date.now() > deadline) throw new Error(`Timed out in stage ${view?.stage ?? "none"}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}
