// One room: who is in it, who is host, the lobby with its countdown, and the
// game being played.
// Knows nothing about sockets. It reports through `deps.emit`.

import { AVATAR_OPTIONS, GAME_CONFIG, ROOM_CONFIG, type AnyErrorCode, type Avatar, type Card, type CountdownStopped, type PlayerId, type Profile, type RoomTimings, type RoomView, type Seat, type SeatClosedReason, type Timing } from "@sidechick/shared";
import { createGame, nameKey } from "../engine/index.js";
import type { Clock } from "./clock.js";
import { Match } from "./match.js";

export interface RoomDeps {
  clock: Clock;
  timings: RoomTimings;
  /** A number in [0, 1). */
  random: () => number;
  newId: () => string;
  /** Must be impossible to guess. */
  newToken: () => string;
  /** Development only: lets the host add bots. */
  botsEnabled: boolean;
  emit: {
    state(playerId: PlayerId, view: RoomView): void;
    seatClosed(playerId: PlayerId, reason: SeatClosedReason): void;
  };
  /** The room has been empty for too long and is closed. */
  onClosed: () => void;
  /** Where each finished game's one-line summary goes: the server log. */
  log(line: string): void;
}

interface Member {
  id: PlayerId;
  token: string;
  name: string;
  avatar: Avatar;
  isBot: boolean;
  connected: boolean;
  /** After a game, people move to the new lobby one by one. */
  place: "lobby" | "match";
  /** Tapped Play again before the host did. */
  wantsAgain: boolean;
}

/** An action's error code, or null if it worked. */
export type Outcome = AnyErrorCode | null;

export class Room {
  #members = new Map<PlayerId, Member>();
  /** Tokens of people who lost or gave up their seat, so they are recognised. */
  #former = new Map<string, PlayerId>();
  #hostId: PlayerId | null = null;
  #originalHostId: PlayerId | null = null;
  #lobbyOpen = true;
  /** Kept after the lobby reopens, for people still looking at the results. */
  #match: Match | null = null;
  /** Running while the lobby is about to become a game. */
  #countdown: { timing: Timing; cancel: () => void } | null = null;
  #countdownStopped: CountdownStopped | null = null;
  #cancelClosing: (() => void) | null = null;
  #cancelHostAway: (() => void) | null = null;

  constructor(
    readonly code: string,
    private readonly deps: RoomDeps,
  ) {
    this.#closeWhenEmpty();
  }

  // --- Getting in and out ---------------------------------------------------

  /** Why nobody can join right now, or null if they can. */
  joinError(): Outcome {
    if (!this.#lobbyOpen) {
      return this.#match?.isShowingResults ? "waiting_for_host" : "game_in_progress";
    }
    return this.#members.size >= GAME_CONFIG.maxPlayers ? "room_full" : null;
  }

  /**
   * Takes a seat. The phone counts as connected only after `connect`. A token
   * from an earlier seat in this room brings back the same identity.
   */
  join(profile: Profile, oldToken?: string): { seat: Seat } | { error: AnyErrorCode } {
    const error = this.joinError();
    if (error) return { error };
    if (oldToken !== undefined && this.#memberWithToken(oldToken)) return { error: "already_in_room" };

    const name = cleanName(profile.name);
    if (name === null) return { error: "invalid_name" };
    if (this.#isNameTaken(name)) return { error: "duplicate_name" };

    const oldId = oldToken === undefined ? undefined : this.#former.get(oldToken);
    const token = oldToken !== undefined && oldId !== undefined ? oldToken : this.deps.newToken();
    const member: Member = {
      id: oldId ?? this.deps.newId(),
      token,
      name,
      avatar: { ...profile.avatar },
      isBot: false,
      connected: false,
      place: "lobby",
      wantsAgain: false,
    };
    this.#former.delete(token);
    this.#members.set(member.id, member);
    this.#originalHostId ??= member.id;
    this.#enterLobby(member);
    return { seat: { code: this.code, playerId: member.id, token } };
  }

  /** Finds the seat a private token belongs to. */
  rejoin(token: string): { seat: Seat } | { error: AnyErrorCode } {
    const member = this.#memberWithToken(token);
    if (member) return { seat: { code: this.code, playerId: member.id, token } };
    if (!this.#former.has(token)) return { error: "invalid_token" };
    return { error: this.#lobbyOpen ? "seat_expired" : "out_of_game" };
  }

  connect(id: PlayerId): void {
    const member = this.#members.get(id);
    if (!member) return;
    member.connected = true;
    // Tapped Play again, then missed the lobby opening.
    if (member.wantsAgain && this.#lobbyOpen) this.#enterLobby(member);
    this.#restoreOriginalHost(member);
    this.#chooseHost();
    this.#afterPeopleChanged();
  }

  /** In the lobby this is the same as leaving. In a game the seat is kept. */
  disconnect(id: PlayerId): void {
    const member = this.#members.get(id);
    if (!member) return;
    member.connected = false;
    if (member.place === "lobby") this.#leaveLobby(member);
    this.#afterPeopleChanged();
  }

  leave(id: PlayerId): Outcome {
    const member = this.#members.get(id);
    if (!member) return "not_in_room";
    if (member.place === "lobby") this.#leaveLobby(member);
    else this.#remove(member);
    if (this.#people().length === 0) {
      this.#closeForGood();
      return null;
    }
    if (!this.#lobbyOpen) this.#match?.leave(id);
    this.#afterPeopleChanged();
    return null;
  }

  /** Stops every timer and tells whoever is still here. */
  close(): void {
    this.#cancelClosing?.();
    this.#cancelHostAway?.();
    this.#countdown?.cancel();
    this.#match?.stop();
    for (const member of this.#people()) {
      if (member.connected) this.deps.emit.seatClosed(member.id, "room_closed");
    }
    this.#members.clear();
  }

  #closeForGood(): void {
    this.close();
    this.deps.onClosed();
  }

  // --- Lobby ----------------------------------------------------------------

  /** Starts the countdown. There is no game, and the room stays open, until it ends. */
  start(id: PlayerId): Outcome {
    const refusal = this.#hostOnly(id);
    if (refusal) return refusal;
    if (!this.#lobbyOpen || this.#countdown) return "wrong_phase";
    if (this.#inLobby().length < GAME_CONFIG.minPlayers) return "not_enough_players";

    const { clock, timings } = this.deps;
    const startedAt = clock.now();
    this.#countdownStopped = null;
    this.#countdown = {
      timing: { startedAt, endsAt: startedAt + timings.countdown, flipEndsAt: null },
      cancel: clock.after(timings.countdown, () => this.#beginGame()),
    };
    this.#tellEveryone();
    return null;
  }

  /** Any change to who is in the lobby means the host has to press Start again. */
  #stopCountdown(reason: CountdownStopped): void {
    if (!this.#countdown) return;
    this.#countdown.cancel();
    this.#countdown = null;
    this.#countdownStopped = reason;
  }

  #beginGame(): void {
    this.#countdown = null;
    const here = this.#inLobby();
    const game = createGame(
      here.map(({ id, name }) => ({ id, name })),
      Math.floor(this.deps.random() * 2 ** 32),
    );
    // Nobody has come or gone since `start` checked, so this cannot happen.
    if (!game.ok) throw new Error(`The engine refused to create a game: ${game.error}`);

    // Anyone still looking at the last game's results sits this one out.
    for (const member of [...this.#members.values()].filter((m) => m.place === "match")) {
      this.#remove(member);
      if (member.connected) this.deps.emit.seatClosed(member.id, "out_of_game");
    }
    for (const member of here) member.place = "match";
    this.#lobbyOpen = false;
    this.#match = new Match(
      here.map(({ id, name, avatar, isBot }) => ({ id, name, avatar, isBot })),
      game.state,
      {
        clock: this.deps.clock,
        timings: this.deps.timings,
        random: this.deps.random,
        isConnected: (playerId) => this.#members.get(playerId)?.connected === true,
        changed: (who) => (who === "everyone" ? this.#tellEveryone() : this.#tell(who)),
        dropped: (ids) => {
          for (const playerId of ids) this.#removeById(playerId);
        },
        abandoned: () => this.#reset(),
        resultsStarted: () => this.#watchForAbsentHost(),
        log: (line) => this.deps.log(line),
      },
    );
    this.#match.begin();
  }

  /** Bots take seats like anyone else, but have no phone and are never host. */
  addBots(id: PlayerId, count: number): Outcome {
    if (!this.deps.botsEnabled) return "bots_disabled";
    const refusal = this.#hostOnly(id);
    if (refusal) return refusal;
    if (!this.#lobbyOpen) return "wrong_phase";
    if (this.#members.size + count > GAME_CONFIG.maxPlayers) return "room_full";

    for (let added = 0, n = 1; added < count; n++) {
      const name = `Bot ${n}`;
      if (this.#isNameTaken(name)) continue;
      const botId = this.deps.newId();
      const bot: Member = {
        id: botId,
        token: this.deps.newToken(),
        name,
        avatar: this.#randomAvatar(),
        isBot: true,
        connected: true,
        place: "lobby",
        wantsAgain: false,
      };
      this.#members.set(botId, bot);
      this.#enterLobby(bot);
      added += 1;
    }
    this.#tellEveryone();
    return null;
  }

  #randomAvatar(): Avatar {
    const pick = (options: number) => Math.floor(this.deps.random() * options);
    return {
      color: pick(AVATAR_OPTIONS.color),
      backdrop: pick(AVATAR_OPTIONS.backdrop),
      hair: pick(AVATAR_OPTIONS.hair),
      eyes: pick(AVATAR_OPTIONS.eyes),
      mouth: pick(AVATAR_OPTIONS.mouth),
      details: pick(AVATAR_OPTIONS.details),
    };
  }

  #inLobby(): Member[] {
    return [...this.#members.values()].filter((m) => m.place === "lobby");
  }

  #enterLobby(member: Member): void {
    this.#stopCountdown("joined");
    member.place = "lobby";
    member.wantsAgain = false;
    this.#restoreOriginalHost(member);
    this.#chooseHost();
  }

  #leaveLobby(member: Member): void {
    this.#stopCountdown("left");
    this.#remove(member);
  }

  // --- Playing ----------------------------------------------------------------

  send(id: PlayerId, to: PlayerId, card: Card): Outcome {
    return this.#inMatch(id, (match) => match.send(id, to, card));
  }

  answer(id: PlayerId, from: PlayerId, accept: boolean): Outcome {
    return this.#inMatch(id, (match) => match.answer(id, from, accept));
  }

  setReady(id: PlayerId, ready: boolean): Outcome {
    return this.#inMatch(id, (match) => match.setReady(id, ready));
  }

  endGame(id: PlayerId): Outcome {
    return this.#hostOnly(id) ?? this.#inMatch(id, (match) => match.endEarly());
  }

  revealNext(id: PlayerId, step: number): Outcome {
    return this.#hostOnly(id) ?? this.#inMatch(id, (match) => match.revealNext(step));
  }

  #inMatch(id: PlayerId, act: (match: Match) => Outcome): Outcome {
    const member = this.#members.get(id);
    if (!member) return "not_in_room";
    return this.#match && !this.#lobbyOpen ? act(this.#match) : "wrong_phase";
  }

  /** The host's tap opens the lobby. Earlier taps wait for it, later ones go in. */
  playAgain(id: PlayerId): Outcome {
    const member = this.#members.get(id);
    if (!member) return "not_in_room";
    if (member.place === "lobby") return null;
    if (!this.#match?.isOver) return "wrong_phase";

    member.wantsAgain = true;
    if (this.#lobbyOpen) this.#enterLobby(member);
    else if (id === this.#hostId) this.#openLobby();
    this.#tellEveryone();
    return null;
  }

  #openLobby(): void {
    this.#lobbyOpen = true;
    this.#watchForAbsentHost();
    for (const member of this.#members.values()) {
      // Someone who tapped and then dropped goes in when they reconnect.
      if ((member.wantsAgain && member.connected) || member.isBot) this.#enterLobby(member);
    }
  }

  /** Back to an empty lobby, after everyone in the game had dropped. */
  #reset(): void {
    for (const member of [...this.#members.values()]) this.#remove(member);
    this.#match = null;
    this.#lobbyOpen = true;
  }

  // --- People and host --------------------------------------------------------

  #removeById(id: PlayerId): void {
    const member = this.#members.get(id);
    if (member) this.#remove(member);
  }

  #remove(member: Member): void {
    this.#members.delete(member.id);
    if (!member.isBot) this.#former.set(member.token, member.id);
    if (this.#hostId === member.id) {
      this.#hostId = null;
      this.#chooseHost();
    }
  }

  /** The room's creator is host again as soon as they are back in the lobby. */
  #restoreOriginalHost(member: Member): void {
    const back = member.id === this.#originalHostId && member.connected;
    if (back && this.#lobbyOpen && member.place === "lobby") this.#hostId = member.id;
  }

  /** Fills an empty host seat with a random connected person, if there is one. */
  #chooseHost(): void {
    if (this.#hostId !== null) return;
    const candidates = this.#people().filter(
      (m) => m.connected && (!this.#lobbyOpen || m.place === "lobby"),
    );
    const next = candidates[Math.floor(this.deps.random() * candidates.length)];
    if (!next) return;
    this.#hostId = next.id;
    // They have already tapped Play again, so nothing is left to wait for.
    if (next.wantsAgain && !this.#lobbyOpen) this.#openLobby();
  }

  /** During the results only the host can move things on, so do not wait long. */
  #watchForAbsentHost(): void {
    const host = this.#hostId === null ? undefined : this.#members.get(this.#hostId);
    const stuck = !this.#lobbyOpen && this.#match?.isShowingResults && host && !host.connected;
    if (!stuck) {
      this.#cancelHostAway?.();
      this.#cancelHostAway = null;
      return;
    }
    this.#cancelHostAway ??= this.deps.clock.after(this.deps.timings.hostAway, () => {
      this.#cancelHostAway = null;
      this.#hostId = null;
      this.#chooseHost();
      this.#tellEveryone();
    });
  }

  #people(): Member[] {
    return [...this.#members.values()].filter((m) => !m.isBot);
  }

  #hostOnly(id: PlayerId): Outcome {
    if (!this.#members.has(id)) return "not_in_room";
    return this.#hostId === id ? null : "host_only";
  }

  #memberWithToken(token: string): Member | undefined {
    return this.#people().find((m) => m.token === token);
  }

  #isNameTaken(name: string): boolean {
    return [...this.#members.values()].some((m) => nameKey(m.name) === nameKey(name));
  }

  #afterPeopleChanged(): void {
    this.#closeWhenEmpty();
    this.#watchForAbsentHost();
    // Someone dropping or leaving can complete the ready count.
    if (!this.#match?.endDiscussionIfReady()) this.#tellEveryone();
  }

  #closeWhenEmpty(): void {
    if (this.#people().some((m) => m.connected)) {
      this.#cancelClosing?.();
      this.#cancelClosing = null;
    } else {
      this.#cancelClosing ??= this.deps.clock.after(this.deps.timings.emptyRoom, () =>
        this.#closeForGood(),
      );
    }
  }

  // --- Views ------------------------------------------------------------------

  #tellEveryone(): void {
    for (const member of this.#people()) this.#tell(member.id);
  }

  #tell(id: PlayerId): void {
    const member = this.#members.get(id);
    if (member?.connected && !member.isBot) this.deps.emit.state(id, this.#viewFor(member));
  }

  /** The complete message for one phone. Built field by field, never spread. */
  #viewFor(member: Member): RoomView {
    const match = member.place === "match" ? this.#match : null;
    const listed = match ? match.seated : this.#inLobby();
    return {
      code: this.code,
      stage: match ? match.stage : this.#countdown ? "countdown" : "lobby",
      playerId: member.id,
      hostId: this.#hostId,
      players: listed.map(({ id, name, avatar, isBot }) => ({
        id,
        name,
        avatar: { ...avatar },
        connected: this.#members.get(id)?.connected === true,
        isBot,
      })),
      serverNow: this.deps.clock.now(),
      timing: match ? match.timing : this.#countdown && { ...this.#countdown.timing },
      sectionStartedAt: match ? match.sectionStartedAt : null,
      countdownStopped: match ? null : this.#countdownStopped,
      ready: match ? match.readyCount(member.id) : null,
      game: match ? match.viewFor(member.id) : null,
      endedEarly: match ? match.endedEarly() : null,
      waitingForHost: member.wantsAgain,
      botsAllowed: this.deps.botsEnabled,
    };
  }
}

/** The trimmed name, or null if it is too long or has nothing visible in it. */
function cleanName(raw: string): string | null {
  const name = raw.trim();
  const visible = /[^\s\p{C}]/u.test(name);
  return visible && [...name].length <= ROOM_CONFIG.nameMaxLength ? name : null;
}
