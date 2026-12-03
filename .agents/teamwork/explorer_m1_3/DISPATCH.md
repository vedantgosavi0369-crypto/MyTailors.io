# Dispatch: Explorer 3 (Fallbacks, Multi-input & Test Strategy)
Working Directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State Folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_3\
Mandatory inputs:
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\SCOPE.md


## 2026-11-11T18:02:39Z
You are Explorer 3 for Milestone 1 (Live Gemini AI Size Chart Parser).
Working directory: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai
State folder: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_3\

Mandatory Documents (read before starting):
- ORIGINAL_REQUEST.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\ORIGINAL_REQUEST.md
- PROJECT.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\orchestrator\PROJECT.md
- SCOPE.md: c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\sub_orch_m1_gemini\SCOPE.md

Your Task:
Investigate the 3-tier cascade fallback, multi-input API route design, and test strategy:
1. Define the 3-tier fallback execution flow:
   - Tier 1: Live Gemini AI parser (when `GEMINI_API_KEY` is present and request succeeds)
   - Tier 2: Cheerio table heuristic parser (when Gemini fails, key is missing, or content is standard HTML table)
   - Tier 3: Synthetic sizing mock/heuristic fallback (guarantees a valid size chart is always returned, with metadata indicating source tier)
2. Detail the API contract for `src/app/api/parse-product/route.ts`:
   - Inputs: `{ url?: string, text?: string, html?: string }`
   - Validation: at least one input must be provided
   - Response format: `{ success: true, source: 'gemini' | 'cheerio' | 'synthetic', brand?: string, category?: string, sizes: [...] }`
3. Define the test script requirements for `scripts/test-gemini-parser.ts` to test:
   - Parsing raw unstructured text
   - Parsing raw HTML table
   - Fallback behavior when GEMINI_API_KEY is unset / invalid
   - Output schema compliance and cm normalization

Output:
Write your detailed analysis to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_3\analysis.md` and your summary to `c:\Users\vedan\OneDrive\Desktop\trialRoom.ai\.agents\teamwork\explorer_m1_3\handoff.md`.
Send a message back to the orchestrator when complete. DO NOT modify any code.
