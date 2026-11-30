/**
 * Step 9 — appointment reminders.
 *
 * Runs hourly, finds booked appointments starting within the reminder window and
 * emails the patient through Resend. Delivery state is recorded in /reminders,
 * one document per appointment, so a repeated run never double-sends.
 *
 * No PHI is logged: the log line carries counts only, and failures store the
 * provider status, never the message body.
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as admin from 'firebase-admin';
import {
  REMINDER_WINDOW_HOURS,
  buildReminderEmail,
  reminderDocId,
  selectReminderCandidates,
  type ReminderAppointment,
} from './reminderRules';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const MAX_REMINDERS_PER_RUN = 200;

export const sendAppointmentReminders = onSchedule(
  {
    schedule: 'every 60 minutes',
    timeZone: 'Asia/Kolkata',
    timeoutSeconds: 540,
    memory: '256MiB',
    retryCount: 1,
  },
  async () => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn('[reminders] RESEND_API_KEY is not configured; run skipped.');
      return;
    }

    const from = process.env.REMINDER_FROM_EMAIL || 'MediVault <onboarding@resend.dev>';
    // While the sending domain is unverified, Resend only delivers to the
    // account owner's address. Set REMINDER_TEST_RECIPIENT to route demos there.
    const testRecipient = process.env.REMINDER_TEST_RECIPIENT || null;

    const db = admin.firestore();
    const now = new Date();
    const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_HOURS * 60 * 60 * 1000);

    const snap = await db
      .collection('appointments')
      .where('status', '==', 'booked')
      .where('appointmentDate', '>=', now.toISOString())
      .where('appointmentDate', '<=', windowEnd.toISOString())
      .limit(MAX_REMINDERS_PER_RUN)
      .get();

    const appointments = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<ReminderAppointment, 'id'>),
    }));
    const candidates = selectReminderCandidates(appointments, now);

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const appointment of candidates) {
      const reminderRef = db.collection('reminders').doc(reminderDocId(appointment.id));
      const existing = await reminderRef.get();
      if (existing.exists) {
        skipped++;
        continue;
      }

      const base = {
        id: reminderRef.id,
        hospitalId: appointment.hospitalId,
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        channel: 'email' as const,
        scheduledFor: now.toISOString(),
      };

      try {
        const [patientSnap, doctorSnap, hospitalSnap] = await Promise.all([
          db.collection('patients')
            .doc(`${appointment.hospitalId}__${appointment.patientId}`)
            .get(),
          db.collection('doctors').doc(appointment.doctorId).get(),
          db.collection('hospitals').doc(appointment.hospitalId).get(),
        ]);

        const recipient = testRecipient || (patientSnap.data()?.email as string | undefined);
        if (!recipient) {
          await reminderRef.set({ ...base, status: 'skipped', reason: 'patient has no email' });
          skipped++;
          continue;
        }

        const email = buildReminderEmail({
          patientName:
            (patientSnap.data()?.name as string | undefined) ||
            (patientSnap.data()?.displayName as string | undefined) ||
            'Patient',
          doctorName: (doctorSnap.data()?.name as string | undefined) || 'Your doctor',
          hospitalName: (hospitalSnap.data()?.name as string | undefined) || 'the hospital',
          appointmentNumber: appointment.appointmentNumber || appointment.id,
          appointmentDate: appointment.appointmentDate,
          timeZone: (hospitalSnap.data()?.timezone as string | undefined) || 'Asia/Kolkata',
        });

        const response = await fetch(RESEND_ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [recipient],
            subject: email.subject,
            text: email.text,
            html: email.html,
          }),
        });

        if (!response.ok) {
          throw new Error(`Resend responded with HTTP ${response.status}`);
        }

        const payload = (await response.json().catch(() => ({}))) as { id?: string };
        await reminderRef.set({
          ...base,
          status: 'sent',
          sentAt: new Date().toISOString(),
          providerMessageId: payload.id ?? null,
          attemptCount: 1,
        });
        sent++;
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Unknown delivery error';
        await reminderRef.set(
          {
            ...base,
            status: 'failed',
            lastError: reason,
            attemptCount: admin.firestore.FieldValue.increment(1),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        failed++;
      }
    }

    console.log(`[reminders] sent=${sent} failed=${failed} skipped=${skipped}`);
  }
);
