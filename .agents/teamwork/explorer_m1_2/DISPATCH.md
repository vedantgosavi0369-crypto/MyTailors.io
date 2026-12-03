# Dispatch: Explorer 2 (Gemini SDK & Schema Architecture)
Working Directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State Folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_2\
Mandatory inputs:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\SCOPE.md


## 2026-11-11T18:02:00Z
You are Explorer 2 for Milestone 1 (Live Gemini AI Size Chart Parser).
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_2\

Mandatory Documents (read before starting):
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\SCOPE.md

Your Task:
Investigate Gemini SDK integration and schema design for `src/lib/gemini-parser.ts`:
1. Compare `@google/genai` vs `@google/generative-ai` for Node.js / Next.js server runtime. Which package should be installed and what is the exact usage pattern?
2. Design the structured JSON prompt schema for Gemini API to extract clothing size charts (sizes like XS, S, M, L, XL, XXL; garment measurements: chest, bust, waist, hips, length, shoulder, sleeve, inseam; units handling; brand / category detection).
3. Design the normalization logic for measurements: converting inches to centimeters (inches * 2.54), parsing range strings (e.g., "38-40" -> 39 or min/max), and rounding to 1 decimal place.
4. Detail error handling (API key missing, quota exceeded, invalid JSON returned, timeout) and token/context management for HTML cleaning (stripping scripts, styles, svgs before sending to Gemini).

Output:
Write your detailed analysis to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_2\analysis.md` and your summary to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_2\handoff.md`.
Send a message back to the orchestrator when complete. DO NOT modify any code.
