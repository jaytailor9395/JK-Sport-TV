import { Delete, Fingerprint, Lock, ShieldCheck, X } from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import type { PinLockRecord } from '../utils/e2eeClient';
import { verifyBiometricCredential, verifyPinLockRecord } from '../utils/e2eeClient';
import { JkBrandLogo } from './JkBrandLogo';

interface SecurityLockModalProps {
  open: boolean;
  mode: 'unlock' | 'setup';
  pinRecord: PinLockRecord | null;
  biometricConfigured: boolean;
  biometricPreferred: boolean;
  onUnlocked: () => void;
  onSetupPinComplete?: (newPin: string) => Promise<void>;
  onCancelSetup?: () => void;
}

export const SecurityLockModal: React.FC<SecurityLockModalProps> = ({
  open,
  mode,
  pinRecord,
  biometricConfigured,
  biometricPreferred,
  onUnlocked,
  onSetupPinComplete,
  onCancelSetup,
}) => {
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setDigits('');
    setFirstPin('');
    setStep('enter');
    setErrorMsg(null);
    setBusy(false);

    if (mode === 'unlock' && biometricConfigured && biometricPreferred) {
      const t = window.setTimeout(() => {
        void handleBiometricScan();
      }, 280);
      return () => window.clearTimeout(t);
    }
  }, [open, mode, biometricConfigured, biometricPreferred]);

  if (!open) return null;

  const targetPinLen = mode === 'setup' ? 6 : pinRecord?.pinLength || 4;

  const handleBiometricScan = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await verifyBiometricCredential();
      if (res.ok) {
        onUnlocked();
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPin = async (value: string) => {
    if (mode === 'setup') {
      if (value.length < 4) {
        setErrorMsg('Enter at least 4 digits');
        setShakeKey((k) => k + 1);
        return;
      }
      if (step === 'enter') {
        setFirstPin(value);
        setDigits('');
        setStep('confirm');
        setErrorMsg(null);
        return;
      }
      if (value !== firstPin) {
        setDigits('');
        setErrorMsg('PINs did not match — re-enter');
        setShakeKey((k) => k + 1);
        return;
      }
      if (onSetupPinComplete) {
        setBusy(true);
        try {
          await onSetupPinComplete(value);
        } finally {
          setBusy(false);
        }
      }
      return;
    }

    // Unlock verification via SHA-256 salted digest
    if (!pinRecord) {
      onUnlocked();
      return;
    }
    setBusy(true);
    try {
      const valid = await verifyPinLockRecord(value, pinRecord);
      if (valid) {
        setDigits('');
        setErrorMsg(null);
        onUnlocked();
      } else {
        setDigits('');
        setErrorMsg('Incorrect PIN — SHA-256 verification failed');
        setShakeKey((k) => k + 1);
      }
    } finally {
      setBusy(false);
    }
  };

  const appendDigit = (d: string) => {
    if (busy || digits.length >= 6) return;
    const next = digits + d;
    setDigits(next);
    setErrorMsg(null);
    if (mode === 'unlock' && pinRecord && next.length === pinRecord.pinLength) {
      void handleSubmitPin(next);
    }
  };

  const backspace = () => {
    if (busy) return;
    setDigits((prev) => prev.slice(0, -1));
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#060913]/95 backdrop-blur-2xl flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="JK Sport TV Security Vault Lock"
    >
      <motion.div
        key={shakeKey}
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, x: errorMsg ? [0, -8, 8, -5, 5, 0] : 0 }}
        transition={{ duration: 0.28 }}
        className="relative w-full max-w-sm rounded-3xl border border-cyan-400/25 bg-gradient-to-b from-[#0E1832] via-[#091124] to-[#060913] p-6 shadow-[0_32px_80px_-20px_rgba(0,194,255,0.35)] flex flex-col items-center gap-5"
      >
        {mode === 'setup' && onCancelSetup && (
          <button
            type="button"
            onClick={onCancelSetup}
            aria-label="Cancel security lock setup"
            className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex flex-col items-center text-center gap-2">
          <div className="relative">
            <JkBrandLogo withFrame className="w-14 h-14" />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg">
              {biometricConfigured ? (
                <Fingerprint className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[10px] font-mono font-bold text-cyan-300 uppercase tracking-wider mt-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            <span>SHA-256 &amp; AES-256 Vault</span>
          </div>

          <h2 className="font-display text-2xl font-bold text-white mt-0.5">
            {mode === 'setup'
              ? step === 'enter'
                ? 'Set 4–6 Digit Security PIN'
                : 'Confirm Security PIN'
              : 'App Vault Locked'}
          </h2>
          <p className="text-xs text-slate-400">
            {mode === 'setup'
              ? 'Stored with salted SHA-256 verification. You can also pair Fingerprint sensor.'
              : biometricConfigured
                ? 'Use Fingerprint / Passkey or enter your Security PIN'
                : 'Enter your Security PIN to unlock JK Sport TV'}
          </p>
        </div>

        {/* PIN Dot Indicators */}
        <div className="flex items-center justify-center gap-3 py-1">
          {Array.from({ length: mode === 'setup' ? 6 : Math.max(4, targetPinLen) }).map((_, i) => {
            const filled = i < digits.length;
            const optional = mode === 'setup' && i >= 4 && !filled;
            return (
              <span
                key={i}
                className={`w-3.5 h-3.5 rounded-full transition-all ${
                  filled
                    ? 'bg-emerald-400 scale-110 shadow-[0_0_12px_rgba(0,216,96,0.75)]'
                    : optional
                      ? 'border border-dashed border-white/25'
                      : 'border border-white/30 bg-white/5'
                }`}
              />
            );
          })}
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-semibold text-rose-400 text-center -mt-2">
            {errorMsg}
          </p>
        )}

        {/* Touch Keypad */}
        <div className="grid grid-cols-3 gap-2.5 w-full max-w-[264px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              className="h-14 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 border border-white/10 text-xl font-mono font-bold text-white transition-all cursor-pointer"
            >
              {d}
            </button>
          ))}

          {mode === 'unlock' && biometricConfigured ? (
            <button
              type="button"
              onClick={() => void handleBiometricScan()}
              aria-label="Unlock with Fingerprint"
              className="h-14 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 flex items-center justify-center cursor-pointer active:scale-95"
            >
              <Fingerprint className="w-6 h-6" />
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="h-14 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 border border-white/10 text-xl font-mono font-bold text-white transition-all cursor-pointer"
          >
            0
          </button>

          <button
            type="button"
            onClick={backspace}
            aria-label="Backspace"
            className="h-14 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] active:scale-95 border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {mode === 'setup' && (
          <button
            type="button"
            disabled={digits.length < 4 || busy}
            onClick={() => void handleSubmitPin(digits)}
            className="apk-btn-emerald-3d w-full min-h-[44px] rounded-xl text-slate-950 text-sm font-extrabold cursor-pointer disabled:opacity-50"
          >
            {step === 'enter' ? 'Next' : 'Save Encrypted PIN'}
          </button>
        )}

        {mode === 'unlock' && biometricConfigured && (
          <button
            type="button"
            onClick={() => void handleBiometricScan()}
            disabled={busy}
            className="w-full min-h-[42px] rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-bold text-cyan-300 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Fingerprint className="w-4 h-4" />
            <span>{busy ? 'Verifying Sensor...' : 'Tap for Fingerprint / Passkey'}</span>
          </button>
        )}
      </motion.div>
    </div>
  );
};
