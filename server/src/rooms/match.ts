// One game being played in a room: stages, deadlines and who is ready. All rules
// are the engine's. This decides only when to call it.

import { FINAL_REVEAL_STEP, ROOM_CONFIG, type AnyErrorCode, type Avatar, type Card, type GameStage, type PlayerId, type PlayerView, type ReadyCount, type RevealStep, type RoomTimings, type RoomView, type Timing } from "@sidechick/shared";
import { botTurn } from "../bots/index.js";
import { applyAction, computeReveal, getPlayerView, type Action, type GameState } from "../engine/index.js";
import type { Clock } from "./clock.js";
import { gameLog } from "./gameLog.js";

/** Everyone who started this game. They stay listed after leaving. */
export interface Seated {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  isBot: boolean;
}

export interface MatchDeps {
  clock: Clock;
  timings: RoomTimings;
  /** A number in [0, 1). */
  random: () => number;
  isConnected(id: PlayerId): boolean;
  /** Someone's view is out of date. Say exactly whose: an update is a hint. */
  changed(who: PlayerId | "everyone"): void;
  /** These people were still disconnected when the round ended, and are out. */
  dropped(ids: PlayerId[]): void;
  /** Nobody is left to play, apart from bots. The match has stopped. */
  abandoned(): void;
  /** The reveal has started, or the host ended the game. */
  resultsStarted(): void;
  /** Takes the finished game's one-line summary. */
  log(line: string): void;
}

export class Match {
  #stage: GameStage = "roleReveal";
  #timing: Timing | null = null;
  #cancelTimers: (() => void)[] = [];
  #ready = new Set<PlayerId>();
  /** 0 until the reveal starts. */
  #revealStep: RevealStep | 0 = 0;
  /** When the reveal's current section, or End game's roles, started. */
  #sectionStartedAt: number | null = null;
  /** Each bot's own random state. */
  #botSeeds = new Map<PlayerId, number>();
  /** How long each finished discussion lasted after its flip, for the game log. */
  #discussionMs: number[] = [];

  constructor(
    readonly seated: readonly Seated[],
    private state: GameState,
    private readonly deps: MatchDeps,
  ) {}

  get stage(): GameStage {
    return this.#stage;
  }

  /** True while the game itself runs, from the role reveal to round 10's last card. */
  get isPlaying(): boolean {
    return !["finale", "reveal", "endedEarly"].includes(this.#stage);
  }

  get isShowingResults(): boolean {
    return this.#stage === "reveal" || this.#stage === "endedEarly";
  }

  /** True once there is nothing left to show, so people can play again. */
  get isOver(): boolean {
    return this.#stage === "endedEarly" || this.#revealStep === FINAL_REVEAL_STEP;
  }

  get timing(): Timing | null {
    return this.#timing && { ...this.#timing };
  }

  /** Every phone animates the current section from this server time. */
  get sectionStartedAt(): number | null {
    return this.#sectionStartedAt;
  }

  // --- Stages -----------------------------------------------------------------

  begin(): void {
    this.#enter("roleReveal", this.deps.timings.roleReveal, () => this.#startSending());
  }

  /** "Round N" first, then the send phase with its full time. */
  #startSending(): void {
    const { intro, send, grace } = this.deps.timings;
    this.#enter("intro", intro, () =>
      this.#enter("send", send, () => this.#startAccepting(), { grace }),
    );
  }

  #startAccepting(): void {
    const { accept, grace } = this.deps.timings;
    this.#advance({ type: "endSend" });
    this.#enter("accept", accept, () => this.#finishRound(), { grace });
  }

  #finishRound(): void {
    const { discussion, flip, finale, grace } = this.deps.timings;
    this.#advance({ type: "endAccept" });
    if (this.state.phase === "ended") {
      this.#enter("finale", finale, () => this.#startReveal());
      return;
    }
    this.#ready.clear();
    this.#enter("discussion", flip + discussion, () => this.#endDiscussion(), { grace, flip });
  }

  #endDiscussion(): void {
    // As long as it showed on screen: the grace after it does not count.
    if (this.#timing?.flipEndsAt != null) {
      const { flipEndsAt, endsAt } = this.#timing;
      this.#discussionMs.push(Math.min(this.deps.clock.now(), endsAt) - flipEndsAt);
    }
    // The round is over, and with it the chance to come back.
    const gone = this.#activePeople().filter((id) => !this.deps.isConnected(id));
    for (const id of gone) this.#advance({ type: "leave", playerId: id });
    if (gone.length > 0) this.deps.dropped(gone);
    if (this.#stopIfAbandoned()) return;
    this.#advance({ type: "endDiscussion" });
    this.#startSending();
  }

  #startReveal(): void {
    this.#revealStep = 1;
    this.#showResults("reveal");
  }

  /** The host's "End game": straight to everyone's roles, with no winners. */
  endEarly(): AnyErrorCode | null {
    if (!this.isPlaying) return "wrong_phase";
    this.#showResults("endedEarly");
    return null;
  }

  #showResults(stage: "reveal" | "endedEarly"): void {
    this.stop();
    this.#stage = stage;
    this.#timing = null;
    this.#sectionStartedAt = this.deps.clock.now();
    this.#log(stage === "reveal" ? "normal" : "endedByHost");
    this.deps.resultsStarted();
    this.deps.changed("everyone");
  }

  /** Writes the game log. Whatever goes wrong here, the game goes on. */
  #log(ending: "normal" | "endedByHost"): void {
    try {
      const bots = this.seated.filter((s) => s.isBot).length;
      this.deps.log(JSON.stringify(gameLog(this.state, ending, bots, this.#discussionMs)));
    } catch (error) {
      console.error("Writing the game log failed:", error);
    }
  }

  /** The host's Next. `from` is the step they were looking at. */
  revealNext(from: number): AnyErrorCode | null {
    if (this.#stage !== "reveal" || this.#revealStep === FINAL_REVEAL_STEP) return "wrong_phase";
    if (from !== this.#revealStep) return "stale_step";
    this.#revealStep = (this.#revealStep + 1) as RevealStep;
    this.#sectionStartedAt = this.deps.clock.now();
    this.deps.changed("everyone");
    return null;
  }

  #enter(
    stage: GameStage,
    ms: number,
    next: () => void,
    { grace = 0, flip }: { grace?: number; flip?: number } = {},
  ): void {
    this.stop();
    const startedAt = this.deps.clock.now();
    this.#stage = stage;
    this.#timing = {
      startedAt,
      endsAt: startedAt + ms,
      flipEndsAt: flip === undefined ? null : startedAt + flip,
    };
    this.#cancelTimers.push(this.deps.clock.after(ms + grace, next));
    if (stage === "send" || stage === "accept") this.#scheduleBots(ms);
    this.deps.changed("everyone");
  }

  /**
   * Each bot decides from its own view, then acts like a person: through `send`
   * and `answer`, one move at a time, at moments spread over the phase.
   */
  #scheduleBots(ms: number): void {
    const { random, clock } = this.deps;
    const { earliest, latest } = ROOM_CONFIG.botActsBetween;
    for (const { id, isBot } of this.seated) {
      const view = isBot && this.isActive(id) ? this.viewFor(id) : null;
      if (!view) continue;
      const seed = this.#botSeeds.get(id) ?? Math.floor(random() * 2 ** 32);
      const { moves, rngState } = botTurn(view, seed);
      this.#botSeeds.set(id, rngState);
      for (const move of moves) {
        const delay = ms * (earliest + random() * (latest - earliest));
        // A refusal is fine: the other player may have left in the meantime.
        const act = () => {
          if (move.type === "send") this.send(id, move.to, move.card);
          else this.answer(id, move.from, move.accept);
        };
        this.#cancelTimers.push(clock.after(delay, act));
      }
    }
  }

  /** Cancels everything that is waiting to happen. */
  stop(): void {
    for (const cancel of this.#cancelTimers) cancel();
    this.#cancelTimers = [];
  }

  // --- What players do ----------------------------------------------------------

  /** Leaving on purpose counts at once. After the last round it changes nothing. */
  leave(id: PlayerId): void {
    if (!this.isPlaying || !this.isActive(id)) return;
    this.#advance({ type: "leave", playerId: id });
    this.#stopIfAbandoned();
  }

  #activePeople(): PlayerId[] {
    return this.seated.filter((s) => !s.isBot && this.isActive(s.id)).map((s) => s.id);
  }

  #stopIfAbandoned(): boolean {
    if (this.#activePeople().length > 0) return false;
    this.stop();
    this.deps.abandoned();
    return true;
  }

  send(from: PlayerId, to: PlayerId, card: Card): AnyErrorCode | null {
    return this.#act("send", from, { type: "send", from, to, card });
  }

  answer(playerId: PlayerId, from: PlayerId, accept: boolean): AnyErrorCode | null {
    return this.#act("accept", playerId, { type: "answer", playerId, from, accept });
  }

  /** Only the person who acted hears about it. Anything more would be a leak. */
  #act(stage: GameStage, actor: PlayerId, action: Action): AnyErrorCode | null {
    if (this.#stage !== stage) return "wrong_phase";
    const result = applyAction(this.state, action);
    if (!result.ok) return result.error;
    this.state = result.state;
    this.deps.changed(actor);
    return null;
  }

  setReady(id: PlayerId, ready: boolean): AnyErrorCode | null {
    if (this.#stage !== "discussion") return "wrong_phase";
    if (!this.isActive(id)) return "player_not_active";
    if (ready) this.#ready.add(id);
    else this.#ready.delete(id);
    if (!this.endDiscussionIfReady()) this.deps.changed("everyone");
    return null;
  }

  /**
   * Ends the discussion if everyone who counts is ready. Call it whenever
   * someone taps, drops, returns or leaves. True if the stage has moved on.
   */
  endDiscussionIfReady(): boolean {
    if (this.#stage !== "discussion") return false;
    const voters = this.#voters();
    // With nobody connected there is no one to agree, only bots.
    if (!voters.some((v) => !v.isBot) || !voters.every((v) => this.#isReady(v))) return false;
    this.#endDiscussion();
    return true;
  }

  readyCount(viewer: PlayerId): ReadyCount | null {
    if (this.#stage !== "discussion") return null;
    const voters = this.#voters();
    return {
      ready: voters.filter((v) => this.#isReady(v)).length,
      needed: voters.length,
      you: this.#ready.has(viewer),
    };
  }

  #voters(): Seated[] {
    return this.seated.filter(
      (s) => this.isActive(s.id) && (s.isBot || this.deps.isConnected(s.id)),
    );
  }

  #isReady(voter: Seated): boolean {
    return voter.isBot || this.#ready.has(voter.id);
  }

  // --- State ----------------------------------------------------------------------

  /** Null after End game, when only the roles are shown. */
  viewFor(id: PlayerId): PlayerView | null {
    if (this.#stage === "endedEarly") return null;
    return getPlayerView(this.state, id, this.#revealStep);
  }

  endedEarly(): RoomView["endedEarly"] {
    if (this.#stage !== "endedEarly") return null;
    const { leftPlayerIds, roles } = computeReveal(this.state);
    return { leftPlayerIds, roles };
  }

  isActive(id: PlayerId): boolean {
    return this.state.players.some((p) => p.id === id && p.active);
  }

  /** For steps the server takes itself, which the engine must never refuse. */
  #advance(action: Action): void {
    const result = applyAction(this.state, action);
    if (!result.ok) throw new Error(`The engine refused ${action.type}: ${result.error}`);
    this.state = result.state;
  }
}
