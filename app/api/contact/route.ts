import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';

const contactSchema = z.object({
  type: z.enum(['contacto', 'quote']).optional().default('contacto'),
  name: z.string().trim().min(2, 'El nombre es obligatorio.').max(120),
  email: z.string().trim().email('Ingresá un correo electrónico válido.').max(180),
  message: z.string().trim().max(4000).optional().nullable(),
  projectType: z.string().trim().max(120).optional().nullable(),
  budget: z.string().trim().max(120).optional().nullable(),
  timeline: z.string().trim().max(120).optional().nullable(),
  features: z.string().trim().max(4000).optional().nullable(),
});

// Rate limiter simple por IP (5 envíos cada 10 minutos)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const ipBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipBuckets.get(ip) ?? []).filter((ts) => ts > now - RATE_WINDOW_MS);
  if (timestamps.length >= MAX_REQUESTS) {
    ipBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipBuckets.set(ip, timestamps);
  return false;
}

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '-')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : request.headers.get('x-real-ip') || 'unknown';

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Demasiadas consultas en poco tiempo. Intentá nuevamente en unos minutos.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = contactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos de contacto inválidos.' },
        { status: 400 }
      );
    }

    const { name, email, message, projectType, budget, timeline, features, type } = parsed.data;

    const newSubmission = {
      id: Math.random().toString(36).substring(2, 9),
      type,
      name,
      email,
      message: message || null,
      projectType: projectType || null,
      budget: budget || null,
      timeline: timeline || null,
      features: features || null,
      createdAt: new Date().toISOString(),
    };

    // 1. Guardar localmente solo si el filesystem es escribible (evita crash EROFS en Vercel)
    if (!process.env.VERCEL) {
      try {
        const filePath = path.join(process.cwd(), 'submissions.json');
        let submissions = [];
        try {
          const fileData = await fs.readFile(filePath, 'utf-8');
          submissions = JSON.parse(fileData);
        } catch {
          // Archivo inexistente o vacío
        }
        submissions.push(newSubmission);
        await fs.writeFile(filePath, JSON.stringify(submissions, null, 2), 'utf-8');
      } catch (fsErr) {
        console.warn('[CONTACT_API] Persistencia local omitida:', fsErr);
      }
    }

    // 2. Enviar email vía Resend si RESEND_API_KEY está configurado
    const resendApiKey = process.env.RESEND_API_KEY;
    const recipientEmail = process.env.CONTACT_RECIPIENT_EMAIL || 'joaquin.apesteguia.tech@gmail.com';
    let emailSent = false;
    let emailError = null;

    if (resendApiKey) {
      try {
        const isQuote = type === 'quote';
        const subject = isQuote
          ? `📋 Nueva Cotización de ${name}`
          : `✉️ Nueva Consulta de ${name}`;

        const emailContent = `
          <div style="font-family: sans-serif; padding: 20px; color: #1f2937; max-width: 600px; border: 1px solid #e5e7eb; border-radius: 8px;">
            <h2 style="color: #4f46e5; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; margin-bottom: 20px;">
              ${isQuote ? 'Nueva Cotización de Proyecto' : 'Nueva Consulta General'}
            </h2>
            <table style="width: 100%; border-collapse: collapse;">
              <tr style="background-color: #f9fafb;">
                <td style="padding: 10px; font-weight: bold; width: 180px;">Nombre:</td>
                <td style="padding: 10px;">${escapeHtml(name)}</td>
              </tr>
              <tr>
                <td style="padding: 10px; font-weight: bold;">Email:</td>
                <td style="padding: 10px;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td>
              </tr>
              ${isQuote ? `
                <tr style="background-color: #f9fafb;">
                  <td style="padding: 10px; font-weight: bold;">Tipo de Proyecto:</td>
                  <td style="padding: 10px;">${escapeHtml(projectType)}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; font-weight: bold;">Presupuesto Estimado:</td>
                  <td style="padding: 10px;">${escapeHtml(budget)}</td>
                </tr>
                <tr style="background-color: #f9fafb;">
                  <td style="padding: 10px; font-weight: bold;">Plazo de Entrega:</td>
                  <td style="padding: 10px;">${escapeHtml(timeline)}</td>
                </tr>
                <tr>
                  <td style="padding: 10px; font-weight: bold; vertical-align: top;">Funcionalidades/Detalles:</td>
                  <td style="padding: 10px; white-space: pre-line;">${escapeHtml(features)}</td>
                </tr>
              ` : `
                <tr style="background-color: #f9fafb; vertical-align: top;">
                  <td style="padding: 10px; font-weight: bold;">Mensaje:</td>
                  <td style="padding: 10px; white-space: pre-line;">${escapeHtml(message)}</td>
                </tr>
              `}
            </table>
            <div style="margin-top: 30px; font-size: 11px; color: #6b7280; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 15px;">
              Enviado automáticamente desde JoaTech el ${new Date().toLocaleString('es-AR')}
            </div>
          </div>
        `;

        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendApiKey}`,
          },
          body: JSON.stringify({
            from: 'JoaTech Web <onboarding@resend.dev>',
            to: recipientEmail,
            subject,
            html: emailContent,
          }),
        });

        if (resendRes.ok) {
          emailSent = true;
        } else {
          emailError = await resendRes.json();
        }
      } catch (err) {
        console.error('[CONTACT_API] Error enviando email vía Resend:', err);
        emailError = 'Error de conexión con Resend';
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Solicitud recibida correctamente.',
        id: newSubmission.id,
        emailSent,
        ...(emailError ? { emailWarning: 'Guardado pero falló el envío de notificación' } : {}),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[CONTACT_API] Error procesando solicitud:', error);
    return NextResponse.json(
      { error: 'Error interno al procesar la solicitud.' },
      { status: 500 }
    );
  }
}
