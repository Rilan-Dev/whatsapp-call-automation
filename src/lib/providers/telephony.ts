import fs from "fs/promises"
import type { CallProvider, CallResult, CallTimelineStep } from "./types"

// ============================================================
// Telephony / voice-call provider - simulation plugin.
// Implements the FR-5 contract: at the scheduled time the
// system calls the member, plays the owner's recorded voice
// and then cuts the call automatically.
// Production plugin: Twilio / Exotel / similar - implement
// placeCall() with a real call control API. BRD open item 3.
// ============================================================

class SimulationCallProvider implements CallProvider {
  readonly name = "telephony-simulation"

  async placeCall(
    toPhone: string,
    recordingName: string,
    recordingPath: string | null
  ): Promise<CallResult> {
    const now = () => new Date().toISOString()
    const timeline: CallTimelineStep[] = []

    const to = toPhone.replace(/[^\d+]/g, "")
    if (to.replace(/\D/g, "").length < 7) {
      return {
        ok: false,
        provider: this.name,
        detail: `Invalid destination number: ${toPhone}`,
        simulated: true,
        timeline: [{ step: "rejected: invalid number", at: now() }],
      }
    }

    // Verify the recording actually exists on disk when provided.
    let recordingOk = false
    if (recordingPath) {
      try {
        const stat = await fs.stat(recordingPath)
        recordingOk = stat.size > 0
      } catch {
        recordingOk = false
      }
    }

    timeline.push({ step: `dialing ${to}`, at: now() })
    timeline.push({ step: "call answered", at: now() })
    timeline.push(
      recordingOk
        ? { step: `playing owner's recorded voice "${recordingName}"`, at: now() }
        : { step: "no recording attached - silent call", at: now() }
    )
    timeline.push({ step: "recording finished - call cut automatically by system", at: now() })

    return {
      ok: true,
      provider: this.name,
      detail: recordingOk
        ? `Call to ${to}: answered, played "${recordingName}", hung up automatically`
        : `Call to ${to}: answered, hung up automatically (no recording attached)`,
      simulated: true,
      timeline,
    }
  }
}

export function getCallProvider(): CallProvider {
  // Switch on env (e.g. CALL_PROVIDER=twilio) when a real plugin is added.
  return new SimulationCallProvider()
}
