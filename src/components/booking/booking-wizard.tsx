"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertCircleIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon, Loader2Icon, PencilIcon, ShieldCheckIcon } from "lucide-react";
import type { z } from "zod";
import { BookingSummary, totals } from "@/components/booking/booking-summary";
import { DateStrip } from "@/components/booking/date-strip";
import { SlotPicker } from "@/components/booking/slot-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SALON } from "@/config/salon";
import { publicDays } from "@/lib/booking/public";
import { CATEGORY_LABEL, priceLabel, rupees } from "@/lib/format";
import type { PublicSettings } from "@/lib/settings";
import { formatDateLong, formatDuration, formatTime12, nowIST } from "@/lib/time";
import { createBookingSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

type FormValues = z.input<typeof createBookingSchema>;

const STEPS = [
  { key: "services", label: "Services" },
  { key: "when", label: "Date & time" },
  { key: "details", label: "Your details" },
  { key: "review", label: "Review" },
] as const;

const STEP_FIELDS: Record<number, (keyof FormValues)[]> = {
  0: ["serviceIds"],
  1: ["date", "time"],
  2: ["customerName", "phone", "notes"],
};

/** keep only digits; tolerate pasted "+91 98765 43210" / "098765 43210" */
function cleanPhoneInput(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  else if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}

function newKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes); // works on plain-http LAN testing too (randomUUID needs https)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const noopSubscribe = () => () => undefined;
/** salon-local "today", only available after hydration so server and client markup match */
function useTodayIST(): string {
  return useSyncExternalStore(noopSubscribe, () => nowIST().date, () => "");
}

function FieldError({ message, id }: { message?: string; id: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-destructive mt-1.5 flex items-center gap-1.5 text-sm">
      <AlertCircleIcon className="size-4 shrink-0" aria-hidden /> {message}
    </p>
  );
}

export function BookingWizard({ settings }: { settings: PublicSettings }) {
  const router = useRouter();
  const search = useSearchParams();
  const today = useTodayIST();

  const initialServices = useMemo(() => {
    const wanted = (search.get("services") ?? search.get("service") ?? "").split(",").filter(Boolean);
    return settings.services.filter((s) => wanted.includes(s.id)).map((s) => s.id);
  }, [search, settings.services]);

  const [step, setStep] = useState(0);
  const [refreshToken, setRefreshToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const keyRef = useRef<{ key: string; fingerprint: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(createBookingSchema),
    mode: "onTouched",
    defaultValues: {
      serviceIds: initialServices,
      date: "",
      time: "",
      customerName: "",
      phone: "",
      notes: "",
      consent: false,
      idempotencyKey: "pending-key-placeholder-0000",
      website: "",
    },
  });
  const { register, setValue, formState, control } = form;
  const errors = formState.errors;
  // useWatch (not watch()) so the React Compiler can memoise this component safely
  const values = useWatch({ control }) as FormValues;
  const phoneField = register("phone");

  const selected = useMemo(
    () => settings.services.filter((s) => values.serviceIds?.includes(s.id)),
    [settings.services, values.serviceIds]
  );
  const { total, duration, hasStarting } = totals(selected);

  const days = useMemo(
    () => (today ? publicDays(nowIST(), settings.rules.maxAdvanceDays, settings.hours, settings.holidays) : []),
    [today, settings.rules.maxAdvanceDays, settings.hours, settings.holidays]
  );

  const grouped = useMemo(
    () => (["hair", "beard", "spa"] as const).map((cat) => ({ cat, items: settings.services.filter((s) => s.category === cat) })).filter((g) => g.items.length),
    [settings.services]
  );

  /* --- navigation --------------------------------------------------------------- */
  const goTo = useCallback((n: number) => {
    setStep(n);
    setSubmitError(null);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  const next = async () => {
    const fields = STEP_FIELDS[step];
    const ok = fields ? await form.trigger(fields, { shouldFocus: true }) : true;
    if (!ok) {
      if (step === 0) toast.error("Please select at least one service.");
      if (step === 1) toast.error("Please choose a date and a time.");
      return;
    }
    goTo(step + 1);
  };

  /* --- selection helpers --------------------------------------------------------- */
  const toggleService = (id: string) => {
    const current = form.getValues("serviceIds");
    const nextIds = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setValue("serviceIds", nextIds, { shouldValidate: true, shouldDirty: true });
    // duration changed -> previously chosen time may no longer fit
    setValue("time", "");
  };

  const onStale = useCallback(() => {
    setValue("time", "");
    toast.info("That time is no longer available. Please pick another.");
  }, [setValue]);

  /* --- submit ------------------------------------------------------------------- */
  async function onValid(data: z.output<typeof createBookingSchema>) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    // one idempotency key per distinct booking; re-sent unchanged on network retries
    const fingerprint = JSON.stringify([data.serviceIds, data.date, data.time, data.phone, data.customerName]);
    if (!keyRef.current || keyRef.current.fingerprint !== fingerprint) keyRef.current = { key: newKey(), fingerprint };

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, idempotencyKey: keyRef.current.key }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok: true; booking: { bookingId: string }; token: string }
        | { ok: false; code: string; message: string; fieldErrors?: Record<string, string> }
        | null;

      if (res.ok && json && json.ok) {
        router.push(`/booking/success?id=${encodeURIComponent(json.booking.bookingId)}&k=${encodeURIComponent(json.token)}`);
        return; // keep the button disabled while navigating
      }

      if (json && !json.ok) {
        if (json.code === "VALIDATION" && json.fieldErrors) {
          for (const [field, message] of Object.entries(json.fieldErrors)) form.setError(field as keyof FormValues, { message });
          const first = Object.keys(json.fieldErrors)[0];
          goTo(first === "customerName" || first === "phone" || first === "notes" ? 2 : first === "date" || first === "time" ? 1 : first === "serviceIds" ? 0 : step);
        } else if (["SLOT_TAKEN", "CLOSED", "PAST", "TOO_SOON", "OUTSIDE_HOURS"].includes(json.code)) {
          keyRef.current = null;
          setValue("time", "");
          setRefreshToken((n) => n + 1);
          toast.error(json.message);
          goTo(1);
        } else {
          keyRef.current = json.code === "LIMIT" || json.code === "SELF_OVERLAP" ? null : keyRef.current;
          setSubmitError(json.message);
        }
      } else {
        setSubmitError("Something went wrong on our side. Your booking was NOT confirmed - please try again, or call us.");
      }
    } catch {
      setSubmitError("We could not reach the server. Your booking was NOT confirmed. Check your connection and press Confirm again - it is safe to retry.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function onInvalid(errs: Record<string, unknown>) {
    const names = Object.keys(errs);
    if (names.some((n) => n === "customerName" || n === "phone" || n === "notes")) goTo(2);
    else if (names.some((n) => n === "date" || n === "time")) goTo(1);
    else if (names.includes("serviceIds")) goTo(0);
    else setSubmitError("Please check your details and try again.");
  }

  const submit = () => form.handleSubmit(onValid, onInvalid)();

  const canContinue = step === 0 ? selected.length > 0 : step === 1 ? Boolean(values.date && values.time) : true;
  const onPrimary = () => (step === 3 ? submit() : next());

  return (
    <div className="container-x py-8 pb-40 sm:py-12 lg:pb-16">
      {/* progress */}
      <nav aria-label="Booking progress" className="mx-auto mb-8 max-w-3xl">
        <ol className="flex items-center gap-2">
          {STEPS.map((s, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li key={s.key} className="flex flex-1 items-center gap-2 last:flex-none">
                <button
                  type="button"
                  disabled={!done}
                  onClick={() => goTo(i)}
                  aria-current={current ? "step" : undefined}
                  className="flex items-center gap-2 disabled:cursor-default"
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                      done && "bg-primary text-primary-foreground border-primary",
                      current && "border-primary text-primary dark:text-copper-text dark:border-copper bg-card ring-4 ring-primary/15",
                      !done && !current && "border-border text-muted-foreground bg-card"
                    )}
                  >
                    {done ? <CheckIcon className="size-4" aria-hidden /> : i + 1}
                  </span>
                  <span className={cn("hidden text-sm font-medium sm:inline", current ? "text-foreground" : "text-muted-foreground")}>{s.label}</span>
                </button>
                {i < STEPS.length - 1 && <span className={cn("h-px flex-1", done ? "bg-primary" : "bg-border")} aria-hidden />}
              </li>
            );
          })}
        </ol>
        <p className="text-muted-foreground mt-3 text-center text-sm sm:hidden">
          Step {step + 1} of {STEPS.length} · {STEPS[step].label}
        </p>
      </nav>

      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1fr_22rem] lg:gap-12">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onPrimary();
          }}
          className="min-w-0"
        >
          {/* hidden honeypot: bots fill it, people never see it */}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
            </label>
          </div>

          {/* ---------------------------------------------------------------- step 1 */}
          {step === 0 && (
            <section aria-labelledby="step-title">
              <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display scroll-mt-24 text-3xl outline-none sm:text-4xl">
                What would you like today?
              </h1>
              <p className="text-muted-foreground mt-2">Select one or more services. We add up the price and time for you.</p>

              <div className="mt-8 space-y-8">
                {grouped.map(({ cat, items }) => (
                  <fieldset key={cat}>
                    <legend className="eyebrow mb-3 font-sans">{CATEGORY_LABEL[cat]}</legend>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {items.map((s) => {
                        const checked = values.serviceIds?.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={cn(
                              "has-[:focus-visible]:ring-ring/60 relative flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all has-[:focus-visible]:ring-2",
                              checked ? "border-primary bg-primary/[0.07] shadow-soft dark:border-copper dark:bg-copper/10" : "border-border bg-card hover:border-primary/40"
                            )}
                          >
                            <input type="checkbox" className="peer sr-only" checked={checked} onChange={() => toggleService(s.id)} />
                            <span
                              aria-hidden
                              className={cn(
                                "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                                checked ? "bg-primary border-primary text-primary-foreground dark:bg-copper dark:border-copper dark:text-[#1a110a]" : "border-input bg-card"
                              )}
                            >
                              {checked && <CheckIcon className="size-4" />}
                            </span>
                            <span className="flex-1">
                              <span className="block font-medium">{s.name}</span>
                              <span className="text-muted-foreground mt-0.5 block text-sm">{formatDuration(s.durationMin)}</span>
                            </span>
                            <span className="text-copper-text shrink-0 text-right font-semibold">{priceLabel(s)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
              <FieldError id="err-services" message={errors.serviceIds?.message as string | undefined} />
            </section>
          )}

          {/* ---------------------------------------------------------------- step 2 */}
          {step === 1 && (
            <section aria-labelledby="step-title">
              <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display scroll-mt-24 text-3xl outline-none sm:text-4xl">
                Pick a date & time
              </h1>
              <p className="text-muted-foreground mt-2">
                Open daily {formatTime12(settings.hours.find((h) => !h.closed)?.open ?? "09:00")} - {formatTime12(settings.hours.find((h) => !h.closed)?.close ?? "22:00")}. Closed every Tuesday.
              </p>

              <div className="mt-8">
                <h2 className="mb-3 font-sans text-base font-semibold">Date</h2>
                {today ? (
                  <DateStrip
                    days={days}
                    value={values.date}
                    today={today}
                    onChange={(d) => {
                      setValue("date", d, { shouldValidate: true });
                      setValue("time", "");
                    }}
                  />
                ) : (
                  <div className="bg-muted h-24 animate-pulse rounded-2xl" aria-hidden />
                )}
                <FieldError id="err-date" message={errors.date?.message} />
              </div>

              <div className="mt-8">
                <h2 className="mb-3 font-sans text-base font-semibold">Time</h2>
                <SlotPicker
                  date={values.date}
                  serviceIds={values.serviceIds ?? []}
                  value={values.time}
                  refreshToken={refreshToken}
                  onStale={onStale}
                  onChange={(t) => setValue("time", t, { shouldValidate: true })}
                />
                <FieldError id="err-time" message={errors.time?.message} />
                {values.time && (
                  <p className="text-muted-foreground mt-4 text-sm">
                    Your visit takes about <strong className="text-foreground">{formatDuration(duration)}</strong>.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* ---------------------------------------------------------------- step 3 */}
          {step === 2 && (
            <section aria-labelledby="step-title">
              <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display scroll-mt-24 text-3xl outline-none sm:text-4xl">
                Your details
              </h1>
              <p className="text-muted-foreground mt-2">No account needed. We only use these to manage your appointment.</p>

              <div className="mt-8 space-y-6">
                <div>
                  <Label htmlFor="customerName" className="mb-2">
                    Full name
                  </Label>
                  <Input id="customerName" autoComplete="name" placeholder="e.g. Rahul Sharma" aria-invalid={Boolean(errors.customerName)} aria-describedby={errors.customerName ? "err-name" : undefined} {...register("customerName")} />
                  <FieldError id="err-name" message={errors.customerName?.message} />
                </div>

                <div>
                  <Label htmlFor="phone" className="mb-2">
                    Mobile number
                  </Label>
                  <div className="flex">
                    <span className="border-input bg-muted text-muted-foreground flex h-11 items-center rounded-l-xl border border-r-0 px-3.5 text-base">+91</span>
                    <Input
                      id="phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      className="rounded-l-none"
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? "err-phone" : "phone-hint"}
                      {...phoneField}
                      onChange={(e) => {
                        e.target.value = cleanPhoneInput(e.target.value); // sanitise BEFORE react-hook-form reads it
                        return phoneField.onChange(e);
                      }}
                    />
                  </div>
                  {errors.phone ? <FieldError id="err-phone" message={errors.phone.message} /> : <p id="phone-hint" className="text-muted-foreground mt-1.5 text-xs">You will need this number to track your booking.</p>}
                </div>

                <div>
                  <Label htmlFor="notes" className="mb-2">
                    Notes <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <Textarea id="notes" rows={3} maxLength={300} placeholder="Anything the barber should know? e.g. preferred style" aria-invalid={Boolean(errors.notes)} {...register("notes")} />
                  <div className="mt-1 flex justify-between">
                    <FieldError id="err-notes" message={errors.notes?.message} />
                    <span className="text-muted-foreground ml-auto text-xs">{values.notes?.length ?? 0}/300</span>
                  </div>
                </div>

                {settings.customerWhatsApp && (
                  <div className="border-hairline bg-card flex items-start gap-3 rounded-2xl border p-4">
                    <Checkbox id="consent" checked={values.consent} onCheckedChange={(c) => setValue("consent", c === true)} className="mt-0.5" />
                    <Label htmlFor="consent" className="block cursor-pointer text-sm leading-relaxed font-normal">
                      <span className="font-medium">Send my booking updates on WhatsApp</span>
                      <span className="text-muted-foreground block text-xs">
                        I agree to receive messages about this booking on +91 {values.phone || "my number"} from {SALON.name}. No marketing, and you can stop any time.
                      </span>
                    </Label>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ---------------------------------------------------------------- step 4 */}
          {step === 3 && (
            <section aria-labelledby="step-title">
              <h1 id="step-title" ref={headingRef} tabIndex={-1} className="display scroll-mt-24 text-3xl outline-none sm:text-4xl">
                Review & confirm
              </h1>
              <p className="text-muted-foreground mt-2">Check everything below, then confirm. You will pay at the salon.</p>

              <div className="card-surface mt-8 divide-y divide-[color:var(--hairline)]">
                <ReviewRow label="Services" onEdit={() => goTo(0)}>
                  <ul className="space-y-1">
                    {selected.map((s) => (
                      <li key={s.id} className="flex justify-between gap-3">
                        <span>{s.name}</span>
                        <span className="font-medium">{priceLabel(s)}</span>
                      </li>
                    ))}
                  </ul>
                </ReviewRow>
                <ReviewRow label="Date & time" onEdit={() => goTo(1)}>
                  <p className="font-medium">{values.date && formatDateLong(values.date)}</p>
                  <p className="text-muted-foreground">
                    {values.time && formatTime12(values.time)} · about {formatDuration(duration)}
                  </p>
                </ReviewRow>
                <ReviewRow label="Your details" onEdit={() => goTo(2)}>
                  <p className="font-medium">{values.customerName}</p>
                  <p className="text-muted-foreground">+91 {values.phone}</p>
                  {values.notes && <p className="text-muted-foreground mt-1 italic">&ldquo;{values.notes}&rdquo;</p>}
                  {settings.customerWhatsApp && <p className="text-muted-foreground mt-1 text-xs">WhatsApp updates: {values.consent ? "Yes" : "No"}</p>}
                </ReviewRow>
                <div className="flex items-end justify-between p-5">
                  <div>
                    <p className="text-muted-foreground text-xs">Total to pay at salon{hasStarting ? " (starting)" : ""}</p>
                    <p className="display text-4xl leading-none">
                      {hasStarting ? "from " : ""}
                      {rupees(total)}
                    </p>
                  </div>
                  <p className="text-muted-foreground max-w-[10rem] text-right text-xs">Cash or UPI. A barber is assigned automatically.</p>
                </div>
              </div>

              <p className="text-muted-foreground mt-4 flex items-start gap-2 text-xs">
                <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  By confirming you agree to our <Link href="/privacy" className="underline underline-offset-2" target="_blank">Privacy Policy</Link>. Your details are used only to manage this appointment.
                </span>
              </p>

              {submitError && (
                <div role="alert" className="border-destructive/30 bg-destructive/10 mt-5 flex items-start gap-3 rounded-2xl border p-4 text-sm">
                  <AlertCircleIcon className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />
                  <div>
                    <p className="font-medium">We couldn&apos;t complete your booking</p>
                    <p className="text-muted-foreground mt-1">{submitError}</p>
                    <p className="text-muted-foreground mt-2">
                      Need help? Call <a className="underline" href={`tel:${SALON.phoneE164}`}>{SALON.phoneDisplay}</a>.
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* desktop nav buttons */}
          <div className="mt-10 hidden items-center gap-3 lg:flex">
            {step > 0 && (
              <Button type="button" variant="outline" size="lg" onClick={() => goTo(step - 1)} disabled={submitting}>
                <ArrowLeftIcon aria-hidden /> Back
              </Button>
            )}
          </div>
        </form>

        {/* ------------------------------------------------------------ sidebar */}
        <aside className="hidden lg:block">
          <div className="card-surface sticky top-24 p-6">
            <h2 className="display mb-4 text-2xl">Your booking</h2>
            <BookingSummary services={selected} date={values.date} time={values.time} />
            <div className="mt-6">
              <PrimaryButton step={step} submitting={submitting} disabled={step < 2 && !canContinue} onClick={onPrimary} />
              {step > 0 && (
                <Button type="button" variant="ghost" className="mt-2 w-full" onClick={() => goTo(step - 1)} disabled={submitting}>
                  <ArrowLeftIcon aria-hidden /> Back
                </Button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* mobile sticky bar */}
      <div className="bg-background/95 border-hairline pb-safe fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-md lg:hidden">
        <div className="container-x py-3">
          <div className="mb-2.5 flex items-center justify-between text-sm">
            <p>
              {selected.length > 0 ? (
                <>
                  <span className="font-semibold">
                    {selected.length} service{selected.length > 1 ? "s" : ""}
                  </span>
                  <span className="text-muted-foreground"> · {formatDuration(duration)}</span>
                </>
              ) : (
                <span className="text-muted-foreground">Select a service to begin</span>
              )}
            </p>
            <p className="display text-2xl leading-none">
              {hasStarting ? "from " : ""}
              {rupees(total)}
            </p>
          </div>
          <div className="flex gap-2.5">
            {step > 0 && (
              <Button type="button" variant="outline" size="lg" className="h-14 shrink-0 px-5" onClick={() => goTo(step - 1)} disabled={submitting} aria-label="Back">
                <ArrowLeftIcon aria-hidden />
              </Button>
            )}
            <PrimaryButton className="flex-1" step={step} submitting={submitting} disabled={step < 2 && !canContinue} onClick={onPrimary} />
          </div>
        </div>
      </div>
    </div>
  );
}

function PrimaryButton({ step, submitting, disabled, onClick, className }: { step: number; submitting: boolean; disabled: boolean; onClick: () => void; className?: string }) {
  return (
    <Button type="button" size="lg" className={cn("h-14 w-full text-base", className)} onClick={onClick} disabled={submitting || disabled} aria-busy={submitting}>
      {submitting ? (
        <>
          <Loader2Icon className="animate-spin" aria-hidden /> Confirming...
        </>
      ) : step === 3 ? (
        <>
          <CheckIcon aria-hidden /> Confirm Booking
        </>
      ) : (
        <>
          Continue <ArrowRightIcon aria-hidden />
        </>
      )}
    </Button>
  );
}

function ReviewRow({ label, onEdit, children }: { label: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 p-5">
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wider uppercase">{label}</p>
        <div className="text-sm">{children}</div>
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${label}`}>
        <PencilIcon aria-hidden /> Edit
      </Button>
    </div>
  );
}
