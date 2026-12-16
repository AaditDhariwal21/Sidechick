import { answerCard, type AnswerAction } from "./answer.js";
import { leaveGame, type LeaveAction } from "./leave.js";
import { endAcceptPhase, endDiscussionPhase, endSendPhase } from "./phases.js";
import { sendCard, type SendAction } from "./send.js";
import { fail, type GameState, type Result } from "./state.js";

export type Action =
  | SendAction
  | AnswerAction
  | LeaveAction
  | { type: "endSend" }
  | { type: "endAccept" }
  | { type: "endDiscussion" };

/**
 * The only way the game changes. Never mutates `state`; a refused action
 * returns an error code and no new state.
 */
export function applyAction(state: GameState, action: Action): Result {
  switch (action.type) {
    case "send":
      return sendCard(state, action);
    case "answer":
      return answerCard(state, action);
    case "leave":
      return leaveGame(state, action);
    case "endSend":
      return endSendPhase(state);
    case "endAccept":
      return endAcceptPhase(state);
    case "endDiscussion":
      return endDiscussionPhase(state);
    default:
      return fail("invalid_action");
  }
}
