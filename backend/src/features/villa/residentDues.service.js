import PDFDocument from 'pdfkit';
import HttpError from '../../utils/httpError.utils.js';
import Invoice from '../invoice/invoice.model.js';
import Villa from './villa.model.js';
import User from '../user/user.model.js';
import { Organization } from '../organization/organization.model.js';

// A payment still awaiting verification has not cleared the debt.
export const OPEN_INVOICE_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE', 'VERIFICATION_PENDING'];

const round = (value) => Math.round(value * 100) / 100;

/**
 * What one resident still owes on one unit.
 * An invoice rolled into a later invoice of the same unit is represented by that successor.
 * One rolled into another unit's invoice still counts here until it is actually settled.
 */
export async function getResidentDues({ villaId, userId, orgId, session = null }) {
  const scope = { unitId: villaId, isDeleted: { $ne: true }, $or: [{ orgId }, { communityId: orgId }] };

  const open = await Invoice.find({ ...scope, targetUserId: userId, status: { $in: OPEN_INVOICE_STATUSES } })
    .select('invoiceNumber billingPeriodString dueDate status outstandingAmount totalAmount carryForwardHistory')
    .sort({ dueDate: 1 })
    .session(session)
    .lean();

  const carried = new Set(
    open.flatMap((inv) => (inv.carryForwardHistory || []).map((item) => String(item.invoiceId)))
  );

  const invoices = open
    .filter((inv) => !carried.has(String(inv._id)))
    .map((inv) => ({
      invoiceId: inv._id,
      invoiceNumber: inv.invoiceNumber,
      billingPeriod: inv.billingPeriodString,
      dueDate: inv.dueDate,
      status: inv.status,
      outstandingAmount: round(Number(inv.outstandingAmount ?? inv.totalAmount ?? 0)),
    }))
    .filter((inv) => inv.outstandingAmount > 0);

  const totalOutstanding = round(invoices.reduce((sum, inv) => sum + inv.outstandingAmount, 0));

  return { totalOutstanding, hasDues: totalOutstanding > 0, currency: 'INR', invoices };
}

/** The unit, provided the user lives there now or did before. */
async function findUnitOfResident(villaId, userId, orgId) {
  const villa = await Villa.findOne({ _id: villaId, orgId }).lean();
  if (!villa) throw new HttpError(404, 'Unit not found.');

  const matches = (entry) => String(entry.userId) === String(userId);
  if (!(villa.residents || []).some(matches) && !(villa.history || []).some(matches)) {
    throw new HttpError(404, 'This user has never been a resident of this unit.');
  }
  return villa;
}

export async function getDuesForUnitResident(villaId, userId, orgId) {
  await findUnitOfResident(villaId, userId, orgId);
  return getResidentDues({ villaId, userId, orgId });
}

/** Returns { filename, buffer }. Refused (409) while anything is outstanding. */
export async function buildNoDuesCertificate(villaId, userId, orgId, now = new Date()) {
  const villa = await findUnitOfResident(villaId, userId, orgId);
  const dues = await getResidentDues({ villaId, userId, orgId });
  if (dues.hasDues) {
    throw new HttpError(
      409,
      `A no-dues certificate cannot be issued: Rs. ${dues.totalOutstanding.toLocaleString('en-IN')} is still outstanding.`,
      dues
    );
  }

  const [user, organization] = await Promise.all([
    User.findById(userId).select('name firstName lastName username').lean(),
    Organization.findById(orgId).select('name').lean(),
  ]);
  const residentName =
    user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.username || 'Resident';
  const communityName = organization?.name || 'Community';
  const block = villa.blockOrBuilding || villa.block;
  const unit = block ? `${villa.unitNumber}, ${block}` : String(villa.unitNumber);
  const day = now.toISOString().slice(0, 10).replace(/-/g, '');
  const certificateNumber = `NDC-${day}-${String(villaId).slice(-4)}${String(userId).slice(-4)}`.toUpperCase();
  const issuedOn = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

  const buffer = await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 64 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(18).text(communityName, { align: 'center' });
    doc.moveDown(0.5).fontSize(14).text('NO-DUES CERTIFICATE', { align: 'center' });
    doc.moveDown(2).font('Helvetica').fontSize(10);
    doc.text(`Certificate number: ${certificateNumber}`);
    doc.text(`Date of issue: ${issuedOn}`);
    doc.moveDown(2).fontSize(12).text(
      `This is to certify that as of ${issuedOn}, ${residentName} has no outstanding amount on any invoice ` +
        `raised to them for unit ${unit} in the billing records of ${communityName}.`,
      { lineGap: 4 }
    );
    doc.moveDown().fontSize(10).text(
      'This certificate does not cover charges that have not yet been invoiced.',
      { lineGap: 3 }
    );
    doc.moveDown(5).fontSize(11).text('Authorised signatory: ______________________');
    doc.end();
  });

  return { filename: `${certificateNumber}.pdf`, buffer };
}
