/**
 * tests/e2e/harness/mock-speech.ts
 * Web Speech Recognition & Speech Synthesis Polyfill Harness.
 * Simulates speech-to-text events, spoken command natural language parsing,
 * text-to-speech output buffers, and guided measuring state transitions.
 */

import { UserProfile, FitPreference } from '../../../src/types';

export interface SpeechRecognitionResultItem {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionEventMock {
  resultIndex: number;
  results: Array<SpeechRecognitionResultItem[] & { isFinal?: boolean }>;
}

/**
 * Polyfill for browser SpeechRecognition / webkitSpeechRecognition
 */
export class MockSpeechRecognition {
  public continuous: boolean = false;
  public interimResults: boolean = true;
  public lang: string = 'en-US';

  public onstart: (() => void) | null = null;
  public onresult: ((event: SpeechRecognitionEventMock) => void) | null = null;
  public onerror: ((event: { error: string; message?: string }) => void) | null = null;
  public onend: (() => void) | null = null;

  public isStarted: boolean = false;
  public permissionDenied: boolean = false;

  start(): void {
    if (this.permissionDenied) {
      if (this.onerror) {
        this.onerror({ error: 'not-allowed', message: 'Microphone permission denied' });
      }
      return;
    }
    this.isStarted = true;
    if (this.onstart) this.onstart();
  }

  stop(): void {
    this.isStarted = false;
    if (this.onend) this.onend();
  }

  abort(): void {
    this.isStarted = false;
    if (this.onend) this.onend();
  }

  /**
   * Helper to simulate a user speaking into the microphone
   */
  simulateUserSpeech(transcript: string, isFinal: boolean = true): void {
    if (!this.onresult) return;

    const resultRow = Object.assign([{ transcript, confidence: 0.95 }], { isFinal });
    const event: SpeechRecognitionEventMock = {
      resultIndex: 0,
      results: [resultRow],
    };

    this.onresult(event);

    if (isFinal && !this.continuous) {
      this.stop();
    }
  }

  simulatePermissionError(): void {
    this.permissionDenied = true;
    this.isStarted = false;
    if (this.onerror) {
      this.onerror({ error: 'not-allowed', message: 'Microphone permission denied by user' });
    }
  }
}

export interface SpeechSynthesisUtteranceMock {
  text: string;
  rate?: number;
  pitch?: number;
  lang?: string;
  onstart?: () => void;
  onend?: () => void;
  onerror?: (err: any) => void;
}

/**
 * Polyfill for browser window.speechSynthesis
 */
export class MockSpeechSynthesis {
  public spokenUtterances: string[] = [];
  public speaking: boolean = false;
  public pending: boolean = false;
  public paused: boolean = false;

  speak(utterance: SpeechSynthesisUtteranceMock): void {
    this.speaking = true;
    this.spokenUtterances.push(utterance.text);
    if (utterance.onstart) utterance.onstart();

    // Fast asynchronous completion simulation
    setTimeout(() => {
      this.speaking = false;
      if (utterance.onend) utterance.onend();
    }, 5);
  }

  cancel(): void {
    this.speaking = false;
    this.pending = false;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  clearHistory(): void {
    this.spokenUtterances = [];
    this.speaking = false;
  }
}

/**
 * Natural language command and measurement interpreter
 * matching VoiceChatModal logic
 */
export class VoiceCommandInterpreter {
  public guidedStepIndex: number | null = null;
  public guidedSteps = [
    { key: 'chest', name: 'Chest / Bust' },
    { key: 'waist', name: 'Waist' },
    { key: 'hip', name: 'Hips / Seat' },
    { key: 'shoulder', name: 'Shoulders' },
    { key: 'inseam', name: 'Inseam (Leg Length)' },
  ];

  public lastParsedMeasurement: { dimension?: string; value?: number; unit?: 'cm' | 'in' } | null = null;
  public lastFitPreferenceUpdate: FitPreference | null = null;

  static parseNumberFromText(text: string): number | null {
    const numWords: Record<string, number> = {
      zero: 0,
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
      eleven: 11,
      twelve: 12,
      twenty: 20,
      thirty: 30,
      forty: 40,
      fifty: 50,
      sixty: 60,
      seventy: 70,
      eighty: 80,
      ninety: 90,
      hundred: 100,
    };

    const clean = text.toLowerCase().replace(/[-]/g, ' ');
    const match = clean.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      return parseFloat(match[1]);
    }

    // Check for word numbers (e.g. "ninety eight")
    let total = 0;
    const tokens = clean.split(/\s+/);
    let found = false;
    for (const t of tokens) {
      if (numWords[t] !== undefined) {
        found = true;
        total += numWords[t];
      }
    }
    return found && total > 0 ? total : null;
  }

  processUtterance(
    utterance: string,
    callbacks: {
      onUpdateMeasurements?: (measurements: Partial<UserProfile['measurements']>) => void;
      onSetFitPreference?: (fit: FitPreference) => void;
    } = {}
  ): { reply: string; actionTaken?: string } {
    const lower = utterance.toLowerCase().trim();

    // 1. Guided measuring start
    if (lower.includes('start guided') || lower.includes('measure me') || lower.includes('start measuring')) {
      this.guidedStepIndex = 0;
      return {
        reply: "Let's measure your chest. Wrap your measuring tape horizontally around the fullest part of your chest.",
        actionTaken: 'start_guided_measuring',
      };
    }

    // 2. In guided measuring mode
    if (this.guidedStepIndex !== null && this.guidedStepIndex < this.guidedSteps.length) {
      const currentStep = this.guidedSteps[this.guidedStepIndex];

      if (lower.includes('skip') || lower.includes('next')) {
        this.guidedStepIndex++;
        if (this.guidedStepIndex < this.guidedSteps.length) {
          const next = this.guidedSteps[this.guidedStepIndex];
          return { reply: `Skipped ${currentStep.name}. Next, let's measure your ${next.name}.`, actionTaken: 'skip_step' };
        } else {
          this.guidedStepIndex = null;
          return { reply: 'Finished measuring session! You are ready to size garments.', actionTaken: 'guided_complete' };
        }
      }

      const parsedNum = VoiceCommandInterpreter.parseNumberFromText(utterance);
      if (parsedNum) {
        const isInch = lower.includes('inch') || lower.includes('in') || parsedNum < 45;
        const cmVal = isInch ? Math.round(parsedNum * 2.54 * 10) / 10 : parsedNum;

        this.lastParsedMeasurement = { dimension: currentStep.key, value: cmVal, unit: isInch ? 'in' : 'cm' };
        if (callbacks.onUpdateMeasurements) {
          callbacks.onUpdateMeasurements({ [currentStep.key]: cmVal });
        }

        this.guidedStepIndex++;
        if (this.guidedStepIndex < this.guidedSteps.length) {
          const next = this.guidedSteps[this.guidedStepIndex];
          return {
            reply: `Recorded ${currentStep.name} as ${cmVal} cm. Next, measure your ${next.name}.`,
            actionTaken: `recorded_${currentStep.key}`,
          };
        } else {
          this.guidedStepIndex = null;
          return {
            reply: `Recorded ${currentStep.name} as ${cmVal} cm. Awesome! All your key measurements are saved!`,
            actionTaken: 'guided_complete',
          };
        }
      }
    }

    // 3. Direct measurement statements (e.g. "My chest is 100 cm", "Waist 32 inches")
    const chestMatch = lower.match(/(?:chest|bust).*?(\d+(?:\.\d+)?)/);
    const waistMatch = lower.match(/waist.*?(\d+(?:\.\d+)?)/);
    const hipMatch = lower.match(/(?:hip|hips).*?(\d+(?:\.\d+)?)/);
    const heightMatch = lower.match(/height.*?(\d+(?:\.\d+)?)/);

    if (chestMatch || waistMatch || hipMatch || heightMatch) {
      const updates: Partial<UserProfile['measurements']> = {};
      const confirmations: string[] = [];

      if (chestMatch) {
        let val = parseFloat(chestMatch[1]);
        if (lower.includes('inch') && val < 50) val = Math.round(val * 2.54 * 10) / 10;
        updates.chest = val;
        confirmations.push(`Chest: ${val} cm`);
      }
      if (waistMatch) {
        let val = parseFloat(waistMatch[1]);
        if (lower.includes('inch') && val < 50) val = Math.round(val * 2.54 * 10) / 10;
        updates.waist = val;
        confirmations.push(`Waist: ${val} cm`);
      }
      if (hipMatch) {
        let val = parseFloat(hipMatch[1]);
        if (lower.includes('inch') && val < 60) val = Math.round(val * 2.54 * 10) / 10;
        updates.hip = val;
        confirmations.push(`Hips: ${val} cm`);
      }
      if (heightMatch) {
        const val = parseFloat(heightMatch[1]);
        updates.height = val;
        confirmations.push(`Height: ${val} cm`);
      }

      if (callbacks.onUpdateMeasurements) {
        callbacks.onUpdateMeasurements(updates);
      }

      return {
        reply: `Got it! Updated your profile: ${confirmations.join(', ')}.`,
        actionTaken: 'direct_measurement_update',
      };
    }

    // 4. Fit Preference changes
    if (lower.includes('slim') || lower.includes('tighter')) {
      this.lastFitPreferenceUpdate = 'slim';
      if (callbacks.onSetFitPreference) callbacks.onSetFitPreference('slim');
      return { reply: "I've switched your fit preference to Slim fit.", actionTaken: 'fit_preference_slim' };
    }
    if (lower.includes('loose') || lower.includes('relaxed') || lower.includes('oversized')) {
      this.lastFitPreferenceUpdate = 'loose';
      if (callbacks.onSetFitPreference) callbacks.onSetFitPreference('loose');
      return { reply: 'Switched to Relaxed / Loose fit.', actionTaken: 'fit_preference_loose' };
    }
    if (lower.includes('regular') || lower.includes('standard')) {
      this.lastFitPreferenceUpdate = 'regular';
      if (callbacks.onSetFitPreference) callbacks.onSetFitPreference('regular');
      return { reply: 'Switched to Regular fit for classic everyday comfort.', actionTaken: 'fit_preference_regular' };
    }

    // 5. Unrecognized input or non-numeric query
    if (lower.includes('my chest is') || lower.includes('waist')) {
      return {
        reply: "I couldn't detect a measurement number. Please tell me your number, for example: 'My chest is 98 centimeters'.",
        actionTaken: 'prompt_number',
      };
    }

    return {
      reply: "I didn't quite catch that. You can tell me your measurements or say 'Start guided measuring'.",
    };
  }
}

/**
 * Setup and Teardown for Mock Speech Globals
 */
export class MockSpeechHarness {
  public recognition: MockSpeechRecognition;
  public synthesis: MockSpeechSynthesis;

  constructor() {
    this.recognition = new MockSpeechRecognition();
    this.synthesis = new MockSpeechSynthesis();
  }

  setupGlobals() {
    (globalThis as any).window = (globalThis as any).window || {};
    (globalThis as any).window.SpeechRecognition = () => this.recognition;
    (globalThis as any).window.webkitSpeechRecognition = () => this.recognition;
    (globalThis as any).window.speechSynthesis = this.synthesis;
    (globalThis as any).window.SpeechSynthesisUtterance = function (text: string) {
      return { text };
    };
  }

  teardownGlobals() {
    if ((globalThis as any).window) {
      delete (globalThis as any).window.SpeechRecognition;
      delete (globalThis as any).window.webkitSpeechRecognition;
      delete (globalThis as any).window.speechSynthesis;
      delete (globalThis as any).window.SpeechSynthesisUtterance;
    }
  }
}
