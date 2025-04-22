/**
 * voiceAgentController.ts
 * Controller for handling transcription requests using voiceAgentService.
 */
import { Request, Response } from "express";
import voiceAgentService from "../services/voiceAgentService";

export async function createTranscription(req: Request, res: Response): Promise<Response> {
  try {
    const audioInput = req.body.audio;
    if (!audioInput) {
      return res.status(400).json({ error: "Audio input is required" });
    }
    const result = await voiceAgentService.transcribeAudio(audioInput);
    if (result.error) {
      return res.status(500).json({ error: result.error });
    }
    return res.status(200).json({ transcription: result.transcription });
  } catch (error) {
    console.error("Error in createTranscription:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
}