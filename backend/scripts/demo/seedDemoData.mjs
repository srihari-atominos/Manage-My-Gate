/**
 * DEMO DATA SEEDER  —  TEMPORARY / REMOVABLE
 * ==================================================================
 * Seeds realistic, role-specific demo data for ONE community, capped
 * at 3 records per feature. Every write is logged to demo_seed_ledger
 * so `npm run demo:purge` reverses it precisely.
 *
 *   npm run demo:seed     seed (idempotent — safe to re-run)
 *   npm run demo:status    show what is currently seeded
 *   npm run demo:purge     remove everything this seeder created
 *
 * DELETE scripts/demo/ + the demo:* package.json scripts to remove.
 * ==================================================================
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { recordInsert, recordUpdate, LEDGER_COLLECTION } from './demoLedger.mjs';

dotenv.config();
const oid = (s) => new mongoose.Types.ObjectId(s);

/* ---- Target community: Mahaveer Community -------------------------- */
const ORG   = oid('6b2b83a49625b2333466ae29');
const ADMIN = oid('6b2b83a49625b2333466aeb6');          // Naveen, Community Admin
const ROLE  = {
  admin:  oid('6b2b83a49625b2333466ae2a'),
  owner:  oid('6b2b83a49625b2333466ae2b'),
  tenant: oid('6b2b83a49625b2333466ae2c'),
  guard:  oid('6b2b83a49625b2333466ae2d'),
  family: oid('6b2b846e51e19f93b825467c'),
};
const VILLA = {
  a101: oid('6b2b83a49625b2333466aeb7'),
  a102: oid('6b2b83a49625b2333466aeb8'),
  a103: oid('6b2b83a49625b2333466aeb9'),
};
const AMENITY = {
  tennis: oid('6b2b882051e19f93b82546d9'),
  hall:   oid('6b2b883751e19f93b82546db'),
};

const BATCH = 'demo-mahaveer';

/* ---- time helpers: data stays "live" relative to today -------------- */
const now = new Date();
const days  = (n) => new Date(now.getTime() + n * 86400000);
const hours = (n) => new Date(now.getTime() + n * 3600000);
const ymd   = (d) => d.toISOString().slice(0, 10);

let db, inserted = 0, updated = 0, skipped = 0;
const log = (...a) => console.log(...a);

/** Insert through a Mongoose model (so schema validation + hooks apply). */
async function ins(Model, doc, key) {
  const existing = await Model.findOne(key).lean();
  if (existing) { skipped++; return existing._id; }
  let created;
  try {
    created = await new Model(doc).save();
  } catch (e) {
    // A unique index the demo row collides with (e.g. one-attendance-per-
    // technician) means the collection already holds an equivalent record.
    // Skip it rather than abandoning the rest of the seed.
    if (e?.code === 11000) { skipped++; return null; }
    throw e;
  }
  await recordInsert(db, BATCH, Model.collection.name, created._id);
  inserted++;
  return created._id;
}

/** Patch a pre-existing doc, remembering its prior values for rollback. */
async function upd(collection, id, patch) {
  const before = await db.collection(collection).findOne({ _id: id });
  if (!before) return;
  const prior = {};
  for (const k of Object.keys(patch)) prior[k] = before[k] ?? null;
  const already = await db.collection(LEDGER_COLLECTION)
    .findOne({ batchId: BATCH, op: 'update', collection, docId: id });
  if (!already) await recordUpdate(db, BATCH, collection, id, prior);
  await db.collection(collection).updateOne({ _id: id }, { $set: patch });
  updated++;
}

/** Load a Mongoose model, whether the file default-exports it or names it. */
const M = async (p, named) => {
  const mod = await import(`../../src/features/${p}`);
  const found = named ? mod[named]
    : (mod.default?.schema ? mod.default : Object.values(mod).find((v) => v?.schema));
  if (!found?.schema) throw new Error(`No Mongoose model found in ${p}${named ? ` (export ${named})` : ''}`);
  return found;
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  db = mongoose.connection.db;

  const org = await db.collection('organizations').findOne({ _id: ORG });
  if (!org) throw new Error('Target organization not found — check ORG id.');
  log(`\nSeeding demo data into: ${org.name}\n${'='.repeat(50)}`);

  /* =================================================================
     1. USERS — one per role, so every role can be demoed by logging in
     ================================================================= */
  const User = await M('user/user.model.js');
  const Membership = await M('orgMembership/orgMembership.model.js');

  const people = [
    { key:'owner',  name:'Ramesh Iyer',    email:'ramesh.iyer@mahaveerresidents.in',   phone:'+919840011201', role:'owner',  villa:VILLA.a101, residentType:'Owner',  work:'Senior Architect, L&T',     hometown:'Coimbatore', bio:'Lives in A-101 with family. Heads the cultural committee.', interests:['Cricket','Gardening'] },
    { key:'tenant', name:'Priya Nair',     email:'priya.nair@mahaveerresidents.in',    phone:'+919840011202', role:'tenant', villa:VILLA.a102, residentType:'Tenant', work:'Product Designer, Zoho',    hometown:'Kochi',      bio:'Tenant in A-102 since Jan 2026.',                          interests:['Yoga','Reading'] },
    { key:'family', name:'Lakshmi Iyer',   email:'lakshmi.iyer@mahaveerresidents.in',  phone:'+919840011203', role:'family', villa:VILLA.a101, residentType:'Owner',  work:'Homemaker',                 hometown:'Coimbatore', bio:'Family member in A-101.',                                  interests:['Classical Music'] },
    { key:'guard',  name:'Suresh Kumar',   email:'suresh.kumar@mahaveerresidents.in',  phone:'+919840011204', role:'guard',  villa:null,       residentType:'None',   work:'Security Supervisor',       hometown:'Hosur',      bio:'Main gate, morning shift.',                                interests:[] },
  ];

  const U = {};
  for (const p of people) {
    U[p.key] = await ins(User, {
      email: p.email, username: p.email.split('@')[0], name: p.name, phone: p.phone,
      emailVerified: true, phoneVerified: true, status: 'Active',
      appAccessStatus: 'NOT_YET_ACCESSED', lastActiveOrgId: ORG,
      notificationPreferences: { email: true, sms: true, push: true },
      bio: p.bio, work: p.work, hometown: p.hometown, interests: p.interests,
      villaId: p.villa, residencyType: p.residentType, roles: [ROLE[p.role]],
      showPhoneInDirectory: true, allowDirectoryMessages: true,
      allowIntercomCalls: true, hideFromDirectory: false,
      credentialStatus: 'NOT_INITIALIZED', // OTP-only sign-in; no password seeded
    }, { email: p.email });

    await ins(Membership, {
      userId: U[p.key], orgId: ORG, roleId: ROLE[p.role], roleIds: [ROLE[p.role]],
      villaId: p.villa, residentType: p.residentType,
      units: p.villa ? [{ villaId: p.villa, residentType: p.residentType }] : [],
      status: 'Active', assignments: [],
    }, { userId: U[p.key], orgId: ORG });
  }
  log(`users + memberships            ${people.length} roles`);

  /* ---- occupy the 3 vacant units (reversible) ---------------------- */
  await upd('villas', VILLA.a101, { status:'Occupied', ownerId:U.owner, primaryResidentId:U.owner,
    residents:[{ userId:U.owner, residentType:'Owner' }, { userId:U.family, residentType:'Owner' }] });
  await upd('villas', VILLA.a102, { status:'Occupied', primaryResidentId:U.tenant,
    residents:[{ userId:U.tenant, residentType:'Tenant' }] });
  await upd('villas', VILLA.a103, { status:'Vacant' });
  log(`villas occupied                 2 of 3 (A-103 left vacant)`);

  /* =================================================================
     2. TECHNICIANS — the staff who service complaints
     ================================================================= */
  const Technician = await M('technician/technician.model.js');
  const techs = [
    { name:'Mani Shankar', phone:'+919840022301', department:'Electrical',   designation:'Senior Electrician', staffCode:'MHV-ELE-01', type:'In-House Staff' },
    { name:'Anand Raj',    phone:'+919840022302', department:'Plumbing',     designation:'Plumber',            staffCode:'MHV-PLM-01', type:'External Vendor' },
    { name:'Devi Priya',   phone:'+919840022303', department:'Housekeeping', designation:'Housekeeping Lead',  staffCode:'MHV-HSK-01', type:'In-House Staff' },
  ];
  const T = [];
  for (const t of techs) {
    T.push(await ins(Technician, {
      orgId: ORG, name: t.name, phone: t.phone, email: `${t.name.toLowerCase().replace(/ /g, '.')}@mahaveerresidents.in`,
      department: t.department, type: t.type, designation: t.designation, staffCode: t.staffCode,
      status: 'Active', staffCategory: 'COMMUNITY', whatsappEnabled: true,
      shiftWindow: { startTime: '09:00', endTime: '18:00', daysOfWeek: [1, 2, 3, 4, 5, 6] },
    }, { orgId: ORG, staffCode: t.staffCode }));
  }
  log(`technicians                     ${techs.length}`);

  /* =================================================================
     3. COMPLAINTS — 3 lifecycle stages, raised by different roles
     ================================================================= */
  const Complaint = await M('complaint/complaint.model.js');
  const complaints = [
    { num:'CMP-2026-900001', resident:'owner', title:'Bathroom tap leaking continuously',
      description:'The master bathroom tap in A-101 has been dripping for three days. Water wastage is significant.',
      category:'Plumbing', priority:'High', status:'In Progress', tech:1,
      location:{ building:'Block A', flat:'A-101', floor:'1', exactLocation:'Master bathroom' } },
    { num:'CMP-2026-900002', resident:'tenant', title:'Corridor light not working on 1st floor',
      description:'The common corridor light outside A-102 has been out since Monday. Dark in the evenings.',
      category:'Electrical', priority:'Medium', status:'Assigned', tech:0,
      location:{ building:'Block A', flat:'A-102', floor:'1', commonArea:'Corridor' } },
    { num:'CMP-2026-900003', resident:'owner', title:'Garbage not collected from Block A',
      description:'Wet waste has not been collected for two days. Smell is spreading to the lobby.',
      category:'Housekeeping', priority:'Critical', status:'Completed', tech:2,
      location:{ building:'Block A', commonArea:'Garbage collection point' } },
  ];
  for (const [i, c] of complaints.entries()) {
    const person = people.find(p => p.key === c.resident);
    const done = c.status === 'Completed';
    await ins(Complaint, {
      orgId: ORG, complaintNumber: c.num,
      residentId: U[c.resident], residentName: person.name,
      residentEmail: person.email, residentMobile: person.phone,
      category: c.category, department: c.category, title: c.title, description: c.description,
      priority: c.priority, status: c.status,
      workflowStatus: done ? 'Completed' : 'Assigned',
      location: c.location,
      assignedTechnicianId: null,
      assignedTechnicianName: techs[c.tech].name,
      assignedTechnicianPhone: techs[c.tech].phone,
      assignedBy: ADMIN, assignedByName: 'Naveen',
      assignedDate: days(-(3 - i)), slaDueDate: days(2 - i), expectedSLA: '48 hours',
      createdBy: U[c.resident], updatedBy: ADMIN,
      ...(done && {
        resolvedAt: days(-1), completionDate: days(-1),
        resolutionSummary: 'Collection resumed; vendor schedule corrected and supervisor briefed.',
        workDone: 'Cleared accumulated waste and sanitised the collection point.',
        feedback: { overallRating: 4, serviceRating: 4, cleanlinessRating: 5,
                    remarks: 'Resolved quickly once escalated.', feedbackDate: days(-1) },
      }),
    }, { orgId: ORG, complaintNumber: c.num });
  }
  log(`complaints                      ${complaints.length}`);

  /* =================================================================
     4. VISITOR PASSES + GATE LOGS — resident-created, guard-processed
     ================================================================= */
  const VisitorPass = await M('visitorPass/visitorPass.model.js');
  const passes = [
    { ref:'MHV-GP-2026-001', creator:'owner',  villa:VILLA.a101, passType:'GUEST',    status:'ACTIVE',
      purpose:'Weekend family visit',
      visitorDetails:{ name:'Karthik Subramanian', phone:'+919840033401', idProofType:'Aadhaar', idProofNumber:'XXXX-XXXX-4821' },
      validity:{ startDate: days(0), endDate: days(2), timeWindowStart:'09:00', timeWindowEnd:'21:00' },
      usageLimit:{ maxUses:3, currentUses:1 } },
    { ref:'MHV-GP-2026-002', creator:'tenant', villa:VILLA.a102, passType:'DELIVERY', status:'ACTIVE',
      purpose:'Amazon package delivery',
      visitorDetails:{ name:'Delivery Executive', phone:'+919840033402' },
      deliveryDetails:{ partner:'Amazon', orderId:'402-7781923-4410755', packageCount:2, deliveryAction:'Hand over at door' },
      validity:{ startDate: days(0), endDate: days(0), timeWindowStart:'10:00', timeWindowEnd:'20:00' },
      usageLimit:{ maxUses:1, currentUses:0 } },
    { ref:'MHV-GP-2026-003', creator:'owner',  villa:VILLA.a101, passType:'CAB',      status:'EXPIRED',
      purpose:'Airport drop',
      visitorDetails:{ name:'Mohan (Ola)', phone:'+919840033403' },
      vehicleDetails:{ vendor:'Ola', number:'TN 09 BZ 4417', vehicleType:'Sedan' },
      validity:{ startDate: days(-2), endDate: days(-2), timeWindowStart:'04:00', timeWindowEnd:'07:00' },
      usageLimit:{ maxUses:1, currentUses:1 } },
  ];
  const P = [];
  for (const p of passes) {
    P.push(await ins(VisitorPass, {
      orgId: ORG, createdById: U[p.creator], villaId: p.villa, roleId: ROLE[p.creator],
      passType: p.passType, status: p.status, purpose: p.purpose,
      visitorDetails: p.visitorDetails, vehicleDetails: p.vehicleDetails,
      deliveryDetails: p.deliveryDetails, validity: p.validity, usageLimit: p.usageLimit,
      clientReference: p.ref,
    }, { orgId: ORG, clientReference: p.ref }));
  }

  const VisitorLog = await M('visitorLog/visitorLog.model.js');
  const logs = [
    { cid:'MHV-GL-2026-001', pass:0, resident:'owner',  entryType:'PRE_APPROVED', logStatus:'INSIDE',
      snapshot:{ visitorName:'Karthik Subramanian', phone:'+919840033401', idProofNumber:'XXXX-XXXX-4821' },
      checkInTime: hours(-2), checkOutTime: null },
    { cid:'MHV-GL-2026-002', pass:2, resident:'owner',  entryType:'PRE_APPROVED', logStatus:'COMPLETED',
      snapshot:{ visitorName:'Mohan (Ola)', phone:'+919840033403', vehicleNumber:'TN 09 BZ 4417' },
      checkInTime: days(-2), checkOutTime: days(-2) },
    { cid:'MHV-GL-2026-003', pass:null, resident:'tenant', entryType:'WALK_IN', logStatus:'PENDING',
      snapshot:{ visitorName:'Ravi (Plumbing vendor)', phone:'+919840033404' },
      checkInTime: hours(-1), checkOutTime: null },
  ];
  for (const l of logs) {
    await ins(VisitorLog, {
      orgId: ORG, passId: l.pass === null ? null : P[l.pass],
      guardId: U.guard, gateName: 'Main Gate', residentId: U[l.resident],
      entryType: l.entryType, logStatus: l.logStatus, snapshot: l.snapshot,
      checkInTime: l.checkInTime, checkOutTime: l.checkOutTime, clientRequestId: l.cid,
    }, { orgId: ORG, clientRequestId: l.cid });
  }
  log(`visitor passes + gate logs      ${passes.length} + ${logs.length}`);

  /* =================================================================
     5. BLACKLIST — guard/admin facing
     ================================================================= */
  const Blacklist = await M('blacklist/blacklist.model.js');
  for (const b of [
    { name:'Vikram Shetty', phone:'+919840044501', reason:'Repeated unsolicited door-to-door selling despite warnings.' },
    { name:'Imran Qureshi', phone:'+919840044502', reason:'Argued with gate staff and forced entry on 12 Dec.' },
    { name:'Prakash Gowda', plate:'KA 05 MM 9087', reason:'Vehicle used in an attempted theft reported to police.' },
  ]) {
    await ins(Blacklist, { orgId: ORG, ...b, createdById: ADMIN }, { orgId: ORG, name: b.name });
  }
  log(`blacklist entries               3`);

  /* =================================================================
     5b. AMENITY CATALOGUE — the facilities a real clubhouse offers
     Mahaveer already had a Tennis Court and a Community Hall; on their
     own they make the Discover grid look empty. These are the rest of
     the facilities such a community runs, with believable hours,
     capacities and rates so booking flows have something to work on.
     Cover photography is supplied by the mobile app per facility type,
     so nothing here depends on an image host.
     ================================================================= */
  const Amenity = await M('amenity/amenity.model.js');
  const facilities = [
    { name: 'Swimming Pool', type: 'pool', capacity: 40, location: 'Block C — Pool Deck',
      description: 'Six-lane temperature-controlled pool with a separate toddler pool. Lifeguard on duty through all open hours.',
      open: '05:30', close: '21:00', slot: 60, rate: 0, kind: 'hourly', days: [0,1,2,3,4,5,6] },
    { name: 'Clubhouse Lounge', type: 'clubhouse', capacity: 60, location: 'Clubhouse — Ground Floor',
      description: 'Air-conditioned lounge with a pantry, projector and seating for sixty. Popular for birthdays and society meetings.',
      open: '08:00', close: '22:00', slot: 120, rate: 500, kind: 'hourly', deposit: 2000 },
    { name: 'Fitness Centre', type: 'gym', capacity: 25, location: 'Clubhouse — First Floor',
      description: 'Cardio floor, free weights and a functional training rig. Instructor available on weekday mornings.',
      open: '05:00', close: '22:00', slot: 60, rate: 0, kind: 'hourly' },
    { name: 'Yoga & Wellness Deck', type: 'Wellness', capacity: 20, location: 'Clubhouse — Terrace',
      description: 'Open-air deck with mats and props. Guided sessions on Tuesday and Saturday mornings.',
      open: '06:00', close: '20:00', slot: 60, rate: 0, kind: 'hourly' },
    { name: 'Co-working Lounge', type: 'Workspace', capacity: 16, location: 'Clubhouse — Mezzanine',
      description: 'Sixteen desks with fibre broadband, two phone booths and a small meeting table.',
      open: '08:00', close: '21:00', slot: 120, rate: 150, kind: 'hourly' },
    { name: 'Indoor Games Room', type: 'other', capacity: 18, location: 'Clubhouse — Basement',
      description: 'Table tennis, carrom, chess and an eight-ball pool table. Equipment issued at the desk.',
      open: '09:00', close: '22:00', slot: 60, rate: 0, kind: 'hourly' },
    { name: "Children's Play Area", type: 'other', capacity: 30, location: 'Central Park',
      description: 'Shaded play structures, swings and a sand pit for under-tens. Adult supervision required.',
      open: '06:00', close: '20:00', slot: 60, rate: 0, kind: 'hourly' },
  ];
  const FACILITY = {};
  for (const f of facilities) {
    FACILITY[f.name] = await ins(Amenity, {
      orgId: ORG, name: f.name, type: f.type, description: f.description,
      location: f.location, capacity: f.capacity, status: 'active', isDeleted: false,
      openDays: f.days ?? [0, 1, 2, 3, 4, 5, 6],
      images: [],
      pricing: {
        baseRate: f.rate, pricingType: f.kind,
        securityDeposit: f.deposit ?? 0,
        ...(f.deposit && { securityDepositDescription: 'Refundable deposit against damage to furnishings.' }),
        weekendRateMultiplier: f.rate ? 1.25 : 1,
        taxPercentage: f.rate ? 18 : 0,
        cancellationChargePercentage: f.rate ? 25 : 0,
      },
      bookingRules: {
        slotDurationMinutes: f.slot, bufferTimeMinutes: f.rate ? 30 : 15,
        openTime: f.open, closeTime: f.close,
        maxBookingsPerUserPerSlot: 1, advanceBookingDays: f.rate ? 30 : 7,
        minAdvanceBookingHours: f.rate ? 24 : 1,
        isCancellationEnabled: true,
        cancellationRefundRules: f.rate
          ? [{ cancelBeforeHours: 72, refundPercentage: 100 }, { cancelBeforeHours: 24, refundPercentage: 50 }]
          : [],
        weeklyOffDays: [],
      },
    }, { orgId: ORG, name: f.name });
  }
  log(`amenities (facilities)          ${facilities.length}`);

  /* =================================================================
     5c. FACILITY CATALOGUE (amenityManagement)
     Resident "Discover Amenities" reads amenity_management_facilities,
     not the legacy amenities collection, so the same clubhouse is
     registered here too. The two facilities the community already had
     point at cover images that were never uploaded; those paths are
     cleared (reversibly) so the app falls back to its own cover art.
     ================================================================= */
  const Facility = await M('amenityManagement/facilities/amenityFacility.model.js');
  const openHours = (open, close) =>
    [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, openTime: open, closeTime: close, isOpen: true }));

  const facilityCatalogue = [
    { name: 'Swimming Pool',           code: 'POOL-01',   archetype: 'SHARED_CAPACITY', category: 'Wellness',
      location: 'Block C — Pool Deck', cap: 40, head: 4, slot: 60, open: '05:30', close: '21:00',
      rate: 0, kind: 'FREE',
      description: 'Six-lane temperature-controlled pool with a separate toddler pool. Lifeguard on duty through all open hours.' },
    { name: 'Clubhouse Lounge',        code: 'CLUB-01',   archetype: 'EVENT_SPACE',     category: 'Event Space',
      location: 'Clubhouse — Ground Floor', cap: 60, head: 60, slot: 120, open: '08:00', close: '22:00',
      rate: 500, kind: 'HOURLY', deposit: 2000, tax: 18, approval: true, mode: 'HOURLY',
      description: 'Air-conditioned lounge with a pantry, projector and seating for sixty. Popular for birthdays and society meetings.' },
    { name: 'Fitness Centre',          code: 'GYM-01',    archetype: 'SHARED_CAPACITY', category: 'Fitness',
      location: 'Clubhouse — First Floor', cap: 25, head: 2, slot: 60, open: '05:00', close: '22:00',
      rate: 0, kind: 'FREE',
      description: 'Cardio floor, free weights and a functional training rig. Instructor available on weekday mornings.' },
    { name: 'Yoga & Wellness Deck',    code: 'YOGA-01',   archetype: 'SHARED_CAPACITY', category: 'Wellness',
      location: 'Clubhouse — Terrace', cap: 20, head: 2, slot: 60, open: '06:00', close: '20:00',
      rate: 0, kind: 'FREE',
      description: 'Open-air deck with mats and props. Guided sessions on Tuesday and Saturday mornings.' },
    { name: 'Co-working Lounge',       code: 'COWORK-01', archetype: 'ROOM_RESOURCE',   category: 'Workspace',
      location: 'Clubhouse — Mezzanine', cap: 16, head: 4, slot: 120, open: '08:00', close: '21:00',
      rate: 150, kind: 'HOURLY', tax: 18,
      description: 'Sixteen desks with fibre broadband, two phone booths and a small meeting table.' },
    { name: 'Indoor Games Room',       code: 'GAMES-01',  archetype: 'SHARED_CAPACITY', category: 'Sports',
      location: 'Clubhouse — Basement', cap: 18, head: 4, slot: 60, open: '09:00', close: '22:00',
      rate: 0, kind: 'FREE',
      description: 'Table tennis, carrom, chess and an eight-ball pool table. Equipment issued at the desk.' },
    { name: "Children's Play Area",    code: 'PLAY-01',   archetype: 'SHARED_CAPACITY', category: 'General',
      location: 'Central Park', cap: 30, head: 6, slot: 60, open: '06:00', close: '20:00',
      rate: 0, kind: 'FREE',
      description: 'Shaded play structures, swings and a sand pit for under-tens. Adult supervision required.' },
  ];

  for (const f of facilityCatalogue) {
    await ins(Facility, {
      orgId: ORG, name: f.name, code: f.code, archetype: f.archetype, category: f.category,
      description: f.description, location: f.location, timezone: 'Asia/Kolkata',
      images: [], imageUrl: '',
      operatingHours: openHours(f.open, f.close),
      slotDurationMinutes: f.slot, maxCapacity: f.cap, maxHeadcountPerReservation: f.head,
      setupBufferMinutes: f.rate ? 30 : 0,
      advanceBookingDays: f.rate ? 30 : 7,
      minNoticeHours: f.rate ? 24 : 1,
      ...(f.mode && { bookingMode: f.mode }),
      pricingConfig: {
        pricingType: f.kind, baseRate: f.rate, currency: 'INR',
        securityDeposit: f.deposit ?? 0, taxPercentage: f.tax ?? 0,
      },
      requiresApproval: !!f.approval,
      status: 'ACTIVE', isDraft: false, isActive: true, isDeleted: false,
    }, { orgId: ORG, code: f.code });
  }
  log(`facilities (discover)           ${facilityCatalogue.length}`);

  // Clear the two pre-existing cover paths that point at files which were
  // never uploaded; purge restores them exactly.
  for (const code of ['TENNIS-01', 'HALL-01']) {
    const stale = await db.collection('amenity_management_facilities').findOne({ orgId: ORG, code });
    if (stale && (stale.imageUrl || (stale.images || []).length)) {
      await upd('amenity_management_facilities', stale._id, { images: [], imageUrl: '' });
    }
  }

  /* =================================================================
     6. AMENITY BOOKINGS — against the community's real amenities
     ================================================================= */
  const Booking = await M('amenityBooking/amenityBooking.model.js');
  const bookings = [
    { bid:'MHV-BK-2026-001', amenity:AMENITY.tennis, user:'owner',  date: ymd(days(1)),  startTime:'06:00', endTime:'07:00', status:'confirmed', persons:2, paymentStatus:'success',  amount:0 },
    { bid:'MHV-BK-2026-002', amenity:AMENITY.hall,   user:'tenant', date: ymd(days(9)),  startTime:'18:00', endTime:'22:00', status:'pending',   persons:60, paymentStatus:'pending',  amount:12000 },
    { bid:'MHV-BK-2026-003', amenity:AMENITY.tennis, user:'family', date: ymd(days(-3)), startTime:'17:00', endTime:'18:00', status:'completed', persons:2, paymentStatus:'success',  amount:0 },
    { bid:'MHV-BK-2026-004', amenity:FACILITY['Swimming Pool'],     user:'owner',  date: ymd(days(0)),  startTime:'06:00', endTime:'07:00', status:'confirmed', persons:3,  paymentStatus:'success', amount:0 },
    { bid:'MHV-BK-2026-005', amenity:FACILITY['Clubhouse Lounge'],  user:'owner',  date: ymd(days(5)),  startTime:'16:00', endTime:'18:00', status:'confirmed', persons:25, paymentStatus:'success', amount:1180 },
    { bid:'MHV-BK-2026-006', amenity:FACILITY['Fitness Centre'],    user:'tenant', date: ymd(days(1)),  startTime:'07:00', endTime:'08:00', status:'confirmed', persons:1,  paymentStatus:'success', amount:0 },
    { bid:'MHV-BK-2026-007', amenity:FACILITY['Co-working Lounge'], user:'tenant', date: ymd(days(2)),  startTime:'09:00', endTime:'11:00', status:'pending',   persons:1,  paymentStatus:'pending', amount:354 },
    { bid:'MHV-BK-2026-008', amenity:FACILITY['Yoga & Wellness Deck'], user:'family', date: ymd(days(-1)), startTime:'06:30', endTime:'07:30', status:'completed', persons:2, paymentStatus:'success', amount:0 },
    { bid:'MHV-BK-2026-009', amenity:FACILITY['Indoor Games Room'], user:'family', date: ymd(days(-8)), startTime:'19:00', endTime:'20:00', status:'cancelled', persons:4,  paymentStatus:'success', amount:0 },
  ];
  for (const b of bookings) {
    await ins(Booking, {
      orgId: ORG, amenityId: b.amenity, userId: U[b.user],
      bookingDate: b.date, startTime: b.startTime, endTime: b.endTime,
      status: b.status, numberOfPersons: b.persons, paymentStatus: b.paymentStatus,
      paymentMethod: b.amount ? 'UPI' : 'None', bookingId: b.bid,
      pricingDetails: { baseAmount: b.amount, totalAmount: b.amount, currency: 'INR' },
      ...(b.status === 'completed' && { checkInTime: days(-3), checkOutTime: days(-3) }),
    }, { orgId: ORG, bookingId: b.bid });
  }
  log(`amenity bookings                ${bookings.length}`);

  /* =================================================================
     7. BILLING — assessment -> invoices -> payments
     ================================================================= */
  const Assessment = await M('assessment/assessment.model.js');
  const assessmentId = await ins(Assessment, {
    communityId: ORG, name: `Monthly Maintenance`, type: 'RECURRING',
    billingCycle: 'MONTHLY', generationDay: 1, triggerMode: 'IMMEDIATE', collectionMethod: 'LUMP_SUM',
    targetScope: { type: 'ALL_COMMUNITY', scopeIds: [], targetRole: 'BOTH' },
    calculationMethod: { type: 'FLAT_RATE', flatAmount: 3500 },
    isActive: true,
  }, { communityId: ORG, name: `Monthly Maintenance` });

  // Invoices and payments are created per-account in section 17 so that every
  // login has its own billing history.
  const Invoice = await M('invoice/invoice.model.js');
  const Payment = await M('payment/payment.model.js');
  log(`assessment                      1`);

  /* =================================================================
     8. NOTICE BOARD
     ================================================================= */
  const Notice = await M('noticeBoard/noticeBoard.model.js');
  const notices = [
    { title:`Water tank cleaning on Saturday`, category:'Maintenance', priority:'High', status:'Published', pinned:true,
      description:'Overhead tanks in Block A will be cleaned on Saturday from 10 AM to 2 PM. Water supply will be interrupted during this window. Please store water in advance.' },
    { title:`Annual General Body Meeting`, category:'Meetings', priority:'Critical', status:'Published', pinned:false, ack:true,
      description:'The AGM will be held in the Community Hall at 6 PM next Sunday. Agenda: FY26 accounts, maintenance revision, and lift AMC renewal. Attendance is mandatory for one member per unit.' },
    { title:`Diwali celebration — volunteers needed`, category:'Events', priority:'Low', status:'Published', pinned:false,
      description:'We are organising a community Diwali evening with rangoli, snacks, and a cracker-free zone for children. Volunteers may sign up with the cultural committee.' },
  ];
  for (const n of notices) {
    await ins(Notice, {
      orgId: ORG, title: n.title, description: n.description, category: n.category,
      priority: n.priority, status: n.status, isPinned: n.pinned,
      isCritical: n.priority === 'Critical',
      requiresAcknowledgement: !!n.ack,
      acknowledgementDeadline: n.ack ? days(6) : null,
      expiryDate: days(14), createdBy: ADMIN, allowComments: true, allowReactions: true,
    }, { orgId: ORG, title: n.title });
  }
  log(`notices                         ${notices.length}`);

  /* =================================================================
     9. POLLS
     ================================================================= */
  const Poll = await M('poll/poll.model.js');
  const polls = [
    { q:`Should we install EV charging points in the basement?`, status:'Active', end:days(10),
      description:'Four residents have requested EV charging. Estimated cost is ₹2.4L, shared from the sinking fund.',
      options:[{ text:'Yes, install 4 points', votesCount:0 },{ text:'Yes, but start with 2', votesCount:0 },{ text:'No, defer to next year', votesCount:0 }] },
    { q:`Preferred timing for the weekend yoga class`, status:'Active', end:days(4),
      description:'Trainer is available on Saturday and Sunday. Pick the slot that suits your household.',
      options:[{ text:'6:00 AM - 7:00 AM', votesCount:0 },{ text:'7:00 AM - 8:00 AM', votesCount:0 },{ text:'5:00 PM - 6:00 PM', votesCount:0 }] },
    { q:`Approve revised maintenance of Rs 3,800 per month?`, status:'Closed', end:days(-5),
      description:'Revision proposed to cover the lift AMC and higher housekeeping wages.',
      options:[{ text:'Approve', votesCount:0 },{ text:'Reject', votesCount:0 }] },
  ];
  for (const p of polls) {
    await ins(Poll, {
      orgId: ORG, question: p.q, description: p.description, options: p.options,
      status: p.status, endDate: p.end, createdBy: ADMIN, visibility: 'Everyone',
      choiceType: 'SINGLE_CHOICE', votingMode: 'ONE_PER_UNIT', resultsVisibility: 'AFTER_VOTE',
      quorumPercentage: 50, totalEligibleVoters: 3, totalVotes: 0,
      ...(p.status === 'Closed' && { closedAt: days(-5), outcome: 'NO_QUORUM' }),
    }, { orgId: ORG, question: p.q });
  }
  log(`polls                           ${polls.length}`);

  /* =================================================================
     10. SOS — contacts (resident-owned) + alert history
     ================================================================= */
  const SosContact = await M('sosContact/sosContact.model.js');
  // Entries nominate NEIGHBOURING UNITS to alert, not phone numbers.
  const sosFor = [
    { key:'owner',  villa:VILLA.a101, pref:'NEIGHBOR', neighbor:'tenant', entries:[
      { targetVillaId: VILLA.a102, selectionMode:'ALL_MEMBERS', memberIds:[] },
      { targetVillaId: VILLA.a103, selectionMode:'ALL_MEMBERS', memberIds:[] } ] },
    { key:'tenant', villa:VILLA.a102, pref:'SECURITY', neighbor:null,     entries:[
      { targetVillaId: VILLA.a101, selectionMode:'ALL_MEMBERS', memberIds:[] } ] },
    { key:'family', villa:VILLA.a101, pref:'SECURITY', neighbor:null,     entries:[
      { targetVillaId: VILLA.a102, selectionMode:'ALL_MEMBERS', memberIds:[] } ] },
  ];
  for (const s of sosFor) {
    await ins(SosContact, {
      orgId: ORG, userId: U[s.key], villaId: s.villa,
      entries: s.entries, primaryCallPreference: s.pref,
      primaryNeighborUserId: s.neighbor ? U[s.neighbor] : null,
    }, { orgId: ORG, userId: U[s.key] });
  }

  const SosAlert = await M('sosAlert/sosAlert.model.js');
  const alerts = [
    { key:'owner',  villa:VILLA.a101, vno:'A-101', type:'MEDICAL',  status:'RESOLVED',
      description:'Elderly resident felt giddy; ambulance requested.', resolutionNotes:'Attended by the on-call doctor. Resident stable, no hospitalisation needed.' },
    { key:'tenant', villa:VILLA.a102, vno:'A-102', type:'SECURITY', status:'ACKNOWLEDGED',
      description:'Unknown person loitering near the parking at night.' },
    { key:'family', villa:VILLA.a101, vno:'A-101', type:'GENERAL',  status:'CANCELLED',
      description:'Accidental trigger while using the app.' },
  ];
  for (const [i, a] of alerts.entries()) {
    const person = people.find(p => p.key === a.key);
    await ins(SosAlert, {
      orgId: ORG, triggeredBy: U[a.key], residentName: person.name, residentPhone: person.phone,
      villaId: a.villa, villaNumber: a.vno, blockOrBuilding: 'Block A',
      emergencyType: a.type, description: a.description, status: a.status,
      primaryCallTarget: 'SECURITY', primaryCallName: 'Main Gate', primaryCallPhone: '+919840011204',
      guardContactPhone: '+919840011204',
      callDispatchSummary: { attempted: 1, succeeded: 1, failed: 0, provider: 'msg91', skipped: false },
      ...(a.status !== 'ACTIVE' && { acknowledgedBy: U.guard, acknowledgedByName: 'Suresh Kumar', acknowledgedAt: hours(-(6 + i)) }),
      ...(a.status === 'RESOLVED' && { resolvedBy: ADMIN, resolvedByName: 'Naveen', resolvedAt: hours(-5), resolutionNotes: a.resolutionNotes }),
    }, { orgId: ORG, triggeredBy: U[a.key], emergencyType: a.type });
  }
  log(`SOS contacts + alerts           ${sosFor.length} + ${alerts.length}`);

  /* =================================================================
     11. COMMUNITY LIFE — notes + events
     ================================================================= */
  const Note = await M('communityNote/communityNote.model.js');
  const notes = [
    { key:'owner',  text:'Looking for a badminton partner on weekday evenings around 7 PM.', category:'LOOKING_FOR', emoji:'search' },
    { key:'tenant', text:'Giving away a 2-seater sofa in good condition. Pick up from A-102.', category:'AVAILABLE',  emoji:'gift' },
    { key:'family', text:'Starting a small Carnatic music circle on Sunday mornings. All ages welcome.', category:'SOCIAL', emoji:'music' },
  ];
  for (const n of notes) {
    await ins(Note, {
      orgId: ORG, userId: U[n.key], text: n.text, category: n.category,
      emoji: n.emoji, expiresAt: days(10), isActive: true,
    }, { orgId: ORG, userId: U[n.key], text: n.text });
  }

  const Event = await M('communityEvent/communityEvent.model.js');
  const events = [
    { title:`Diwali Community Evening`, location:'Community Hall',  start:days(12), end:days(12), capacity:120, status:'PUBLISHED',
      description:'Rangoli competition, snacks, and a cracker-free zone for children. Families welcome.' },
    { title:`Monthly Residents Meet`,   location:'Community Hall',  start:days(5),  end:days(5),  capacity:60,  status:'PUBLISHED',
      description:'Open floor for maintenance updates, security review, and resident suggestions.' },
    { title:`Terrace Garden Workshop`,  location:'Block A Terrace', start:days(-8), end:days(-8), capacity:25,  status:'CANCELLED',
      description:'Composting and container gardening basics.', cancelReason:'Postponed due to rain; new date to be announced.' },
  ];
  for (const e of events) {
    await ins(Event, {
      orgId: ORG, title: e.title, description: e.description, location: e.location,
      startDateTime: e.start, endDateTime: e.end, capacity: e.capacity,
      maxGuestsPerRsvp: 4, status: e.status, cancelReason: e.cancelReason || '',
      createdBy: ADMIN,
    }, { orgId: ORG, title: e.title });
  }
  log(`community notes + events        ${notes.length} + ${events.length}`);

  /* =================================================================
     12. SECURITY LOGS — guard scan history at the amenity gate
     ================================================================= */
  const SecurityLog = await M('securityLog/securityLog.model.js');
  const scans = [
    { user:'owner',  amenity:AMENITY.tennis, amenityName:'Tennis Court',   scanType:'Entry',  status:'Success', remarks:'QR verified at the sports gate.' },
    { user:'family', amenity:AMENITY.tennis, amenityName:'Tennis Court',   scanType:'Exit',   status:'Success', remarks:'Checked out after the session.' },
    { user:'tenant', amenity:AMENITY.hall,   amenityName:'Community Hall', scanType:'Denied', status:'Denied',  reason:'Booking still awaiting admin approval.' },
  ];
  for (const [i, s] of scans.entries()) {
    const person = people.find(p => p.key === s.user);
    await ins(SecurityLog, {
      orgId: ORG, userId: U[s.user], residentName: person.name,
      amenityId: s.amenity, amenityName: s.amenityName,
      checkedInBy: U.guard, guardName: 'Suresh Kumar', gateName: 'Main Gate', building: 'Block A',
      scanType: s.scanType, status: s.status, reason: s.reason, remarks: s.remarks,
      scanTime: hours(-(4 + i)), scannerDevice: 'Gate Tablet 01',
      bookingReference: `MHV-BK-2026-00${i + 1}`,
    }, { orgId: ORG, bookingReference: `MHV-BK-2026-00${i + 1}`, scanType: s.scanType });
  }
  log(`security scan logs              ${scans.length}`);

  /* =================================================================
     13. NOTIFICATIONS — one per resident role
     ================================================================= */
  const Notification = await M('notification/notification.model.js');
  const notifs = [
    { key:'owner',  type:'INFO',    title:'Your complaint is in progress',  body:'CMP-2026-900001 has been assigned to Anand Raj (Plumbing). Expected resolution within 48 hours.' },
    { key:'tenant', type:'WARNING', title:'Maintenance invoice overdue',    body:'Invoice MHV-INV-2026-003 for November 2026 is overdue. Please clear the balance of Rs 3,500.' },
    { key:'family', type:'SUCCESS', title:'Tennis court booking confirmed', body:'Your booking for the Tennis Court is confirmed. Carry your QR pass to the sports gate.' },
  ];
  for (const n of notifs) {
    await ins(Notification, {
      recipientId: U[n.key], orgId: ORG, senderId: ADMIN,
      title: n.title, body: n.body, type: n.type, isRead: false,
      dedupKey: `MHV-NTF-${n.key.toUpperCase()}`,
    }, { recipientId: U[n.key], title: n.title });
  }
  log(`notifications                   ${notifs.length}`);

  /* =================================================================
     14. PER-ACCOUNT AMENITY BOOKINGS
     Every account (admin included) gets its own bookings so no
     "My Bookings" screen is ever empty.
     ================================================================= */
  const everyone = [
    { key: 'admin',  id: ADMIN,    villa: VILLA.a101 },
    { key: 'owner',  id: U.owner,  villa: VILLA.a101 },
    { key: 'tenant', id: U.tenant, villa: VILLA.a102 },
    { key: 'family', id: U.family, villa: VILLA.a101 },
  ];

  const perUserBookings = [
    { amenity: AMENITY.tennis, name: 'Tennis Court',   offset: 2,  startTime: '06:00', endTime: '07:00', status: 'confirmed', persons: 2,  pay: 'success', amount: 0 },
    { amenity: AMENITY.hall,   name: 'Community Hall', offset: 11, startTime: '18:00', endTime: '22:00', status: 'pending',   persons: 40, pay: 'pending', amount: 12000 },
    { amenity: AMENITY.tennis, name: 'Tennis Court',   offset: -6, startTime: '17:00', endTime: '18:00', status: 'completed', persons: 2,  pay: 'success', amount: 0 },
  ];

  let bk = 100;
  for (const who of everyone) {
    for (const b of perUserBookings) {
      const bid = `MHV-BK-2026-0${bk++}`;
      await ins(Booking, {
        orgId: ORG, amenityId: b.amenity, userId: who.id,
        bookingDate: ymd(days(b.offset)), startTime: b.startTime, endTime: b.endTime,
        status: b.status, numberOfPersons: b.persons, paymentStatus: b.pay,
        paymentMethod: b.amount ? 'UPI' : 'None', bookingId: bid,
        pricingDetails: { baseAmount: b.amount, totalAmount: b.amount, currency: 'INR' },
        ...(b.status === 'completed' && { checkInTime: days(b.offset), checkOutTime: days(b.offset) }),
      }, { orgId: ORG, bookingId: bid });
    }
  }
  log(`per-account bookings            ${everyone.length * perUserBookings.length}`);

  /* =================================================================
     15. AMENITY RESERVATIONS (amenityManagement system)
     ================================================================= */
  const Reservation = await M('amenityManagement/reservations/amenityReservation.model.js');
  let rs = 100;
  for (const who of everyone.filter(w => w.key !== 'admin')) {
    const specs = [
      { facility: AMENITY.tennis, offset: 3,  dur: 1, status: 'CONFIRMED',        approval: 'NOT_REQUIRED',   payStatus: 'NOT_REQUIRED', amount: 0,     head: 2 },
      { facility: AMENITY.hall,   offset: 14, dur: 4, status: 'PENDING_APPROVAL', approval: 'PENDING_REVIEW', payStatus: 'PENDING',      amount: 12000, head: 50 },
      { facility: AMENITY.tennis, offset: -7, dur: 1, status: 'CONFIRMED',        approval: 'NOT_REQUIRED',   payStatus: 'NOT_REQUIRED', amount: 0,     head: 2, done: true },
    ];
    for (const r of specs) {
      const no = `MHV-RSV-2026-0${rs++}`;
      const start = new Date(days(r.offset).setHours(18, 0, 0, 0));
      const end = new Date(start.getTime() + r.dur * 3600000);
      await ins(Reservation, {
        orgId: ORG, facilityId: r.facility, resourceId: null,
        residentId: who.id, unitId: who.villa, reservationNumber: no,
        requestedStartDateTime: start, requestedEndDateTime: end,
        effectiveStartDateTime: start, effectiveEndDateTime: end,
        headcount: r.head, quantity: 1,
        bookingStatus: r.status, paymentStatus: r.payStatus, approvalStatus: r.approval,
        accessStatus: r.done ? 'CHECKED_OUT' : 'NOT_APPLICABLE',
        completionStatus: r.done ? 'COMPLETED' : 'PENDING',
        totalAmount: r.amount, paidAmount: 0,
        paymentMethod: r.amount ? 'RAZORPAY' : 'NONE',
        amountSchedule: { mode: 'FULL', priceAmount: r.amount, dueNowAmount: r.amount, balanceAmount: r.amount },
        balanceAmount: r.amount,
        ...(r.done && { checkedInAt: start, checkedOutAt: end, completedAt: end, checkedInBy: U.guard }),
      }, { orgId: ORG, reservationNumber: no });
    }
  }
  log(`amenity reservations            ${(everyone.length - 1) * 3}`);

  /* =================================================================
     16. WALLETS + WALLET LEDGER  (booking ledger / wallet history)
     Saved sequentially: the model's pre-validate hook chains each
     entry's hash to the previous one.
     ================================================================= */
  const Wallet = await M('wallet/wallet.model.js', 'Wallet');
  const WalletTxn = await M('wallet/wallet.model.js', 'WalletTransaction');

  let wt = 100;
  for (const who of everyone) {
    await ins(Wallet, { orgId: ORG, userId: who.id, balance: 2500 },
      { orgId: ORG, userId: who.id });

    const moves = [
      { type:'Credit', amount:5000, refType:'Recharge',       amenityName:'Wallet top-up',   description:'Wallet top-up via UPI',              method:'UPI'    },
      { type:'Debit',  amount:1500, refType:'AmenityBooking', amenityName:'Community Hall',  description:'Community Hall booking advance',     method:'wallet' },
      { type:'Debit',  amount:1000, refType:'AmenityBooking', amenityName:'Tennis Court',    description:'Clubhouse guest charges',            method:'wallet' },
    ];
    for (const mv of moves) {
      const txnId = `MHV-WTX-2026-0${wt++}`;
      await ins(WalletTxn, {
        orgId: ORG, userId: who.id, transactionId: txnId,
        type: mv.type, amount: mv.amount, paymentMethod: mv.method,
        paymentStatus: 'success', referenceType: mv.refType, referenceModel: 'Wallet',
        amenityName: mv.amenityName, description: mv.description,
      }, { transactionId: txnId });
    }
  }
  log(`wallets + wallet transactions   ${everyone.length} + ${everyone.length * 3}`);

  /* =================================================================
     16b. FINANCIAL LEDGER  (double-entry financial history)
     ================================================================= */
  const FinLedger = await M('ledger/financialLedgerEntry.model.js');
  let fl = 100;
  for (const who of everyone) {
    const rows = [
      { domain:'INVOICE', refType:'Invoice', debit:'CASH',            credit:'MAINTENANCE_INCOME', amount:3500, desc:'Maintenance collected for October 2026' },
      { domain:'WALLET',  refType:'Wallet',  debit:'CASH',            credit:'WALLET_LIABILITY',   amount:5000, desc:'Wallet top-up received'                 },
      { domain:'AMENITY', refType:'AmenityBooking', debit:'WALLET_LIABILITY', credit:'AMENITY_INCOME', amount:1500, desc:'Community Hall booking advance'    },
    ];
    for (const r of rows) {
      const txid = `MHV-FLE-2026-0${fl++}`;
      await ins(FinLedger, {
        transactionId: txid, orgId: ORG, userId: who.id,
        domain: r.domain, referenceType: r.refType, referenceId: txid,
        debitAccount: r.debit, creditAccount: r.credit,
        amount: r.amount, currency: 'INR', status: 'POSTED',
        idempotencyKey: txid, description: r.desc,
        entries: [
          { account: r.debit,  entryType: 'DEBIT',  amount: r.amount },
          { account: r.credit, entryType: 'CREDIT', amount: r.amount },
        ],
      }, { transactionId: txid });
    }
  }
  log(`financial ledger entries        ${everyone.length * 3}`);

  /* =================================================================
     17. PER-ACCOUNT INVOICES + PAYMENTS  (my invoice / personal dues)
     ================================================================= */
  let inv = 100, rcpt = 100;
  for (const who of everyone) {
    const person = people.find(p => p.key === who.key);
    const label = person ? person.name : 'Naveen';
    const mail  = person ? person.email : 'naveen12rvb2022@gmail.com';
    const rows = [
      { period: '2026-10', amount: 3500, status: 'PAID',    paid: 3500, due: -52, method: 'UPI'  },
      { period: '2026-11', amount: 3500, status: 'OVERDUE', paid: 0,    due: -12, method: null   },
      { period: '2026-12', amount: 3500, status: 'UNPAID',  paid: 0,    due: 7,   method: null   },
    ];
    for (const v of rows) {
      const no = `MHV-INV-2026-0${inv++}`;
      const invoiceId = await ins(Invoice, {
        invoiceNumber: no, communityId: ORG, orgId: ORG, assessmentId,
        targetUserId: who.id, unitId: who.villa, billingPeriodString: v.period,
        snapshot: { assessmentName: 'Monthly Maintenance', assessmentType: 'RECURRING',
                    unitDetails: { unitNumber: who.villa.equals(VILLA.a101) ? 'A-101' : 'A-102', block: 'Block A' },
                    residentDetails: { name: label, email: mail } },
        currency: 'INR', subtotal: v.amount, currentCharge: v.amount, totalAmount: v.amount,
        paidAmount: v.paid, outstandingAmount: v.amount - v.paid, totalDue: v.amount - v.paid,
        previousOutstanding: 0, status: v.status, dueDate: days(v.due), paymentMethod: v.method,
        ...(v.status === 'PAID' && { paid_at: days(v.due), settled_at: days(v.due),
            lastPaymentDate: days(v.due), paymentCompletionDate: days(v.due), paymentDate: days(v.due) }),
      }, { orgId: ORG, invoiceNumber: no });

      if (v.status === 'PAID') {
        const rc = `MHV-RCPT-2026-0${rcpt++}`;
        await ins(Payment, {
          orgId: ORG, userId: who.id, residentId: who.id,
          referenceId: invoiceId, referenceType: 'Invoice', invoiceId,
          villaId: who.villa, type: 'Payment', amount: v.amount, currency: 'INR',
          status: 'success', paymentCategory: 'ONLINE', paymentMethod: 'UPI',
          gateway: 'razorpay', gatewayTransactionId: `pay_RZP${rcpt}Km4T`,
          paymentDate: days(v.due), receiptNumber: rc, domain: 'INVOICE',
          verifiedBy: ADMIN, verifiedAt: days(v.due),
        }, { orgId: ORG, receiptNumber: rc });
      }
    }
  }
  log(`per-account invoices + receipts ${everyone.length * 3} + ${everyone.length}`);

  /* =================================================================
     18. COMMUNITY EXPENSES
     ================================================================= */
  const Expense = await M('expense/expense.model.js');
  const expenses = [
    { no:'MHV-EXP-2026-0101', name:'Lift AMC - quarterly service',  type:'SERVICES_LABOUR',      category:'Lift Maintenance',
      vendor:{ name:'Johnson Lifts Pvt Ltd', contact:'+918040221100', upiId:'johnsonlifts@hdfcbank' },
      subtotal:24000, cgst:2160, sgst:2160, total:28320, paid:28320, status:'PAID',    offset:-18 },
    { no:'MHV-EXP-2026-0102', name:'Common area electricity - Nov', type:'BILLS_UTILITIES',      category:'Electricity',
      vendor:{ name:'BESCOM', contact:'+918022221111', upiId:'' },
      subtotal:18600, cgst:0, sgst:0, total:18600, paid:18600, status:'PAID',          offset:-9 },
    { no:'MHV-EXP-2026-0103', name:'Terrace waterproofing - Block A', type:'REPAIRS_MAINTENANCE', category:'Civil Works',
      vendor:{ name:'Sree Constructions', contact:'+919845662200', upiId:'sreeconst@okaxis' },
      subtotal:65000, cgst:5850, sgst:5850, total:76700, paid:30000, status:'PARTIALLY_PAID', offset:-4 },
    { no:'MHV-EXP-2026-0104', name:'Housekeeping supplies - December', type:'PURCHASE',          category:'Housekeeping',
      vendor:{ name:'Metro Cash & Carry', contact:'+918045550000', upiId:'' },
      subtotal:9400, cgst:846, sgst:846, total:11092, paid:0, status:'UNPAID',          offset:-2 },
  ];
  for (const e of expenses) {
    await ins(Expense, {
      orgId: ORG, expenseNumber: e.no, name: e.name,
      description: `${e.category} expense recorded for Mahaveer Community.`,
      expenseType: e.type, category: e.category, vendor: e.vendor,
      expenseDate: days(e.offset), invoiceNumber: `${e.vendor.name.split(' ')[0].toUpperCase()}/2026/${e.no.slice(-4)}`,
      invoiceDate: days(e.offset), dueDate: days(e.offset + 30),
      items: [{ itemName: e.name, unit: 'Nos', quantity: 1, unitPrice: e.subtotal, lineTotal: e.subtotal }],
      subtotal: e.subtotal, cgst: e.cgst, sgst: e.sgst, taxAmount: e.cgst + e.sgst,
      totalAmount: e.total, recordedPaidAmount: e.paid, confirmedPaidAmount: e.paid,
      outstandingAmount: e.total - e.paid,
      settlementStatus: e.status, lifecycleStatus: 'ACTIVE', recordedBy: ADMIN,
      idempotencyKey: e.no,
    }, { orgId: ORG, expenseNumber: e.no });
  }
  log(`community expenses              ${expenses.length}`);

  /* =================================================================
     19. PERSONAL EXPENSES  (personal dues / financial history)
     ================================================================= */
  const PECategory = await M('personalExpense/personalExpenseCategory.model.js');
  const PETxn = await M('personalExpense/personalExpenseTransaction.model.js');

  const catNames = [
    { name: 'Maintenance', type: 'EXPENSE' },
    { name: 'Utilities',   type: 'EXPENSE' },
    { name: 'Salary',      type: 'INCOME'  },
  ];
  for (const who of everyone.filter(w => w.key !== 'admin')) {
    const catIds = {};
    for (const c of catNames) {
      catIds[c.name] = await ins(PECategory, {
        orgId: ORG, userId: who.id, name: c.name,
        normalizedName: c.name.toLowerCase(), type: c.type, isArchived: false,
      }, { orgId: ORG, userId: who.id, normalizedName: c.name.toLowerCase() });
    }

    const txns = [
      { type:'EXPENSE', minor:350000, cat:'Maintenance', method:'UPI',  settle:'PAID',   merchant:'Mahaveer Community', notes:'November maintenance paid online.', offset:-12 },
      { type:'EXPENSE', minor:142500, cat:'Utilities',   method:'UPI',  settle:'PAID',   merchant:'BESCOM',             notes:'Electricity bill for the unit.',    offset:-6  },
      { type:'EXPENSE', minor:350000, cat:'Maintenance', method:'OTHER',settle:'UNPAID', merchant:'Mahaveer Community', notes:'December maintenance still due.',   offset:-1  },
      { type:'INCOME',  minor:9500000,cat:'Salary',      method:'BANK_TRANSFER', settle:'PAID', merchant:'Employer',    notes:'Monthly salary credited.',          offset:-15 },
    ];
    for (const t of txns) {
      await ins(PETxn, {
        orgId: ORG, userId: who.id, type: t.type, amountMinor: t.minor, currency: 'INR',
        categoryId: String(catIds[t.cat]), categoryName: t.cat,
        transactionDate: ymd(days(t.offset)), paymentMethod: t.method,
        paymentSettlement: t.settle, merchantOrSource: t.merchant,
        merchantNormalized: t.merchant.toLowerCase(), notes: t.notes,
      }, { orgId: ORG, userId: who.id, notes: t.notes });
    }
  }
  log(`personal categories + entries   ${(everyone.length - 1) * catNames.length} + ${(everyone.length - 1) * 4}`);

  /* =================================================================
     20. STAFF ATTENDANCE  (gate check-in / check-out history)
     ================================================================= */
  const StaffAttendance = await M('staffAttendance/staffAttendance.model.js');
  let att = 0;
  for (const [ti, techId] of T.entries()) {
    // Four shifts each: three closed days, plus one still open today.
    for (let d = 4; d >= 1; d--) {
      const inAt  = new Date(days(-d).setHours(9,  0 + ti * 5, 0, 0));
      const outAt = new Date(days(-d).setHours(18, 0 + ti * 5, 0, 0));
      const key = `MHV-ATT-${techs[ti].staffCode}-${ymd(days(-d))}`;
      await ins(StaffAttendance, {
        orgId: ORG, technicianId: techId, staffCode: techs[ti].staffCode,
        status: 'Closed', checkInTime: inAt, checkInGate: 'Main Gate',
        checkInGuardId: U.guard, checkOutTime: outAt, exitGate: 'Main Gate',
        exitGuardId: U.guard, idempotencyKey: key, exitIdempotencyKey: `${key}-OUT`,
        notes: `${techs[ti].department} shift completed.`,
      }, { orgId: ORG, idempotencyKey: key });
      att++;
    }
    const openKey = `MHV-ATT-${techs[ti].staffCode}-${ymd(days(0))}`;
    await ins(StaffAttendance, {
      orgId: ORG, technicianId: techId, staffCode: techs[ti].staffCode,
      status: 'Open', checkInTime: new Date(now.getTime() - (3 + ti) * 3600000),
      checkInGate: 'Main Gate', checkInGuardId: U.guard,
      idempotencyKey: openKey, notes: 'On duty now.',
    }, { orgId: ORG, idempotencyKey: openKey });
    att++;
  }
  log(`staff attendance                ${att}`);

  /* =================================================================
     21. COMMUNITY INCOME
     Community income is derived from successful, non-refund payments in
     the INVOICE / AMENITY domains (wallet top-ups are excluded as
     resident deposits). These collections bring the community's recorded
     income to Rs 2,00,000.
     ================================================================= */
  const incomeRuns = [
    { count: 36, amount: 3500,  refType: 'MaintenanceFee', domain: 'INVOICE', method: 'UPI',
      label: 'Monthly maintenance collection' },                                   // 1,26,000
    { count: 5,  amount: 12000, refType: 'AmenityBooking', domain: 'AMENITY', method: 'RAZORPAY',
      label: 'Community Hall booking charges' },                                   //   60,000
  ];
  const payers = everyone;
  let inc = 200, incomeTotal = 0;
  for (const run of incomeRuns) {
    for (let i = 0; i < run.count; i++) {
      const who = payers[i % payers.length];
      const rc = `MHV-RCPT-2026-0${inc++}`;
      // Spread across the last six months for a realistic income time series.
      const when = days(-(7 + i * 5));
      await ins(Payment, {
        orgId: ORG, userId: who.id, residentId: who.id,
        referenceId: rc, referenceType: run.refType, villaId: who.villa,
        type: 'Payment', amount: run.amount, currency: 'INR',
        status: 'success', paymentCategory: 'ONLINE',
        paymentMethod: run.method === 'UPI' ? 'UPI' : 'CARD',
        gateway: 'razorpay', gatewayTransactionId: `pay_RZP${inc}Qm7X`,
        paymentDate: when, receiptNumber: rc, domain: run.domain,
        payerNotes: run.label, verifiedBy: ADMIN, verifiedAt: when,
      }, { orgId: ORG, receiptNumber: rc });
      incomeTotal += run.amount;
    }
  }
  log(`community income collections    ${incomeRuns.reduce((a, r) => a + r.count, 0)} (Rs ${incomeTotal.toLocaleString('en-IN')})`);

  /* ---- summary ----------------------------------------------------- */
  log(`${'='.repeat(50)}`);
  log(`inserted ${inserted}   updated ${updated}   already-present ${skipped}`);
  log(`\nDemo logins (all via Email OTP — password login is disabled):`);
  log(`  Community Admin  naveen12rvb2022@gmail.com      (existing)`);
  for (const p of people) log(`  ${p.role.padEnd(16)} ${p.email}`);
  log(`\nRemove everything with:  npm run demo:purge\n`);

  await mongoose.disconnect();
}

main().catch(async (e) => { console.error('\nSEED FAILED:', e.message); await mongoose.disconnect(); process.exit(1); });
