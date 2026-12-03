'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  Bot,
  User,
  RotateCcw,
  CheckCircle2,
  Ruler,
  Loader2,
  Send,
} from 'lucide-react';
import { GarmentProduct, MatchResult, Unit, UserProfile } from '@/types';

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  actionTaken?: string;
}

interface VoiceChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeProfile: UserProfile;
  onUpdateProfileMeasurements: (measurements: Partial<UserProfile['measurements']>) => void;
  currentProduct: GarmentProduct | null;
  currentResult: MatchResult | null;
  unit: Unit;
  onSetFitPreference: (fit: 'slim' | 'regular' | 'loose') => void;
}

const MEASUREMENT_STEPS = [
  {
    key: 'chest',
    name: 'Chest / Bust',
    prompt:
      "Let's measure your chest. Wrap your measuring tape horizontally around the fullest part of your chest under your arms. What is your measurement?",
    tip: 'Keep the tape snug but comfortable.',
  },
  {
    key: 'waist',
    name: 'Waist',
    prompt:
      'Now for your waist. Measure around your natural waistline, just above your belly button. What number do you get?',
    tip: 'Relax your stomach and breathe naturally.',
  },
  {
    key: 'hip',
    name: 'Hips / Seat',
    prompt:
      'Next, stand with your feet together and measure around the fullest part of your hips. What is your hip measurement?',
    tip: 'Keep the tape parallel to the ground.',
  },
  {
    key: 'shoulder',
    name: 'Shoulders',
    prompt:
      'Now measure across your back from the tip of one shoulder bone to the other. What is your shoulder width?',
    tip: 'You can also measure the shoulder seam of a shirt that fits you well.',
  },
  {
    key: 'inseam',
    name: 'Inseam (Leg Length)',
    prompt:
      'Finally, measure from your inner crotch seam down to your ankle bone. What is your inseam length?',
    tip: 'You can lay flat your best-fitting pants to measure the inner seam.',
  },
];

export const VoiceChatModal: React.FC<VoiceChatModalProps> = ({
  isOpen,
  onClose,
  activeProfile,
  onUpdateProfileMeasurements,
  currentProduct,
  currentResult,
  unit,
  onSetFitPreference,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [guidedStepIndex, setGuidedStepIndex] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: `Hello ${activeProfile?.name || 'there'}! I am your trialRoom.ai Voice Stylist. Ask me anything about garment fit, sizing, shoulders, fabrics, or say "Start guided measuring" for hands-free tape guidance.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  // Handle Escape key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.speechSynthesis?.cancel();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Initialize Web Speech API
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('SpeechRecognition API not available in this browser');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let currentTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        currentTranscript += event.results[i][0].transcript;
      }
      setTranscript(currentTranscript);

      if (event.results[0].isFinal) {
        handleUserSpeech(currentTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      setTranscript('');
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, [guidedStepIndex, activeProfile, currentProduct, currentResult, isMuted, unit]);

  // Text to speech helper
  const speakText = (text: string) => {
    if (typeof window === 'undefined' || isMuted) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        if (guidedStepIndex !== null && recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch {}
        }
      };
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.error('Speech synthesis failed', e);
      setIsSpeaking(false);
    }
  };

  // Toggle listening
  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      try {
        recognitionRef.current?.start();
      } catch (e) {
        console.error('Could not start microphone', e);
      }
    }
  };

  // Natural language number parser for measurements
  const parseNumberFromText = (text: string): number | null => {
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
      thirteen: 13,
      fourteen: 14,
      fifteen: 15,
      sixteen: 16,
      seventeen: 17,
      eighteen: 18,
      nineteen: 19,
      twenty: 20,
      thirty: 30,
      forty: 40,
      fifty: 50,
      sixty: 60,
      seventy: 70,
      eighty: 80,
      ninety: 90,
    };

    const clean = text.toLowerCase().replace(/[-]/g, ' ');
    const match = clean.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      return parseFloat(match[1]);
    }

    let total = 0;
    let current = 0;
    const tokens = clean.split(/\s+/);
    let found = false;

    for (const t of tokens) {
      if (t === 'hundred') {
        current = (current === 0 ? 1 : current) * 100;
        found = true;
      } else if (numWords[t] !== undefined) {
        current += numWords[t];
        found = true;
      } else if (t === 'and') {
        continue;
      } else if (found) {
        total += current;
        current = 0;
      }
    }
    total += current;

    return found ? total : null;
  };

  const addAiMessage = (text: string, actionTaken?: string) => {
    const aiMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sender: 'ai',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actionTaken,
    };
    setMessages((prev) => [...prev, aiMsg]);
  };

  const startGuidedMeasuring = () => {
    setGuidedStepIndex(0);
    const firstStep = MEASUREMENT_STEPS[0];
    const initialText = `Starting hands-free guided measuring! ${firstStep.prompt}`;
    addAiMessage(initialText);
    speakText(initialText);
  };

  const handleLocalFallback = (userText: string) => {
    const lower = userText.toLowerCase();

    // Direct measurement updates
    const chestMatch = lower.match(/(?:chest|bust).*?(\d+(?:\.\d+)?)/);
    const waistMatch = lower.match(/waist.*?(\d+(?:\.\d+)?)/);
    const hipMatch = lower.match(/(?:hip|hips).*?(\d+(?:\.\d+)?)/);
    const shoulderMatch = lower.match(/(?:shoulder|shoulders).*?(\d+(?:\.\d+)?)/);
    const inseamMatch = lower.match(/inseam.*?(\d+(?:\.\d+)?)/);

    if (chestMatch || waistMatch || hipMatch || shoulderMatch || inseamMatch) {
      const updates: Partial<UserProfile['measurements']> = {};
      const confirmations: string[] = [];

      if (chestMatch) {
        const val = parseFloat(chestMatch[1]);
        updates.chest = val;
        confirmations.push(`Chest: ${val} cm`);
      }
      if (waistMatch) {
        const val = parseFloat(waistMatch[1]);
        updates.waist = val;
        confirmations.push(`Waist: ${val} cm`);
      }
      if (hipMatch) {
        const val = parseFloat(hipMatch[1]);
        updates.hip = val;
        confirmations.push(`Hips: ${val} cm`);
      }
      if (shoulderMatch) {
        const val = parseFloat(shoulderMatch[1]);
        updates.shoulder = val;
        confirmations.push(`Shoulders: ${val} cm`);
      }
      if (inseamMatch) {
        const val = parseFloat(inseamMatch[1]);
        updates.inseam = val;
        confirmations.push(`Inseam: ${val} cm`);
      }

      onUpdateProfileMeasurements(updates);
      const reply = `Got it! Updated your profile: ${confirmations.join(', ')}.`;
      addAiMessage(reply, 'Direct measurement update');
      speakText(reply);
      return;
    }

    if (lower.includes('slim')) {
      onSetFitPreference('slim');
      const reply = "I've switched your fit preference to Slim fit for a closer tailored contour.";
      addAiMessage(reply, 'Switched to Slim Fit');
      speakText(reply);
      return;
    }

    if (lower.includes('loose') || lower.includes('relaxed') || lower.includes('oversized')) {
      onSetFitPreference('loose');
      const reply = "Switched to Relaxed fit for extra drape and ease.";
      addAiMessage(reply, 'Switched to Relaxed Fit');
      speakText(reply);
      return;
    }

    if (lower.includes('regular')) {
      onSetFitPreference('regular');
      const reply = 'Switched to Regular fit for classic everyday comfort.';
      addAiMessage(reply, 'Switched to Regular Fit');
      speakText(reply);
      return;
    }

    if (currentProduct && currentResult) {
      if (lower.includes('why') || lower.includes('recommend') || lower.includes('size')) {
        const reply = `For the ${currentProduct.brand} ${currentProduct.title}, Size ${currentResult.recommendedSize} is the most balanced choice with a ${currentResult.fitScore}% match confidence based on your chest and waist profile.`;
        addAiMessage(reply);
        speakText(reply);
        return;
      }

      if (lower.includes('shoulder')) {
        const reply = `Your shoulder span is ${activeProfile.measurements.shoulder} centimeters. Size ${currentResult.recommendedSize} is tailored to avoid seam drop while giving you full reach.`;
        addAiMessage(reply);
        speakText(reply);
        return;
      }
    }

    const genericReply = `I'm here to assist with your fit, ${activeProfile.name}. You can ask about size ease, shoulder fit, fabric care, or tell me to update any measurement.`;
    addAiMessage(genericReply);
    speakText(genericReply);
  };

  const handleUserSpeech = async (userText: string) => {
    if (!userText.trim()) return;

    // Add user message
    const userMsg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sender: 'user',
      text: userText.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setTextInput('');

    const lower = userText.toLowerCase();

    // 1. Check for command to start guided measurement
    if (
      lower.includes('start guided') ||
      lower.includes('measure me') ||
      lower.includes('start measuring') ||
      lower.includes('guide me')
    ) {
      startGuidedMeasuring();
      return;
    }

    // 2. If inside guided measurement flow: process number or skip immediately with 0 latency
    if (guidedStepIndex !== null && guidedStepIndex < MEASUREMENT_STEPS.length) {
      const currentStep = MEASUREMENT_STEPS[guidedStepIndex];
      const parsedVal = parseNumberFromText(userText);

      if (parsedVal !== null) {
        const isExplicitCm = /\b(?:cm|centimeters?|centimetres?)\b/i.test(lower);
        const isExplicitInch = /\b(?:inches?|in\b(?!\s+(?:total|all|my|the|fact|length|waist|chest|hip|inseam)))/i.test(lower);

        let isInch = false;
        if (isExplicitCm) {
          isInch = false;
        } else if (isExplicitInch) {
          isInch = true;
        } else if (unit === 'in') {
          isInch = true;
        } else if (parsedVal < 45 && !isExplicitCm && unit !== 'cm') {
          isInch = true;
        }

        const cmVal = isInch ? Math.round(parsedVal * 2.54 * 10) / 10 : parsedVal;

        onUpdateProfileMeasurements({ [currentStep.key]: cmVal });

        const nextIdx = guidedStepIndex + 1;
        const responseText = `Recorded ${currentStep.name} as ${cmVal} cm.`;

        if (nextIdx < MEASUREMENT_STEPS.length) {
          setGuidedStepIndex(nextIdx);
          const nextStep = MEASUREMENT_STEPS[nextIdx];
          const fullResponse = `${responseText} Next, ${nextStep.prompt}`;
          addAiMessage(fullResponse, `Updated ${currentStep.name}: ${cmVal} cm`);
          speakText(fullResponse);
        } else {
          setGuidedStepIndex(null);
          const doneResponse = `${responseText} Awesome! All your key measurements are saved and your recommendations have been recalculated!`;
          addAiMessage(doneResponse, 'Completed guided body measurement');
          speakText(doneResponse);
        }
        return;
      } else if (lower.includes('skip') || lower.includes('next')) {
        const nextIdx = guidedStepIndex + 1;
        if (nextIdx < MEASUREMENT_STEPS.length) {
          setGuidedStepIndex(nextIdx);
          const nextStep = MEASUREMENT_STEPS[nextIdx];
          const reply = `Skipped ${currentStep.name}. ${nextStep.prompt}`;
          addAiMessage(reply);
          speakText(reply);
        } else {
          setGuidedStepIndex(null);
          const reply = 'Finished measuring session! You are ready to size garments.';
          addAiMessage(reply);
          speakText(reply);
        }
        return;
      }
    }

    // 3. Consult Intelligent Voice Assistant API powered by Gemini
    setIsThinking(true);
    try {
      const res = await fetch('/api/voice-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          profile: activeProfile,
          currentProduct,
          currentResult,
          unit,
          history: [...messages, userMsg],
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.spokenText) {
          // Process action if returned
          if (data.actionType === 'update_measurements' && data.measurements) {
            onUpdateProfileMeasurements(data.measurements);
          } else if (data.actionType === 'set_fit_preference' && data.fitPreference) {
            onSetFitPreference(data.fitPreference);
          } else if (data.actionType === 'start_guided_measuring') {
            startGuidedMeasuring();
            setIsThinking(false);
            return;
          }

          addAiMessage(data.spokenText, data.actionDescription);
          speakText(data.spokenText);
          setIsThinking(false);
          return;
        }
      }
    } catch (apiErr) {
      console.warn('Voice Assistant API call failed, using dynamic local fallback:', apiErr);
    }

    // Fallback if network or API encountered an issue
    setIsThinking(false);
    handleLocalFallback(userText);
  };

  const handleTextInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textInput.trim()) {
      handleUserSpeech(textInput);
    }
  };

  const resetChat = () => {
    window.speechSynthesis?.cancel();
    setGuidedStepIndex(null);
    setMessages([
      {
        id: 'welcome',
        sender: 'ai',
        text: `Ready when you are, ${activeProfile.name}! Say "Start guided measuring" or ask any sizing question.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#09090b]/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Main Voice Assistant Window */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-assistant-title"
        className="relative z-10 flex h-[85vh] w-full max-w-xl flex-col rounded-3xl border border-[#2a2621] bg-[#121216] shadow-2xl overflow-hidden transition-all animate-in zoom-in-95"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#23201c] bg-[#0e0e12] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880] shadow-sm">
              <Bot className="h-5 w-5" />
              {isSpeaking && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#9ec4a7] opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#9ec4a7]" />
                </span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="voice-assistant-title" className="font-serif text-base font-normal text-[#f4efea]">
                  trialRoom Voice Stylist
                </h2>
                <span className="rounded-full bg-[#c5a880]/15 border border-[#c5a880]/30 px-2 py-0.5 text-[10px] font-semibold text-[#c5a880] uppercase tracking-wider">
                  Hands-Free AI
                </span>
              </div>
              <p className="text-[11px] text-[#a8a196]">
                Guiding measurements & bespoke fit for {activeProfile.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Audio Voice Output Mute Toggle */}
            <button
              type="button"
              onClick={() => {
                if (!isMuted) window.speechSynthesis?.cancel();
                setIsMuted(!isMuted);
              }}
              className="rounded-full p-2 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
              aria-label={isMuted ? 'Unmute voice output' : 'Mute voice output'}
              title={isMuted ? 'Unmute voice output' : 'Mute voice output'}
            >
              {isMuted ? <VolumeX className="h-4 w-4 text-[#e08a8a]" /> : <Volume2 className="h-4 w-4 text-[#9ec4a7]" />}
            </button>

            {/* Reset */}
            <button
              type="button"
              onClick={resetChat}
              className="rounded-full p-2 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
              aria-label="Reset conversation"
              title="Reset conversation"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={() => {
                window.speechSynthesis?.cancel();
                onClose();
              }}
              className="rounded-full p-2 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
              aria-label="Close Voice Assistant"
              title="Close Voice Assistant"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Guided Step Progress Bar if active */}
        {guidedStepIndex !== null && (
          <div className="border-b border-[#23201c] bg-[#141419] px-6 py-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#c5a880] flex items-center gap-1.5">
                <Ruler className="h-3.5 w-3.5" />
                Step {guidedStepIndex + 1} of {MEASUREMENT_STEPS.length}: {MEASUREMENT_STEPS[guidedStepIndex].name}
              </span>
              <span className="text-[11px] text-[#a8a196]">
                Say "Skip" or say your measurement
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#09090b] overflow-hidden">
              <div
                className="h-full bg-[#c5a880] transition-all duration-300"
                style={{
                  width: `${((guidedStepIndex + 1) / MEASUREMENT_STEPS.length) * 100}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={`${m.id}-${idx}`}
              className={`flex items-start gap-3 ${
                m.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  m.sender === 'user'
                    ? 'bg-[#221f1a] border border-[#c5a880]/30 text-[#c5a880]'
                    : 'bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]'
                }`}
              >
                {m.sender === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>

              <div
                className={`max-w-[80%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-[#1e1c18] text-[#f4efea] border border-[#3d3832] rounded-tr-none'
                    : 'bg-[#0e0e12] text-[#d4c3b3] rounded-tl-none border border-[#23201c]'
                }`}
              >
                <p>{m.text}</p>
                {m.actionTaken && (
                  <div className="mt-2 flex items-center gap-1 rounded-lg bg-[#14261a] border border-[#2d4734] px-2.5 py-1 text-[11px] font-medium text-[#9ec4a7]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {m.actionTaken}
                  </div>
                )}
                <span className="mt-1 block text-[10px] text-[#6e685f] text-right">
                  {m.timestamp}
                </span>
              </div>
            </div>
          ))}

          {/* AI Thinking Indicator */}
          {isThinking && (
            <div className="flex items-start gap-3 flex-row animate-in fade-in duration-200">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl rounded-tl-none bg-[#0e0e12] border border-[#23201c] p-4 text-xs text-[#c5a880] flex items-center gap-2.5 shadow-inner">
                <Loader2 className="h-4 w-4 animate-spin text-[#c5a880]" />
                <span className="italic font-light">Consulting bespoke master tailor...</span>
              </div>
            </div>
          )}

          {/* Interim listening transcript */}
          {isListening && transcript && (
            <div className="flex items-start gap-3 flex-row-reverse animate-pulse">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#c5a880] text-[#09090b] text-xs font-bold">
                <User className="h-4 w-4" />
              </div>
              <div className="max-w-[80%] rounded-2xl rounded-tr-none bg-[#1e1c18] p-3.5 text-xs italic text-[#f4efea] border border-[#c5a880]/40">
                "{transcript}..."
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Voice Chips */}
        <div className="border-t border-[#23201c] px-6 py-2.5 bg-[#0e0e12] flex flex-wrap gap-2">
          {guidedStepIndex === null && (
            <button
              type="button"
              onClick={startGuidedMeasuring}
              className="flex items-center gap-1 rounded-full bg-[#c5a880]/15 border border-[#c5a880]/40 px-3.5 py-1 text-xs font-medium text-[#c5a880] hover:bg-[#c5a880]/25 transition-colors"
            >
              <Sparkles className="h-3 w-3" />
              Start Guided Measuring
            </button>
          )}

          <button
            type="button"
            onClick={() => handleUserSpeech('Why is this size recommended?')}
            className="rounded-full border border-[#2d2924] bg-[#141419] px-3.5 py-1 text-xs text-[#a8a196] hover:text-[#f4efea] hover:border-[#3d3832] transition-colors"
          >
            "Why this size?"
          </button>

          <button
            type="button"
            onClick={() => handleUserSpeech('How will this fit my shoulders?')}
            className="rounded-full border border-[#2d2924] bg-[#141419] px-3.5 py-1 text-xs text-[#a8a196] hover:text-[#f4efea] hover:border-[#3d3832] transition-colors"
          >
            "Shoulder fit?"
          </button>

          <button
            type="button"
            onClick={() => handleUserSpeech('Switch to slim fit')}
            className="rounded-full border border-[#2d2924] bg-[#141419] px-3.5 py-1 text-xs text-[#a8a196] hover:text-[#f4efea] hover:border-[#3d3832] transition-colors"
          >
            "Slim fit"
          </button>

          <button
            type="button"
            onClick={() => handleUserSpeech('Switch to relaxed loose fit')}
            className="rounded-full border border-[#2d2924] bg-[#141419] px-3.5 py-1 text-xs text-[#a8a196] hover:text-[#f4efea] hover:border-[#3d3832] transition-colors"
          >
            "Relaxed fit"
          </button>
        </div>

        {/* Voice Input & Controls Bottom Bar */}
        <div className="border-t border-[#23201c] bg-[#121216] p-4">
          <form onSubmit={handleTextInputSubmit} className="flex items-center gap-3">
            {/* Text input for typing as well as voice */}
            <div className="relative flex-1">
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening... speak clearly into mic'
                    : isThinking
                    ? 'Tailor is formulating response...'
                    : 'Ask about sizing, fabric, ease, or type a measurement...'
                }
                disabled={isThinking}
                className="w-full rounded-full border border-[#2a2621] bg-[#09090b] px-4 py-2.5 pr-10 text-xs sm:text-sm text-[#f4efea] placeholder-[#6e685f] focus:border-[#c5a880] focus:outline-none focus:ring-1 focus:ring-[#c5a880]/30 transition-all disabled:opacity-50"
              />
              {textInput.trim() && (
                <button
                  type="submit"
                  disabled={isThinking}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#c5a880] p-1.5 text-[#09090b] hover:bg-[#d8c09d] transition-colors disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Central Animated Mic Button */}
            <button
              type="button"
              onClick={toggleListening}
              disabled={isThinking}
              aria-label={isListening ? 'Stop listening' : 'Start listening'}
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all shadow-xl ${
                isListening
                  ? 'bg-[#e08a8a] text-[#09090b] scale-105 shadow-[#e08a8a]/30 ring-4 ring-[#e08a8a]/20'
                  : 'bg-[#c5a880] text-[#09090b] hover:bg-[#d8c09d] shadow-[#c5a880]/20'
              } disabled:opacity-50`}
            >
              {isListening ? (
                <MicOff className="h-5 w-5 animate-pulse" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
          </form>

          {/* Status footer bar */}
          <div className="mt-2.5 flex items-center justify-between px-2 text-[11px]">
            <div className="flex items-center gap-2">
              {isListening ? (
                <div className="flex items-center gap-1.5 text-[#c5a880] font-medium">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c5a880] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#c5a880]" />
                  </span>
                  Listening... speak naturally
                </div>
              ) : isSpeaking ? (
                <div className="flex items-center gap-1.5 text-[#9ec4a7] font-medium">
                  <span className="h-2 w-2 rounded-full bg-[#9ec4a7] animate-pulse" />
                  Speaking response...
                </div>
              ) : isThinking ? (
                <div className="flex items-center gap-1.5 text-[#c5a880]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Analyzing garment geometry...
                </div>
              ) : (
                <span className="text-[#6e685f]">
                  Tap mic or type any question
                </span>
              )}
            </div>

            <span className="text-[10px] text-[#6e685f]">
              Bespoke AI Fit Engine
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
