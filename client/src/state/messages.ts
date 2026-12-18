// What to tell the player when something goes wrong: what happened, and what
// to do next. One message for every error the server can give.

import {
  GAME_CONFIG,
  ROOM_CONFIG,
  type AnyErrorCode,
  type SeatClosedReason,
} from "@sidechick/shared";

/** Errors that come from this phone, not the server. */
export type ClientErrorCode = "no_connection" | "timeout" | "bad_code";

export type ErrorCode = AnyErrorCode | ClientErrorCode;

const { minPlayers, maxPlayers, unlockRound } = GAME_CONFIG;
const TRY_AGAIN = "Try again in a moment.";

const MESSAGES: Record<ErrorCode, string> = {
  // This phone
  no_connection:
    "Can't reach the game right now. Check your Wi-Fi and try again.",
  timeout: `The game took too long to answer. ${TRY_AGAIN}`,
  bad_code: `Room codes are ${ROOM_CONFIG.code.length} letters or numbers. Check the code and try again.`,

  // Getting into a room
  room_not_found:
    "No room has that code. Check it with the host and try again.",
  room_full: `That room is full: ${maxPlayers} players is the most. Ask the host for another room.`,
  game_in_progress:
    "That room is in the middle of a game. Join when it's back in the lobby.",
  waiting_for_host:
    "That game just ended. Wait for the host to open the lobby again, then join.",
  already_in_room:
    "You're already in this room. Reload the page to get back in.",
  not_in_room: "You're not in a room any more. Join again with the code.",
  invalid_token: "That seat isn't yours any more. Join again with the code.",
  out_of_game:
    "You're out of this game. You can join the next one when the lobby opens.",
  seat_expired:
    "You dropped out of the lobby. Join again to get your place back.",
  invalid_name: `Names are 1 to ${ROOM_CONFIG.nameMaxLength} characters. Try another one.`,
  duplicate_name: "Someone here already has that name. Try another name.",

  // Lobby
  host_only: "Only the host can do that.",
  not_enough_players: `You need at least ${minPlayers} players to start.`,
  bots_disabled: "Bots are switched off on this server.",
  invalid_player_count: `A game needs ${minPlayers} to ${maxPlayers} players.`,

  // Playing
  wrong_phase: "Too late: the game has moved on.",
  stale_step: "The reveal has already moved on.",
  self_target: "You can't send a card to yourself.",
  target_already_used: "You've already sent them a card this round.",
  card_not_in_hand: "That card isn't in your hand.",
  card_already_used: "You've already used that card this round.",
  cards_locked: `That card unlocks in round ${unlockRound}.`,
  already_linked: "You're already linked with them.",
  meter_below_link_line: `Your meter with them needs to reach ${GAME_CONFIG.linkLine} first.`,
  not_linked: "You're not linked with them.",
  no_such_card: "That card isn't there any more.",
  automatic_card: "That one was accepted automatically.",
  already_answered: "You've already answered that card.",
  player_not_active: "They're not in the game any more.",
  unknown_player: "That player isn't in this game.",

  // Should never reach a player
  invalid_message: `Something went wrong sending that. ${TRY_AGAIN}`,
  too_many_messages: "That was a lot of taps at once. Wait a moment and try again.",
  server_error: `Something went wrong on our side. ${TRY_AGAIN}`,
  invalid_player_id: `Something went wrong. ${TRY_AGAIN}`,
  duplicate_player_id: `Something went wrong. ${TRY_AGAIN}`,
  invalid_action: `Something went wrong. ${TRY_AGAIN}`,
};

export function errorMessage(code: ErrorCode, about?: { name?: string }) {
  if (code === "duplicate_name" && about?.name?.trim())
    return `Someone here is already ${about.name.trim()}. Try another name.`;
  return MESSAGES[code] ?? MESSAGES.server_error;
}

/** Why this phone lost its seat, told on the home screen. */
export const SEAT_CLOSED: Record<
  Exclude<SeatClosedReason, "replaced">,
  string
> = {
  out_of_game:
    "The next game started without you. You can join the one after when the lobby opens.",
  room_closed: "That room has closed. Start a new one, or join another.",
};
