import express from "express";
import {
  getMatches,
  getMatchDetails,
  getMatchScore,
  getMatchScorecard,
  getMatchSquads,
} from "./match.controller.js";

const router = express.Router();

router.get("/", getMatches);
router.get("/:matchId", getMatchDetails);
router.get("/:matchId/score", getMatchScore);
router.get("/:matchId/scorecard", getMatchScorecard);
router.get("/:matchId/squads", getMatchSquads);

export default router;
