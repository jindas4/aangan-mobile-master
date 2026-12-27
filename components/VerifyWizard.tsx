import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { Colors, Fonts, Radius } from "@/constants/Colors";
import { api, UserOut, VerificationStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/Button";

export function VerifyWizard() {
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const s = await api<VerificationStatus>("/api/me/account/verification");
      setStatus(s);
    } catch {}
  }, []);

  useEffect(() => {
    fetchStatus().finally(() => setLoading(false));
  }, [fetchStatus]);

  const handleStepDone = () => {
    setExpanded(null);
    fetchStatus();
  };

  if (loading) {
    return <ActivityIndicator style={{ marginTop: 32 }} color={Colors.terra} />;
  }
  if (!status) return null;

  const doneCount = status.steps.filter((s) => s.done).length;

  return (
    <View>
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${status.steps.length ? (doneCount / status.steps.length) * 100 : 0}%` },
            ]}
          />
        </View>
        <Text style={styles.progressLabel}>
          {doneCount} of {status.steps.length} complete
        </Text>
      </View>

      {status.steps.map((step) => {
        // PAN verified before we kept its holder type: one more entry switches on the ₹5 lakh TDS exemption.
        const confirmPan = step.key === "pan" && step.done && step.status === "confirm";
        return (
        <View key={step.key} style={styles.stepCard}>
          <TouchableOpacity
            style={styles.stepHeader}
            activeOpacity={0.75}
            disabled={step.done && !confirmPan}
            onPress={() => setExpanded(expanded === step.key ? null : step.key)}
          >
            <Ionicons
              name={step.done ? "checkmark-circle" : "ellipse-outline"}
              size={24}
              color={step.done ? Colors.success : Colors.charcoal3}
            />
            <View style={styles.stepInfo}>
              <Text style={styles.stepLabel}>{step.label}</Text>
              <Text style={styles.stepHint}>
                {confirmPan
                  ? "Enter your PAN once more. Individuals and HUFs pay no TDS while their earnings through Aangan Stay this tax year are ₹5 lakh or less."
                  : step.done ? (step.detail || "Completed") : step.hint}
              </Text>
            </View>
            {confirmPan && (
              <View style={styles.requiredBadge}>
                <Text style={styles.requiredText}>Confirm PAN</Text>
              </View>
            )}
            {(step.required || step.key === "pan" || step.key === "payout") && !step.done && (
              <View style={styles.requiredBadge}>
                <Text style={styles.requiredText}>{step.required ? "Required" : "For payouts"}</Text>
              </View>
            )}
            {(!step.done || confirmPan) && (
              <Ionicons
                name={expanded === step.key ? "chevron-up" : "chevron-down"}
                size={18}
                color={Colors.charcoal3}
              />
            )}
          </TouchableOpacity>

          {step.key === "payout" && step.done && expanded !== "payout" && (
            <TouchableOpacity
              style={styles.changeRow}
              onPress={() =>
                Alert.alert(
                  "Change payout account?",
                  "Future earnings will go to the new account. We'll send a code to your verified phone or email to confirm it's you.",
                  [{ text: "Cancel", style: "cancel" }, { text: "Continue", onPress: () => setExpanded("payout") }],
                )
              }
            >
              <Ionicons name="swap-horizontal" size={14} color={Colors.charcoal2} />
              <Text style={styles.linkText}>Change payout account</Text>
            </TouchableOpacity>
          )}

          {step.key === "payout" && step.status === "pending" && (
            <View style={styles.pendingBanner}>
              <Ionicons name="time-outline" size={14} color={Colors.terra} />
              <Text style={styles.pendingText}>Saved. Our team is confirming the name on this account — usually within a working day. Nothing more to do.</Text>
            </View>
          )}

          {expanded === step.key && (!step.done || step.key === "payout" || confirmPan) && (
            <View style={styles.stepForm}>
              {step.key === "phone" && <PhoneStepForm onDone={handleStepDone} />}
              {step.key === "email" && <EmailStepForm onDone={handleStepDone} />}
              {step.key === "aadhaar" && <AadhaarStepForm onDone={handleStepDone} />}
              {step.key === "pan" && <PanStepForm onDone={handleStepDone} checking={step.label === "Verify PAN"} />}
              {step.key === "payout" && <PayoutStepForm onDone={handleStepDone} change={step.done} />}
            </View>
          )}
        </View>
        );
      })}

      {!status.eligible ? (
        <View style={styles.warningBox}>
          <Ionicons name="warning-outline" size={18} color={Colors.terra} />
          <Text style={styles.warningText}>Complete all required steps to continue.</Text>
        </View>
      ) : (
        <View style={styles.successBox}>
          <Ionicons name="shield-checkmark" size={18} color={Colors.success} />
          <Text style={styles.successText}>You're all set — every required step is complete.</Text>
        </View>
      )}
    </View>
  );
}

// ── One step on its own screen (the host's step-by-step flow, app/host/verify.tsx) ─
export type VerifyStep = VerificationStatus["steps"][number];

export function StepBody({ step, onDone }: { step: VerifyStep; onDone: () => void }) {
  const user = useAuth((s) => s.user);
  const [changing, setChanging] = useState(false);
  useEffect(() => { setChanging(false); }, [step.key, step.done, step.status]);

  const pendingPayout = step.key === "payout" && step.status === "pending";
  const rejectedPayout = step.key === "payout" && step.status === "rejected";
  const confirmPan = step.key === "pan" && step.done && step.status === "confirm";
  const showForm = !step.done || rejectedPayout || confirmPan || changing;

  if (!showForm) {
    const what = step.key === "phone" ? user?.phone : step.key === "email" ? user?.email : step.detail;
    return (
      <View style={[styles.doneCard, pendingPayout && styles.doneCardPending]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Ionicons name={pendingPayout ? "time" : "checkmark-circle"} size={30} color={pendingPayout ? Colors.terra : Colors.success} />
          <View style={{ flex: 1 }}>
            <Text style={styles.stepLabel}>{pendingPayout ? "Saved, pending review" : "Done"}</Text>
            {!!what && <Text style={styles.stepHint}>{what}</Text>}
          </View>
        </View>
        {pendingPayout && (
          <Text style={[styles.stepHint, { marginTop: 10 }]}>
            We couldn't automatically confirm the name on this account, so our team will check it, usually within a working
            day. Nothing more to do; earnings are paid out once it's confirmed.
          </Text>
        )}
        {step.key === "payout" && (
          <TouchableOpacity
            style={[styles.changeRow, { paddingHorizontal: 0, paddingTop: 12, paddingBottom: 0 }]}
            onPress={() => Alert.alert(
              "Change payout account?",
              "Future earnings will go to the new account. We'll send a code to your verified phone or email to confirm it's you.",
              [{ text: "Cancel", style: "cancel" }, { text: "Continue", onPress: () => setChanging(true) }],
            )}
          >
            <Ionicons name="swap-horizontal" size={14} color={Colors.charcoal2} />
            <Text style={styles.linkText}>Use a different account</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View>
      {rejectedPayout && (
        <View style={styles.warningBox}>
          <Ionicons name="warning-outline" size={18} color={Colors.terra} />
          <Text style={styles.warningText}>We couldn't confirm this payout account. Please add it again or use another one.</Text>
        </View>
      )}
      {confirmPan && (
        <Text style={[styles.stepHint, { marginBottom: 10 }]}>
          Enter your PAN once more. Individuals and HUFs pay no TDS while their earnings through Aangan Stay this tax year are ₹5 lakh or less.
        </Text>
      )}
      <Text style={[styles.stepHint, { marginBottom: 14 }]}>{step.hint}</Text>
      {step.key === "phone" && <PhoneStepForm onDone={onDone} />}
      {step.key === "email" && <EmailStepForm onDone={onDone} />}
      {step.key === "aadhaar" && <AadhaarStepForm onDone={onDone} />}
      {step.key === "pan" && <PanStepForm onDone={onDone} checking={step.label === "Verify PAN"} />}
      {step.key === "payout" && <PayoutStepForm change={step.done} onDone={() => { setChanging(false); onDone(); }} />}
    </View>
  );
}

function PhoneStepForm({ onDone }: { onDone: () => void }) {
  // Adds the number to THIS account. (The login endpoints would sign in to
  // whichever account owns the number, or create a new one for it.)
  const { user, refresh } = useAuth();
  const [stage, setStage] = useState<"identifier" | "code">("identifier");
  const [phone, setPhone] = useState(user?.phone?.replace(/\D/g, "").slice(-10) || "");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const digits = phone.replace(/\D/g, "");
  const validPhone = digits.length === 10;

  const send = async () => {
    if (!validPhone) return;
    setBusy(true);
    setErr(null);
    try {
      const dev = (await api<{ ok: boolean; dev_code?: string }>("/api/auth/phone/add/request",
        { method: "POST", body: { phone: digits } })).dev_code;
      if (dev) setDevCode(dev);
      setStage("code");
    } catch (e: any) {
      setErr(e.message || "Could not send code");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (code.length < 4) return;
    setBusy(true);
    setErr(null);
    try {
      await api("/api/auth/phone/add/verify", { method: "POST", body: { phone: digits, code } });
      await refresh();
      onDone();
    } catch (e: any) {
      setErr(e.message || "Invalid code");
    } finally {
      setBusy(false);
    }
  };

  return stage === "identifier" ? (
    <View>
      <TextInput
        value={phone}
        onChangeText={setPhone}
        keyboardType="number-pad"
        placeholder="98765 43210"
        placeholderTextColor={Colors.charcoal3}
        style={styles.formInput}
      />
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Sending…" : "Send code"} onPress={send} disabled={!validPhone || busy} loading={busy} full style={{ marginTop: 12 }} />
    </View>
  ) : (
    <View>
      <TextInput
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        placeholder="Enter code"
        placeholderTextColor={Colors.charcoal3}
        textContentType="oneTimeCode"
        style={styles.formInput}
      />
      {devCode && <Text style={styles.devCode}>Dev code: {devCode}</Text>}
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Verifying…" : "Verify"} onPress={verify} disabled={code.length < 4 || busy} loading={busy} full style={{ marginTop: 12 }} />
    </View>
  );
}

// Attaches the email to the signed-in account. Deliberately not the email-OTP
// *login* endpoints: those would swap the session to whichever account owns
// the address. An address owned by another account is refused (409).
function EmailStepForm({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const [stage, setStage] = useState<"identifier" | "code">("identifier");
  const [email, setEmail] = useState(user?.email || "");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const normEmail = email.trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail);

  const send = async () => {
    if (!validEmail) return;
    setBusy(true);
    setErr(null);
    setNotice(null);
    try {
      const res = await api<{ ok: boolean; dev_code?: string | null }>("/api/auth/email/add/request", {
        method: "POST",
        body: { email: normEmail },
      });
      setDevCode(res.dev_code || null);
      if (stage === "code") setNotice("We sent a new code.");
      setStage("code");
    } catch (e: any) {
      setErr(e.message || "Could not send code");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (code.length < 4) return;
    setBusy(true);
    setErr(null);
    setNotice(null);
    try {
      const me = await api<UserOut>("/api/auth/email/add/verify", {
        method: "POST",
        body: { email: normEmail, code },
      });
      useAuth.setState({ user: me });
      onDone();
    } catch (e: any) {
      setErr(e.message || "Invalid code");
    } finally {
      setBusy(false);
    }
  };

  return stage === "identifier" ? (
    <View>
      <TextInput
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="you@example.com"
        placeholderTextColor={Colors.charcoal3}
        style={styles.formInput}
      />
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Sending…" : "Send code"} onPress={send} disabled={!validEmail || busy} loading={busy} full style={{ marginTop: 12 }} />
    </View>
  ) : (
    <View>
      <Text style={styles.sentTo}>
        We sent a 6-digit code to <Text style={{ fontWeight: "800" }}>{normEmail}</Text>
      </Text>
      <TextInput
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
        onSubmitEditing={verify}
        keyboardType="number-pad"
        placeholder="6-digit code"
        placeholderTextColor={Colors.charcoal3}
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        accessibilityLabel="6-digit code"
        autoFocus
        style={[styles.formInput, { textAlign: "center", letterSpacing: 4 }]}
      />
      {devCode && <Text style={styles.devCode}>Dev code: {devCode}</Text>}
      {notice && <Text style={styles.devCode}>{notice}</Text>}
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Confirming…" : "Confirm email"} onPress={verify} disabled={code.length < 4 || busy} loading={busy} full style={{ marginTop: 12 }} />
      <View style={styles.linksRow}>
        <TouchableOpacity onPress={send} disabled={busy}>
          <Text style={styles.linkText}>Resend code</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => { setStage("identifier"); setCode(""); setErr(null); setNotice(null); }}>
          <Text style={styles.linkText}>Change email</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// The server says which method this deployment uses: DigiLocker (the host
// approves sharing on DigiLocker's own page) or the older Aadhaar-number OTP.
function AadhaarStepForm({ onDone }: { onDone: () => void }) {
  const [method, setMethod] = useState<"digilocker" | "otp" | null>(null);
  useEffect(() => {
    api<{ aadhaar_method?: string }>("/api/kyc")
      .then((k) => setMethod(k.aadhaar_method === "digilocker" ? "digilocker" : "otp"))
      .catch(() => setMethod("otp"));
  }, []);
  if (!method) return <ActivityIndicator color={Colors.terra} />;
  return method === "digilocker" ? <DigilockerStepForm onDone={onDone} /> : <AadhaarOtpStepForm onDone={onDone} />;
}

const DIGILOCKER_RETURN = "aangan://digilocker-done";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function DigilockerStepForm({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  // Ask the server (which asks Cashfree) how it went. After consent the
  // document can take a few seconds to arrive, so try a few times.
  const check = async (attempts: number) => {
    for (let i = 0; i < attempts; i++) {
      const r = await api<{ digilocker_status: string; message: string }>("/api/kyc/digilocker/complete", {
        method: "POST",
      });
      if (r.digilocker_status === "VERIFIED") return onDone();
      if (r.digilocker_status !== "PENDING") {
        setStarted(false);
        return setErr(r.message);
      }
      if (i < attempts - 1) await wait(3000);
    }
    setErr("Not finished yet. Complete the steps in DigiLocker, then tap “I’ve finished”.");
  };

  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ url: string | null; already_verified?: boolean }>("/api/kyc/digilocker/start", { method: "POST", body: { client: "app" } });
      if (!r.url) return onDone();   // an earlier DigiLocker attempt had already finished
      setStarted(true);
      // Closes by itself when DigiLocker hands back to the app; the result
      // comes from the server either way, never from the browser.
      await WebBrowser.openAuthSessionAsync(r.url, DIGILOCKER_RETURN);
      await check(5);
    } catch (e: any) {
      setErr(e.message || "Could not open DigiLocker. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const recheck = async () => {
    setBusy(true);
    setErr(null);
    try {
      await check(1);
    } catch (e: any) {
      setErr(e.message || "Could not check. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Text style={styles.stepHint}>
        DigiLocker is the Government of India's document wallet. Sign in there with your Aadhaar or mobile number,
        enter the OTP they send, and tap Allow. You never type your Aadhaar number into Aangan Stay, and we keep only
        its last 4 digits. If the mobile number matches your account, your phone is verified too.
      </Text>
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Please wait…" : started ? "Open DigiLocker again" : "Verify with DigiLocker"} onPress={start} disabled={busy} loading={busy} full style={{ marginTop: 12 }} />
      {started && !busy && (
        <Button title="I’ve finished — check now" onPress={recheck} variant="ghost" full style={{ marginTop: 8 }} />
      )}
    </View>
  );
}

function AadhaarOtpStepForm({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState<"identifier" | "code">("identifier");
  const [aadhaar, setAadhaar] = useState("");
  const [txnId, setTxnId] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const digits = aadhaar.replace(/\D/g, "");
  const valid = digits.length === 12;

  const send = async () => {
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await api<{ txn_id: string; dev_otp?: string | null }>("/api/kyc/aadhaar/start", {
        method: "POST",
        body: { aadhaar: digits },
      });
      setTxnId(res.txn_id);
      if (res.dev_otp) setDevOtp(res.dev_otp);
      setStage("code");
    } catch (e: any) {
      setErr(e.message || "Could not send OTP");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (otp.length < 4) return;
    setBusy(true);
    setErr(null);
    try {
      await api("/api/kyc/aadhaar/verify", { method: "POST", body: { txn_id: txnId, otp } });
      onDone();
    } catch (e: any) {
      setErr(e.message || "Invalid OTP");
    } finally {
      setBusy(false);
    }
  };

  return stage === "identifier" ? (
    <View>
      <TextInput
        value={aadhaar}
        onChangeText={(t) => setAadhaar(t.replace(/\D/g, "").slice(0, 12))}
        keyboardType="number-pad"
        placeholder="12-digit Aadhaar number"
        placeholderTextColor={Colors.charcoal3}
        style={styles.formInput}
      />
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Sending…" : "Send OTP"} onPress={send} disabled={!valid || busy} loading={busy} full style={{ marginTop: 12 }} />
    </View>
  ) : (
    <View>
      <TextInput
        value={otp}
        onChangeText={(t) => setOtp(t.replace(/\D/g, "").slice(0, 8))}
        keyboardType="number-pad"
        placeholder="Enter OTP"
        placeholderTextColor={Colors.charcoal3}
        style={styles.formInput}
      />
      {devOtp && <Text style={styles.devCode}>Dev OTP: {devOtp}</Text>}
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? "Verifying…" : "Verify"} onPress={verify} disabled={otp.length < 4 || busy} loading={busy} full style={{ marginTop: 12 }} />
    </View>
  );
}

// checking: false while the automatic PAN check is switched off (Cashfree's
// PAN API is down) — the PAN is then saved for the records without a check.
function PanStepForm({ onDone, checking = true }: { onDone: () => void; checking?: boolean }) {
  const { user } = useAuth();
  const [pan, setPan] = useState("");
  const [name, setName] = useState(user?.name || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const validPan = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.trim());

  const submit = async () => {
    if (!validPan || !name.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await api("/api/kyc/pan", { method: "POST", body: { pan: pan.trim(), name: name.trim() } });
      onDone();
    } catch (e: any) {
      setErr(e.message || (checking ? "Could not verify PAN" : "Could not save PAN"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <TextInput
        value={pan}
        onChangeText={(t) => setPan(t.toUpperCase().slice(0, 10))}
        autoCapitalize="characters"
        placeholder="AAAAA9999A"
        placeholderTextColor={Colors.charcoal3}
        style={styles.formInput}
      />
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Full name, as on Aadhaar or PAN"
        placeholderTextColor={Colors.charcoal3}
        style={[styles.formInput, { marginTop: 10 }]}
      />
      <Text style={[styles.stepHint, { marginTop: 8 }]}>
        {checking
          ? "Enter your full name as the Income Tax Department has it, including your surname. It's usually the name on your Aadhaar, even if your PAN card shows a shorter one. We check it with the Department's records and keep only the last 4 characters and the kind of holder (individual, company…), which decides TDS. Payouts start once your PAN is verified."
          : "Enter your full name as it appears on your PAN card. We keep your PAN securely for tax records; the kind of holder (individual, company…) decides TDS. Our team may check it against your documents."}
      </Text>
      {err && <Text style={styles.formError}>{err}</Text>}
      <Button title={busy ? (checking ? "Verifying…" : "Saving…") : (checking ? "Verify PAN" : "Save PAN")} onPress={submit} disabled={!validPan || !name.trim() || busy} loading={busy} full style={{ marginTop: 12 }} />
    </View>
  );
}

function PayoutStepForm({ onDone, change = false }: { onDone: () => void; change?: boolean }) {
  const [tab, setTab] = useState<"upi" | "bank">("upi");
  const [vpa, setVpa] = useState("");
  const [account, setAccount] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Changing a method already on file needs a one-time code (verified phone, else email).
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);

  const sendCode = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ masked: string; dev_code?: string | null }>("/api/kyc/payout/change-code", { method: "POST" });
      setSentTo(r.masked);
      setDevCode(r.dev_code || null);
    } catch (e: any) {
      setErr(e.message || "Could not send the code");
    } finally {
      setBusy(false);
    }
  };

  const validVpa = /^[\w.\-]+@[\w.\-]+$/.test(vpa.trim());
  const validIfsc = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim());
  const valid = tab === "upi" ? validVpa : account.trim().length >= 6 && validIfsc && name.trim().length >= 2;

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    setErr(null);
    const otp = change ? { code: code.trim() } : {};
    try {
      if (tab === "upi") {
        await api("/api/kyc/upi", { method: "POST", body: { vpa: vpa.trim(), ...otp } });
      } else {
        await api("/api/kyc/bank", {
          method: "POST",
          body: { account: account.trim(), ifsc: ifsc.trim(), name: name.trim(), ...otp },
        });
      }
      onDone();
    } catch (e: any) {
      setErr(e.message || "Could not save payout method");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <View style={styles.payoutTabs}>
        <TouchableOpacity style={[styles.payoutTab, tab === "upi" && styles.payoutTabActive]} onPress={() => setTab("upi")}>
          <Text style={[styles.payoutTabText, tab === "upi" && styles.payoutTabTextActive]}>UPI</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.payoutTab, tab === "bank" && styles.payoutTabActive]} onPress={() => setTab("bank")}>
          <Text style={[styles.payoutTabText, tab === "bank" && styles.payoutTabTextActive]}>Bank account</Text>
        </TouchableOpacity>
      </View>

      {tab === "upi" ? (
        <>
        <TextInput
          value={vpa}
          onChangeText={setVpa}
          autoCapitalize="none"
          placeholder="yourname@upi"
          placeholderTextColor={Colors.charcoal3}
          style={styles.formInput}
        />
        <Text style={[styles.stepHint, { marginTop: 6, marginBottom: 6 }]}>
          When you save, we send ₹1 to this UPI ID to confirm the bank account behind it is in your name. The ₹1 is yours to keep.
        </Text>
        </>
      ) : (
        <>
          <TextInput
            value={account}
            onChangeText={setAccount}
            keyboardType="number-pad"
            placeholder="Account number"
            placeholderTextColor={Colors.charcoal3}
            style={styles.formInput}
          />
          <TextInput
            value={ifsc}
            onChangeText={(t) => setIfsc(t.toUpperCase())}
            autoCapitalize="characters"
            placeholder="IFSC (e.g. HDFC0001234)"
            placeholderTextColor={Colors.charcoal3}
            style={[styles.formInput, { marginTop: 10 }]}
          />
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Account holder name"
            placeholderTextColor={Colors.charcoal3}
            style={[styles.formInput, { marginTop: 10 }]}
          />
        </>
      )}
      {change && sentTo && (
        <>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            placeholder="6-digit code"
            placeholderTextColor={Colors.charcoal3}
            style={[styles.formInput, { marginTop: 10 }]}
          />
          <Text style={styles.devCode}>Code sent to {sentTo}.</Text>
          {devCode && <Text style={styles.devCode}>Dev code: {devCode}</Text>}
        </>
      )}
      {err && <Text style={styles.formError}>{err}</Text>}
      {change && !sentTo ? (
        <>
          <Button title={busy ? "Sending…" : "Send code to confirm"} onPress={sendCode} disabled={!valid || busy} loading={busy} full style={{ marginTop: 12 }} />
          <Text style={styles.devCode}>
            For your security, changing where earnings are paid needs a one-time code sent to your verified phone or email.
          </Text>
        </>
      ) : (
        <Button
          title={busy ? "Saving…" : change ? "Confirm change" : "Save payout method"}
          onPress={submit}
          disabled={!valid || busy || (change && code.length < 4)}
          loading={busy}
          full
          style={{ marginTop: 12 }}
        />
      )}
      {change && sentTo && (
        <View style={styles.linksRow}>
          <TouchableOpacity onPress={sendCode} disabled={busy}>
            <Text style={styles.linkText}>Resend code</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  doneCard: { borderWidth: 1, borderColor: "#BBF7D0", backgroundColor: "#F0FDF4", borderRadius: Radius.lg, padding: 16 },
  doneCardPending: { borderColor: Colors.terraSoft, backgroundColor: Colors.terraTint },
  progressRow: {
    marginBottom: 16,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.edge,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.terra,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.charcoal2,
    marginTop: 6,
  },
  stepCard: {
    marginBottom: 12,
    backgroundColor: Colors.paper,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.edge,
    overflow: "hidden",
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 14,
  },
  stepInfo: { flex: 1 },
  stepLabel: { fontSize: 15, fontWeight: "700", color: Colors.charcoal },
  stepHint: { fontSize: 12, color: Colors.charcoal2, marginTop: 2 },
  requiredBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: Colors.warmBg,
  },
  requiredText: { fontSize: 10, fontWeight: "800", color: Colors.terra, textTransform: "uppercase" },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  pendingText: { fontSize: 12, color: Colors.terra, fontWeight: "600", flex: 1 },
  changeRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingBottom: 12 },
  stepForm: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.edge,
    paddingTop: 16,
  },
  formInput: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.edge,
    backgroundColor: Colors.cream,
    fontSize: 14,
    fontWeight: "600",
    color: Colors.charcoal,
  },
  formError: {
    fontSize: 12,
    color: Colors.error,
    marginTop: 8,
    fontWeight: "600",
  },
  devCode: {
    fontSize: 12,
    color: Colors.charcoal3,
    marginTop: 8,
  },
  sentTo: {
    fontSize: 12.5,
    color: Colors.charcoal2,
    marginBottom: 10,
  },
  linksRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  linkText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.charcoal2,
    textDecorationLine: "underline",
  },
  payoutTabs: {
    flexDirection: "row",
    marginBottom: 10,
    padding: 4,
    borderRadius: Radius.md,
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: Colors.edge,
  },
  payoutTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  payoutTabActive: {
    backgroundColor: Colors.paper,
  },
  payoutTabText: { fontSize: 12, fontWeight: "800", color: Colors.charcoal3 },
  payoutTabTextActive: { color: Colors.charcoal },
  warningBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    marginTop: 8,
    backgroundColor: Colors.warmBg,
    borderRadius: Radius.md,
  },
  warningText: { fontSize: 13, color: Colors.terra, flex: 1, fontWeight: "600" },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    marginTop: 8,
    backgroundColor: "#dcfce7",
    borderRadius: Radius.md,
  },
  successText: { fontSize: 13, color: Colors.success, flex: 1, fontWeight: "600" },
});
