import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/errors.js';
import { serializeLead, toPrismaLeadStatus } from '../utils/serializers.js';
import { sendLeadEmails } from '../services/emailService.js';

export async function createLead(req, res) {
  const { name, email, company, serviceTier, templateSlug, templateTitle, budget, message } =
    req.body;

  const created = await prisma.serviceLead.create({
    data: {
      name,
      email,
      company: company || null,
      serviceTier,
      templateSlug: templateSlug || null,
      templateTitle: templateTitle || null,
      budget,
      message,
      status: 'New',
    },
  });

  // Mail failure must never fail lead submission
  await sendLeadEmails({ lead: created });

  res.status(201).json(serializeLead(created));
}

export async function listLeads(_req, res) {
  const leads = await prisma.serviceLead.findMany({
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json(leads.map(serializeLead));
}

export async function updateLeadStatus(req, res) {
  const existing = await prisma.serviceLead.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Lead not found.');
  }

  const prismaStatus = toPrismaLeadStatus(req.body.status);
  const updated = await prisma.serviceLead.update({
    where: { id: existing.id },
    data: { status: prismaStatus },
  });

  res.status(200).json(serializeLead(updated));
}

export async function deleteLead(req, res) {
  const existing = await prisma.serviceLead.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Lead not found.');
  }

  await prisma.serviceLead.delete({
    where: { id: existing.id },
  });

  res.status(200).json({ ok: true });
}
