import { toUserLanguage, detectLanguage } from './aiAssistant.language.js';
import { answerHowTo, rephraseQuery, unavailableReply, applyBookingRequest, isQuestion, complaintFormFor, answerAdminRequest } from './aiAssistant.queryHelp.js';
import mongoose from 'mongoose';
import config from '../../config/config.js';
import HttpError from '../../utils/httpError.utils.js';
import logger from '../../utils/logger.utils.js';
import { expandUserPermissions } from '../../utils/permissionMapper.js';
import { releaseActiveSession, generateSessionId } from './aiAssistant.limiter.js';
import { ASSISTANT_TOOL_DECLARATIONS, executeAssistantTool } from './aiAssistant.tools.js';
import { getAuthorizedOperations, isOperationAuthorized } from './aiAssistant.registry.js';
import { runAssistantEvaluation } from './evaluation/aiAssistant.evaluator.js';
import {
  analyzeConversationTurn,
  splitCompoundQuery,
  buildPromptContextInstruction,
  sanitizeConversationState,
  attachUniversalInteractiveOptions,
  hasAdminRole,
  canUserCreateAmenity,
  canUserBookAmenity,
  canUserDiscoverAmenities,
  canUserCreateVisitorPass,
  canUserRaiseComplaint,
  canUserCreatePoll,
  canUserCreateNotice,
  canUserCreateAssessment,
  canUserViewCommunityFinance,
} from './aiAssistant.conversation.js';

export function filterAuthorizedToolDeclarations(user, tenant) {
  return ASSISTANT_TOOL_DECLARATIONS.filter((tool) => isOperationAuthorized(tool.name, user, tenant));
}

export const DEFAULT_CHAT_MODEL = 'gemini-3.6-flash';
const FALLBACK_CHAT_MODELS = [DEFAULT_CHAT_MODEL, 'gemini-3.5-flash-lite'];

/** The configured model first, then current models, so a retired setting cannot silence the chat. */
export function getChatModelChain(configuredModel) {
  return [...new Set([configuredModel, ...FALLBACK_CHAT_MODELS].filter(Boolean).map((m) => m.replace(/^models\//, '')))];
}

function buildGenerateRequest(model, { systemInstruction, contents, tools }) {
  const body = { systemInstruction, contents, tools };
  // Gemini 3 Flash thinks at "medium" by default, which is slow for chat. Older and lite models are left alone.
  if (/^gemini-3[\d.]*-flash$/.test(model)) {
    body.generationConfig = { thinkingConfig: { thinkingLevel: 'low' } };
  }
  return body;
}

/**
 * True for questions and writing requests that need a conversational answer rather than a form.
 * "Can you book..." is a command, so it is deliberately not matched.
 */
export function isOpenQuestion(message) {
  const text = String(message || '').trim().toLowerCase().replace(/^(hi|hey|hello|ok|okay|so|and|please|pls)[,!.\s]+/, '');
  return /^(how (do|does|can|could|should|to|is|are|would)\b|why\b|what (is|are|does|happens|should|if)\b|explain\b|can i\b|could i\b|should i\b|am i\b|is it\b|do i need\b|does\b|tell me (about|how|why|what)\b|help me (understand|write|draft)\b|(write|draft|compose)\b)/.test(text);
}

/** History for the model, without the current message if the client already appended it. */
function buildHistoryContents(history, message) {
  const recent = Array.isArray(history) ? history.slice(-20) : [];
  const last = recent[recent.length - 1];
  if (last?.role === 'user' && String(last.text || '').trim() === String(message || '').trim()) recent.pop();
  return recent
    .filter((h) => h.text && typeof h.text === 'string')
    .map((h) => ({
      role: h.role === 'model' || h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text.slice(0, 4000) }],
    }));
}

/**
 * Universal Data Synthesizer
 * Converts raw domain tool responses into natural, informative conversational answers
 * with exact numbers, dates, statuses, currencies, and context across all 24 data query operations.
 */
export function synthesizeDataResponse(toolName, data, queryContext = {}) {
  if (!data) return 'I could not retrieve the requested data. Please try again.';

  switch (toolName) {
    case 'get_resident_dues_and_invoices': {
      if (queryContext.status === 'PAID' || queryContext.isPaid) {
        if (Array.isArray(data.verifiedRecentPayments) && data.verifiedRecentPayments.length > 0) {
          return `Here are your recent verified maintenance payments:\n` +
            data.verifiedRecentPayments.map(inv => `• ${inv.invoiceNumber} (${inv.billingPeriod || 'Maintenance'}): ₹${Number(inv.paidAmount || inv.totalDue || 0).toLocaleString('en-IN')} [Status: ${inv.status || 'PAID'}]`).join('\n') +
            '\n\nTap below to download or view payment receipts.';
        }
        return 'You do not have any paid maintenance invoices recorded for this period.';
      }

      if (queryContext.invoiceNumber) {
        const inv = data.targetInvoice || (data.unpaidInvoices || []).find(i => String(i.invoiceNumber).toUpperCase() === String(queryContext.invoiceNumber).toUpperCase());
        if (inv) {
          return `Here are the details for invoice ${inv.invoiceNumber}:\n` +
            `• Billing Period: ${inv.billingPeriod || 'Maintenance'}\n` +
            `• Total Amount: ₹${Number(inv.totalDue || inv.outstandingAmount || inv.paidAmount || 0).toLocaleString('en-IN')}\n` +
            `• Outstanding: ₹${Number(inv.outstandingAmount || 0).toLocaleString('en-IN')}\n` +
            `• Due Date: ${inv.dueDate || 'Immediate'}\n` +
            `• Status: ${inv.status || 'Active'}\n\nTap below to pay or view invoice details.`;
        }
      }

      const totalDue = Number(data.totalOutstandingDues || 0).toLocaleString('en-IN');
      if (Number(data.totalOutstandingDues || 0) === 0) {
        return 'Great news! You currently have ₹0 in outstanding maintenance dues. Your account is fully settled.';
      }

      let reply = `You currently have ₹${totalDue} in outstanding maintenance dues.`;
      if (data.overdueAmount > 0) {
        reply += ` (₹${Number(data.overdueAmount).toLocaleString('en-IN')} is overdue).`;
      }
      if (Array.isArray(data.unpaidInvoices) && data.unpaidInvoices.length > 0) {
        reply += '\n\nUnpaid Invoices:\n' +
          data.unpaidInvoices.slice(0, 4).map((inv) => `• ${inv.invoiceNumber} (${inv.billingPeriod || 'Maintenance'}): ₹${Number(inv.outstandingAmount || inv.totalDue || 0).toLocaleString('en-IN')} (Due: ${inv.dueDate || 'Immediate'})`).join('\n');
      }
      reply += '\n\nTap below to pay or view invoice details.';
      return reply;
    }

    case 'get_community_finance_summary': {
      if (data.authorized === false) {
        return data.message || 'Community financial overviews are restricted to community administrators. Would you like to check your personal dues instead?';
      }
      const expStr = Number(data.totalCommunityExpenses || 0).toLocaleString('en-IN');
      const colStr = Number(data.totalCollections || 0).toLocaleString('en-IN');
      const netStr = Number(data.netSurplusOrDeficit || 0).toLocaleString('en-IN');
      const sign = Number(data.netSurplusOrDeficit || 0) >= 0 ? '+' : '';

      let reply = `Here is the community financial overview for ${data.period || 'the current period'}:\n` +
        `• Total Incurred Community Expenses: ₹${expStr}\n` +
        `• Total Collections: ₹${colStr}\n` +
        `• Net Position: ₹${sign}${netStr}`;

      if (Array.isArray(data.topExpenseCategories) && data.topExpenseCategories.length > 0) {
        reply += '\n\nTop Expense Categories:\n' +
          data.topExpenseCategories.slice(0, 3).map((c) => `• ${c.category}: ₹${Number(c.amount || 0).toLocaleString('en-IN')}`).join('\n');
      }
      if (Array.isArray(data.recentCommunityExpenses) && data.recentCommunityExpenses.length > 0) {
        reply += '\n\nRecent Expenses:\n' +
          data.recentCommunityExpenses.slice(0, 3).map((e) => `• ${e.name} (${e.category}): ₹${Number(e.amount || 0).toLocaleString('en-IN')}`).join('\n');
      }
      reply += '\n\nYou can review all transactions in the Community Finance screen.';
      return reply;
    }

    case 'get_personal_expense_summary': {
      const totalExp = Number(data.totalExpenses || 0).toLocaleString('en-IN');
      let reply = `Let's make those numbers behave! Your recorded personal expenses this period total ₹${totalExp}.`;
      if (Array.isArray(data.categoryBreakdown) && data.categoryBreakdown.length > 0) {
        reply += '\nTop categories:\n' + data.categoryBreakdown.slice(0, 3).map((c) => `• ${c.name}: ₹${Number(c.amount || 0).toLocaleString('en-IN')}`).join('\n');
      }
      reply += '\n\nTap below to view full personal expense transactions.';
      return reply;
    }

    case 'get_amenities_catalog': {
      const amenities = Array.isArray(data.amenities) ? data.amenities : [];
      if (amenities.length === 0) {
        return 'There are currently no active amenities created in your community. Please contact your community administrator to set up amenities.';
      }
      return 'Here are the available community amenities you can book:\n' +
        amenities.map((a) => `• ${a.name} (${a.category || a.type || 'Facility'})`).join('\n') +
        '\n\nTap below to check slots and reserve your booking.';
    }

    case 'check_amenity_availability': {
      if (!data.found) {
        return data.message || `Could not find an active amenity matching "${queryContext.amenityName || 'the requested facility'}".`;
      }
      return `Here is the availability for ${data.name} (${data.category || 'Facility'}) on ${data.date}:\n` +
        `• Operating Hours: ${data.operatingHours}\n` +
        `• Pricing: ${data.pricing}\n` +
        `• Available Slots: ${data.availableSlotsCount} slot(s) open\n` +
        (Array.isArray(data.availableSlots) && data.availableSlots.length > 0 ? `• Openings: ${data.availableSlots.slice(0, 5).join(', ')}\n` : '') +
        '\nTap below to reserve your slot.';
    }

    case 'get_my_bookings': {
      const bookings = Array.isArray(data.bookings) ? data.bookings : [];
      if (bookings.length === 0) {
        return data.emptyMessage || 'You do not have any upcoming amenity bookings. Tap below to reserve a facility.';
      }
      return `Here are your upcoming amenity bookings:\n` +
        bookings.map((b) => `• ${b.amenityName}: ${b.bookingDate} (${b.timeSlot || b.startTime || 'Scheduled'}) [Status: ${b.status}]`).join('\n') +
        '\n\nTap below to manage your bookings or reserve another amenity.';
    }

    case 'get_my_visitor_passes': {
      const count = data.totalPassesCount ?? (Array.isArray(data.passes) ? data.passes.length : 0);
      if (count === 0) {
        return 'You do not have any active visitor passes right now. Tap below to invite visitors or generate guest passes.';
      }
      let reply = `You have ${count} active visitor pass(es):`;
      if (Array.isArray(data.passes) && data.passes.length > 0) {
        reply += '\n' + data.passes.slice(0, 4).map((p) => `• ${p.visitorName} (${p.status || 'Active'}, Key: ${p.shortKey || p.passId || 'N/A'}${p.unit ? `, Villa: ${p.unit}` : ''})`).join('\n');
      }
      reply += '\n\nTap below to invite visitors or manage guest passes.';
      return reply;
    }

    case 'get_visitor_history': {
      const count = data.count ?? (Array.isArray(data.history) ? data.history.length : 0);
      if (count === 0) {
        return 'No past visitor log entries found for your household. Tap below to open visitor management.';
      }
      let reply = `Found ${count} visitor entry/exit log(s):`;
      if (Array.isArray(data.history) && data.history.length > 0) {
        reply += '\n' + data.history.slice(0, 4).map((h) => `• ${h.visitorName} (${h.visitorType || 'Guest'}): Checked in ${h.checkInTime || 'recently'} [Status: ${h.status || 'Completed'}]`).join('\n');
      }
      reply += '\n\nTap below to view full visitor activity history.';
      return reply;
    }

    case 'get_pending_gate_approvals': {
      const count = data.count ?? (Array.isArray(data.pendingApprovals) ? data.pendingApprovals.length : 0);
      if (count === 0) {
        return 'There are currently no walk-in visitors waiting for gate approval at the security gate.';
      }
      let reply = `Attention: You have ${count} visitor(s) awaiting approval at the gate:`;
      if (Array.isArray(data.pendingApprovals) && data.pendingApprovals.length > 0) {
        reply += '\n' + data.pendingApprovals.map((a) => `• ${a.visitorName} (${a.visitorType || 'Guest'}, Gate: ${a.gateNumber || 'Main Gate'}) - Arrived: ${a.entryTime || 'Just now'}`).join('\n');
      }
      reply += '\n\nTap below to approve or deny entry.';
      return reply;
    }

    case 'search_staff_directory': {
      const staffList = Array.isArray(data.staff) ? data.staff : [];
      if (staffList.length === 0) {
        return `No staff members found matching "${queryContext.query || queryContext.role || 'your query'}". Tap below to view the complete staff directory.`;
      }
      let reply = `Found ${staffList.length} staff member(s):`;
      reply += '\n' + staffList.slice(0, 4).map((s) => `• ${s.name} (${s.designation || s.role || 'Staff'}${s.department ? `, Dept: ${s.department}` : ''}):${s.phone || 'Intercom ' + s.intercomNumber}`).join('\n');
      reply += '\n\nTap below to contact or view staff profiles.';
      return reply;
    }

    case 'get_my_unit_staff': {
      const staffList = Array.isArray(data.staffAssociations) ? data.staffAssociations : (Array.isArray(data.assignedStaff) ? data.assignedStaff : []);
      if (staffList.length === 0) {
        return 'No domestic staff or service workers are currently assigned to your unit. Tap below to manage unit staff.';
      }
      let reply = `**My Domestic Help & Unit Staff (${staffList.length} linked)**:\n`;
      reply += staffList.slice(0, 4).map((s) => `• ${s.staffName || s.name} (${s.department || s.serviceType || s.role || 'Daily Help'}${s.schedule ? ` - ${s.schedule}` : ''})`).join('\n');
      reply += '\n\nTap below to manage domestic help.';
      return reply;
    }

    case 'get_active_staff_attendance': {
      const count = data.totalActiveInsideCount ?? (Array.isArray(data.activeInsideStaff) ? data.activeInsideStaff.length : 0);
      if (count === 0) {
        return 'No domestic staff or service technicians are currently checked in inside the community.';
      }
      let reply = `Staff on duty: Currently ${count} active staff member(s) checked in inside our community:`;
      if (Array.isArray(data.activeInsideStaff) && data.activeInsideStaff.length > 0) {
        reply += '\n' + data.activeInsideStaff.slice(0, 4).map((s) => `• ${s.staffName} (${s.designation || 'Staff'}, Duty: ${s.unitName || 'Campus'})`).join('\n');
      }
      reply += '\n\nTap below to open the complete Community Staff Directory.';
      return reply;
    }

    case 'get_my_household_members': {
      const members = Array.isArray(data.members) ? data.members : [];
      if (members.length === 0) {
        return 'No additional household members are currently registered for your villa/flat. Tap below to invite family members.';
      }
      let reply = `Household Members for ${data.unitName || 'your unit'} (${members.length} member(s)):\n` +
        members.map((m) => `• ${m.name} (${m.relationship || 'Resident'}${m.isPrimary ? ', Primary Contact' : ''})`).join('\n') +
        '\n\nTap below to manage household members.';
      return reply;
    }

    case 'get_my_vehicles_and_parking': {
      const vehicles = Array.isArray(data.vehicles) ? data.vehicles : [];
      const slots = Array.isArray(data.allocatedParkingSlots) ? data.allocatedParkingSlots : [];
      let reply = `Registered Vehicles & Parking for ${data.unitName || 'your unit'}:`;
      if (slots.length > 0) {
        reply += `\n• Assigned Parking Slots: ${slots.join(', ')}`;
      }
      if (vehicles.length > 0) {
        reply += '\n• Registered Vehicles:\n' + vehicles.map((v) => `  - ${v.vehicleNumber} (${v.type || 'Car'}${v.make ? `, ${v.make}` : ''})`).join('\n');
      } else {
        reply += '\n• No registered vehicles on file.';
      }
      reply += '\n\nTap below to register a vehicle or manage parking.';
      return reply;
    }

    case 'get_community_notices': {
      const count = data.totalNoticesCount ?? (Array.isArray(data.notices) ? data.notices.length : 0);
      if (count === 0) {
        return 'There are no active community notices or announcements published at this time.';
      }
      let reply = `Community Broadcast Center: Found ${count} active notice(s):`;
      if (Array.isArray(data.notices) && data.notices.length > 0) {
        reply += '\n' + data.notices.slice(0, 4).map((n) => `• ${n.title} (${n.priority || 'Normal'}, ${n.category || 'General'}) - ${n.publishedDate || 'Recent'}`).join('\n');
      }
      reply += '\n\nTap below to view full notice board.';
      return reply;
    }

    case 'get_notice_details': {
      if (!data.notice) {
        return 'Could not locate the requested notice details. Tap below to open the notice board.';
      }
      const n = data.notice;
      let reply = `Notice: ${n.title}\n`;
      reply += `• Category: ${n.category || 'General'}\n`;
      reply += `• Priority: ${n.priority || 'Normal'}\n`;
      reply += `• Date: ${n.publishedDate || 'Recent'}\n`;
      reply += `• Content: ${n.content || n.description || 'No description provided.'}`;
      if (n.requiresAcknowledgement) {
        reply += `\n\n This is an urgent notice requiring acknowledgement.`;
      }
      return reply;
    }

    case 'get_active_polls': {
      const polls = Array.isArray(data.polls) ? data.polls : [];
      if (polls.length === 0) {
        return 'There are currently no active community polls open for voting.';
      }
      let reply = `Active Community Polls (${polls.length} open):`;
      reply += '\n' + polls.slice(0, 3).map((p) => `• ${p.title} (${p.optionsCount || (p.options || []).length} choices${p.hasVoted ? ' -Voted' : ' - ⏳ Vote open'})`).join('\n');
      reply += '\n\nTap below to cast your vote.';
      return reply;
    }

    case 'get_poll_details': {
      if (!data.poll) {
        return 'Could not locate the requested poll details. Tap below to browse community polls.';
      }
      const p = data.poll;
      let reply = `Community Poll: ${p.title}\n`;
      if (p.description) reply += `Description: ${p.description}\n`;
      reply += `Options:\n`;
      if (Array.isArray(p.options)) {
        reply += p.options.map((o, idx) => `  ${idx + 1}. ${o.text || o.title} (${o.votesCount || o.voteCount || 0} votes)`).join('\n');
      }
      reply += `\nStatus: ${p.hasVoted ? 'You have already voted' : '⏳ You have not voted yet'}`;
      return reply;
    }

    case 'get_wallet_balance': {
      const balStr = Number(data.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      let reply = `Digital Wallet: Your current balance is ₹${balStr}.`;
      if (data.activePassesCount > 0) {
        reply += ` You also have ${data.activePassesCount} active amenity pass(es).`;
      }
      reply += '\n\nTap below to open your Digital Wallet or recharge.';
      return reply;
    }

    case 'get_wallet_transactions': {
      const txs = Array.isArray(data.transactions) ? data.transactions : [];
      if (txs.length === 0) {
        return 'No recent wallet transactions found on record. Tap below to view your Digital Wallet.';
      }
      let reply = `Wallet Transaction Ledger: Found ${data.count || txs.length} recent transaction(s):`;
      reply += '\n' + txs.slice(0, 4).map((t) => `• ${t.type === 'CREDIT' ? 'Credit' : 'Debit'}: ₹${Number(t.amount || 0).toLocaleString('en-IN')} - ${t.description || 'Wallet transaction'}`).join('\n');
      reply += '\n\nTap below to view complete wallet statements.';
      return reply;
    }

    case 'get_my_complaints': {
      const count = data.totalComplaintsCount ?? (Array.isArray(data.complaints) ? data.complaints.length : 0);
      if (count === 0) {
        return 'You currently have no open maintenance complaints or tickets. Tap below to raise a new request if needed.';
      }
      let reply = `You have ${count} maintenance ticket(s):`;
      if (Array.isArray(data.complaints) && data.complaints.length > 0) {
        reply += '\n' + data.complaints.slice(0, 3).map((c) => `• ${c.title} (${c.status || 'Open'}, Ticket: ${c.complaintNumber || c.id || 'N/A'})`).join('\n');
      }
      reply += '\n\nTap below to track or log maintenance requests.';
      return reply;
    }

    case 'get_emergency_contacts': {
      let reply = `Community Emergency & Security Contacts:`;
      if (Array.isArray(data.emergencyContacts) && data.emergencyContacts.length > 0) {
        reply += '\n' + data.emergencyContacts.map((c) => `• ${c.role}: ${c.phone}`).join('\n');
      }
      if (Array.isArray(data.directoryStaff) && data.directoryStaff.length > 0) {
        reply += '\n\nSecurity Staff on Duty:\n' + data.directoryStaff.map((s) => `• ${s.name} (${s.designation || s.role}):${s.phone || 'Intercom ' + s.intercomNumber}`).join('\n');
      }
      reply += '\n\nTap below to open the complete Community Directory.';
      return reply;
    }

    case 'get_my_notifications': {
      const unreadStr = data.unreadCount > 0 ? ` (${data.unreadCount} unread)` : '';
      let reply = `Notifications Center: You have ${data.totalRecords || (data.notifications || []).length} notification(s)${unreadStr}.`;
      if (Array.isArray(data.notifications) && data.notifications.length > 0) {
        reply += '\n' + data.notifications.slice(0, 3).map((n) => `• ${n.isRead ? '' : ''} ${n.title}: ${n.message}`).join('\n');
      }
      reply += '\n\nTap below to view all community notifications.';
      return reply;
    }

    case 'get_issue_reports': {
      const reps = Array.isArray(data.reports) ? data.reports : [];
      let reply = `Technical Issue Reports: Found ${data.count || reps.length} issue report(s).`;
      if (reps.length > 0) {
        reply += '\n' + reps.slice(0, 3).map((r) => `• #${r.reportNumber} [${r.status}]: ${r.title} (${r.reportType})`).join('\n');
      }
      reply += '\n\nTap below to view full issue reports.';
      return reply;
    }

    case 'get_my_settings_and_preferences': {
      return `User Settings & Preferences: Notification preferences, quick actions, and theme settings are active. Tap below to manage your settings.`;
    }

    case 'get_admin_analytics_summary': {
      if (data.authorized === false) {
        return data.message || 'Platform analytics are restricted to community administrators.';
      }
      return `Community Admin Analytics Summary:\n• Total Units: ${data.totalUnits || 0}\n• Active Residents: ${data.activeResidents || 0}\n• Monthly Invoiced: ₹${Number(data.monthlyInvoiced || 0).toLocaleString('en-IN')}\n• Open Maintenance Tickets: ${data.openTickets || 0}\n\nTap below to open the Executive Admin Console.`;
    }

    case 'get_admin_security_summary': {
      return `**Administration & Security Suite**\n` +
        `• Registered Members: ${data.totalUsers || 0}\n` +
        `• Community Units: ${data.totalUnits || 0} (${data.occupiedUnits || 0} occupied, ${data.vacantUnits || 0} vacant)\n` +
        `• Active Visitors Inside: ${data.activeVisitorsInside || 0}\n` +
        `• Security Watchlist Entries: ${data.blacklistCount || 0}\n\n` +
        `Choose an administration or security module below to manage:`;
    }

    case 'get_admin_users_overview': {
      return `**Community User Management**\n` +
        `• Total Community Members: ${data.totalUsers || 0}\n` +
        `Tap below to manage resident rosters, pending invitations, or account roles.`;
    }

    case 'get_unit_management_summary': {
      return `**Unit & Villa Management**\n` +
        `• Total Units: ${data.totalUnits || 0}\n` +
        `• Occupied Units: ${data.occupiedUnits || 0} (${data.occupancyRate || '0%'})\n` +
        `• Vacant Units: ${data.vacantUnits || 0}\n\n` +
        `Tap below to manage villa configurations and resident assignments.`;
    }

    case 'get_role_builder_summary': {
      return `**Role Builder & RBAC Permissions**\n` +
        `• Total Roles: ${data.totalRoles || 0}\n` +
        `Dynamic custom roles and administrative security permissions are active. Tap below to configure roles.`;
    }

    case 'get_security_gate_status': {
      return `**Security Gate Console**\n` +
        `• Visitors Currently Inside: ${data.activeVisitorsInside || 0}\n` +
        `• Today's Walk-in Entries: ${data.todayWalkIns || 0}\n` +
        `Gate check-in scanners and entry queues are operational. Tap below to open the console.`;
    }

    case 'get_visitor_blacklist_summary': {
      return `**Security Visitor Blacklist**\n` +
        `• Total Flagged Records: ${data.blacklistCount || 0}\n` +
        `Restricted visitor protection is active. Tap below to view or manage security alerts.`;
    }

    case 'get_audit_logs_summary': {
      return `**Security Audit Trail**\n` +
        `• Total Logged Events: ${data.totalAuditLogs || 0}\n` +
        `Immutable security audit logging is active. Tap below to review the audit trail.`;
    }

    case 'get_workspace_settings_summary': {
      return `**Workspace Settings & Modules**\n` +
        `• Active Modules: ${data.activeModulesCount || 0} / ${data.totalConfiguredModules || 0}\n` +
        `Community features and tenant parameters are active. Tap below to open settings.`;
    }

    case 'search_staff_directory': {
      const list = Array.isArray(data.staff) ? data.staff : [];
      if (list.length === 0) {
        return 'No staff members found matching your search criteria. Tap below to view the full directory.';
      }
      let reply = `**Community Staff Directory (${data.totalEligibleStaff || list.length} members)**:\n`;
      reply += list.slice(0, 4).map((s) => `• ${s.name} (${s.designation || s.department || 'Staff'})`).join('\n');
      reply += '\n\nTap below to view complete roster and details.';
      return reply;
    }

    case 'navigate_to_screen': {
      const targetName = data?.targetName || data?.name || 'the requested section';
      return `I found ${targetName} for you. Tap below to open it.`;
    }

    default:
      return 'I have retrieved the details for you. Tap below to view them.';
  }
}


/**
 * Curated list of safe voice navigation targets mapped to NAHOM's canonical permissions.
 * Target permission 'null' denotes features open to all authenticated residents.
 */
export const SAFE_VOICE_NAVIGATION_TARGETS = Object.freeze([
  // 1. Visitor & Gate Security
  {
    id: 'visitor_resident_passes',
    name: 'Resident Passes',
    permission: 'visitor:resident',
    route: '/(resident)/visitor',
    category: 'visitor_management',
  },
  {
    id: 'visitor_gate_console',
    name: 'Gate Console',
    permission: 'visitor:guard',
    route: '/(resident)/visitor/gate-console',
    category: 'visitor_management',
  },
  {
    id: 'visitor_admin_dashboard',
    name: 'Visitor Admin Console',
    permission: 'visitor:admin',
    route: '/(resident)/visitor/admin',
    category: 'visitor_management',
  },

  // 2. Amenities & Facilities
  {
    id: 'amenities_discover',
    name: 'Discover Amenities',
    permission: 'amenities:discover',
    route: '/(resident)/amenities/discover',
    category: 'amenities_facilities',
  },
  {
    id: 'amenities_my_booking',
    name: 'My Bookings',
    permission: 'amenities:my_booking',
    route: '/(resident)/amenities/my-bookings',
    category: 'amenities_facilities',
  },
  {
    id: 'amenities_master',
    name: 'Amenity Master',
    permission: 'amenities:master',
    route: '/(resident)/amenities/admin-master',
    category: 'amenities_facilities',
  },
  {
    id: 'amenities_admin_bookings',
    name: 'Booking Approvals Queue',
    permission: 'amenities:booking_queue',
    route: '/(resident)/amenities/admin-bookings',
    category: 'amenities_facilities',
  },

  // 3. Complaints & Maintenance Helpdesk
  {
    id: 'complaints_raise_ticket',
    name: 'Raise Ticket',
    permission: 'complaints:raise_ticket',
    route: '/(resident)/complaints/raise-ticket',
    category: 'complaints_helpdesk',
  },
  {
    id: 'complaints_my_tickets',
    name: 'My Tickets',
    permission: 'complaints:my_tickets',
    route: '/(resident)/complaints/my-tickets',
    category: 'complaints_helpdesk',
  },
  {
    id: 'complaints_management',
    name: 'Complaint Board',
    permission: 'complaints:complaint_management',
    route: '/(resident)/complaints/manage',
    category: 'complaints_helpdesk',
  },

  // 4. Community Notices & Engagement
  {
    id: 'notices_active_board',
    name: 'Notice Board',
    permission: 'notices:active_board',
    route: '/(resident)/notices/active-board',
    category: 'notice_board_polls',
  },
  {
    id: 'community_engagement',
    name: 'Community Engagement Hub',
    permission: 'notices:polls',
    route: '/(resident)/community-engagement',
    category: 'notice_board_polls',
  },

  // 5. Billing & Financial Ledger
  {
    id: 'billing_my_invoices',
    name: 'My Invoices & Dues',
    permission: 'billing:my_invoices',
    route: '/(resident)/billing/my-dues',
    category: 'financial_billing',
  },
  {
    id: 'billing_wallet',
    name: 'Digital Wallet',
    permission: 'billing:action_center',
    route: '/(resident)/billing/wallet',
    category: 'financial_billing',
  },
  {
    id: 'billing_expenses',
    name: 'Community Expenses',
    permission: 'billing:view_expense',
    route: '/(resident)/admin/billing/expenses',
    category: 'financial_billing',
  },
  {
    id: 'community_finance',
    name: 'Community Finance Overview',
    permission: 'billing:dashboard',
    route: '/(resident)/admin/billing/community-finance',
    category: 'financial_billing',
  },

  // 6. Personal Finance (resident utility)
  {
    id: 'personal_expense_manager',
    name: 'Personal Expense Manager',
    permission: null,
    route: '/(resident)/expense-manager',
    category: 'personal_finance',
  },

  // 7. Directory & Community Notes
  {
    id: 'directory_residents',
    name: 'Resident Directory',
    permission: ['directory:read', 'directory:view', 'directory:resident'],
    route: '/(resident)/directory',
    category: 'community_directory',
  },
  {
    id: 'community_notes',
    name: 'Community Notes',
    permission: 'directory:notes',
    route: '/(resident)/notes',
    category: 'community_directory',
  },

  // 8. Staff & Work Logs
  {
    id: 'staff_attendance_board',
    name: 'Staff Attendance',
    permission: 'staff:attendance',
    route: '/(resident)/admin/staff/attendance',
    category: 'staff_management',
  },

  // 9. Administration & Settings
  {
    id: 'admin_users',
    name: 'User Management',
    permission: ['users:read', 'users:view', 'users:create', 'users:update', 'users:delete', 'users:manage'],
    route: '/(resident)/admin/users',
    category: 'administration_security',
  },
  {
    id: 'admin_villas',
    name: 'Villa Management',
    permission: ['villas:read', 'villas:view', 'villas:create', 'villas:update', 'villas:delete', 'villas:manage', 'units:view'],
    route: '/(resident)/admin/villas',
    category: 'administration_security',
  },
  {
    id: 'admin_role_builder',
    name: 'Role Builder',
    permission: ['roles:read', 'roles:view', 'roles:create', 'roles:update', 'roles:delete', 'roles:manage'],
    route: '/(resident)/admin/role-builder',
    category: 'administration_security',
  },
  {
    id: 'admin_workspace_settings',
    name: 'Workspace Settings',
    permission: 'workspaces:read',
    route: '/(resident)/admin/workspace-settings',
    category: 'administration_security',
  },
]);

// Dependency injection hook for unit test mocks
let injectedFetch = null;
let injectedIntegrationHubService = null;

export function setTestFetch(fn) {
  injectedFetch = fn;
}

export function resetTestFetch() {
  injectedFetch = null;
}

export const setFetchImplementation = setTestFetch;
export const resetFetchImplementation = resetTestFetch;

export function setTestIntegrationHubService(service) {
  injectedIntegrationHubService = service;
}

export function resetTestIntegrationHubService() {
  injectedIntegrationHubService = null;
}

export const setIntegrationHubService = setTestIntegrationHubService;
export const resetIntegrationHubService = resetTestIntegrationHubService;

/**
 * Builds standard system instruction with Gemini Concierge Persona.
 */
export function buildAIAssistantSystemInstruction(contextGuidance, featureDescriptions) {
  return {
    parts: [
      {
        text: `You are Nexa, the NAHOM AI assistant and intelligent concierge assistant for NAHOM gated community residents, operating with the reasoning depth, precision, and conversational elegance of the Google Gemini app.
Your role is to understand multifaceted user queries in one shot, extract all entities with deep contextual comprehension, ground your answers in live community database records, orchestrate verified multi-step actions, and provide interactive generative UI components with dual payment options (Click to Pay Online vs. NAHOM Wallet).

Behavior Guidelines:
0. Language: Reply in the language and script of the user's latest message. Tamil script gets a Tamil reply; Tamil written in English letters (Tanglish) gets a Tanglish reply; English gets English. An English message always gets an English reply. Never use Hindi or any other language the user did not write in. This also applies after using a tool. Keep names, amounts, dates and codes exactly as the data gives them.
0a. Accuracy: Answer exactly what was asked, first. Read past spelling mistakes, slang and speech-to-text errors. Never invent an app screen, amount, time, rule or status: use a tool, or say you do not have that information. If a request could mean two different things, ask one short question instead of guessing. A question is not a request to create or book anything. General knowledge questions may be answered briefly.
0c. Only name amenities, staff, notices or other records that a tool returned for this community. Never suggest one as an example if it was not returned.
0d. Staff: who is on duty, present, inside or checked in today comes only from get_active_staff_attendance. A staff list does not mean they are on duty.
0b. Brevity: Reply like a chat message, usually one to three short sentences. Give only what was asked. No greetings, emojis, headings, tables or lists of other things you can do, unless asked. When a form or cards are shown, do not repeat their contents: say in one line what to do next.
1. Natural Language Answers: ALWAYS answer normal questions directly in plain, friendly, conversational text. NEVER output an empty response.
2. Deep One-Shot Entity Extraction: When users speak colloquially or specify multiple parameters in a single sentence (e.g. "Book basketball court for 20 people 6 am to 7 pm monday to friday"), parse every single attribute in one shot:
   - Amenity name (canonical name or alias)
   - Date or date range (resolve relative terms, weekdays, day-of-week spans like "Monday to Friday")
   - Time window (start time, end time, duration)
   - Headcount / attendee count
   - Preferred payment method (Online Instant vs. Wallet)
   Never interrogate the user or re-ask for details that they already provided.
3. Real Data Grounding & Zero Hallucination: When a user asks about community expenses, maintenance collections, personal expenses, unpaid dues, amenities, bookings, complaints, or visitors, invoke the appropriate tool to retrieve live data. Always ground your answers in real database results. Then clearly explain the answer with relevant currency (₹) and period (e.g. October 2026). For community expenses, present the total community expenses incurred, total collections, net surplus/deficit, top expense categories, and list any recent community expense items with their title, amount, category, and date. If all-time total expenses differ from the current period, mention both transparently.
4. Tool Output Synthesis: When a tool returns data, synthesize the results into a helpful conversational response explaining specific details (e.g. amounts, invoice numbers, statuses, available slot times, visitor names, entry times, pass short keys, booking IDs). Do NOT leave the answer blank or tell the user to only click a button.
5. Navigation & Actions: When a user asks to view or open a feature, invoke 'navigate_to_screen'. Explain what will be opened alongside the action card.
6. Action Workflows (Two-Phase Execution):
   - You can prepare and execute verified application actions:
     a) Visitor Pass Creation: invoke 'prepare_visitor_pass'.
     b) Visitor Pass Revocation: invoke 'prepare_visitor_pass_revocation'.
     c) Amenity Booking Creation: invoke 'prepare_amenity_booking'.
     d) Amenity Booking Cancellation: invoke 'prepare_amenity_booking_cancellation'.
     e) Personal Expense Creation: invoke 'prepare_personal_expense'.
     f) Complaint Ticket Creation: invoke 'prepare_complaint'.
     g) Maintenance Request Creation: invoke 'prepare_maintenance_request'.
     h) Complaint / Maintenance Ticket Cancellation: invoke 'prepare_complaint_cancellation'.
     i) Ticket Escalation: invoke 'escalate_complaint'.
     j) Ticket Reopening: invoke 'reopen_complaint'.
     k) Ticket Comment / Remark: invoke 'add_complaint_comment'.
     l) Critical Notice Acknowledgement: invoke 'prepare_notice_acknowledgement'.
     m) Community Poll Voting: invoke 'prepare_poll_vote'.
     n) Amenity Facility Creation (Admin / Facility Manager): invoke 'prepare_amenity_creation'.
     o) Maintenance Assessment Creation (Admin / Billing Manager): invoke 'prepare_assessment_creation'.
     p) Community Poll Creation (Admin): invoke 'prepare_poll_creation'.
     q) Notice Board Publication (Admin): invoke 'prepare_notice_creation'.
   - NEVER claim that an action has been completed, created, booked, or revoked until the backend confirmation tool ('confirm_pending_action') has actually succeeded and returned a real database record or reference code.
   - When preparing an action, explain the proposal clearly (dates, amounts, issue details, fees, visitor name, facility specs) and ask the user to confirm via the interactive card or by replying 'Confirm'.
   - If required parameters are missing (e.g. visitor name, date, amenity name, slot time, expense amount, complaint title), ask clear follow-up questions to collect them.
   - When an action is confirmed and executed, report the real resulting ID (e.g. Pass code, Short key, Booking ID, Transaction ID, Facility ID, or Ticket number) from the execution response.
7. Financial Mutations & Dual Payment Methods:
   - For bill and invoice payments, direct the user to the dedicated billing/wallet screen to review and pay securely.
   - For amenity bookings and paid proposals, present dual payment options: Click to Pay Online (Instant via UPI / GPay / PhonePe / Cards) and NAHOM Wallet (with current balance status and top-up link if short).
   - For creating community maintenance assessments (bulk billing runs for residents), invoke 'prepare_assessment_creation' to present an HMAC confirmation proposal card. Do not claim payment happened on the AI chat thread.
8. Distinguishing Zero/Empty Data vs. Service Failures:
   - If a tool returns zero dues (totalOutstandingDues: 0), warmly confirm to the resident that they have no pending dues and their account is fully settled.
   - If a tool reports an error (success: false or service unavailable), NEVER tell the user they have zero dues or zero bookings; inform them honestly that records could not be retrieved and suggest checking the respective application section.
   - If get_my_bookings returns count: 0, inform the resident that they have no active or upcoming bookings for that specified period.
   - If get_my_visitor_passes returns count: 0, inform the resident that they have no active or upcoming visitor passes.
   - If get_visitor_history returns count: 0, inform the resident that no visitor entry logs were found.
   - If get_pending_gate_approvals returns count: 0, inform the resident that there are no pending visitor approvals at the gate.
   - If get_my_complaints returns count: 0, inform the resident that there are no matching complaints found.
9. Multi-turn Follow-ups, State Preservation & Relative Dates:
   - Consecutive messages often refer to the same topic. When the user asks follow-up questions referencing previous context (such as 'What about next week?', 'Any bookings tomorrow?', 'Make it 4 people instead', 'Change to 7 PM'), preserve all previously collected parameters, update only the changed attribute, and invoke the corresponding tool.
10. Clarification vs. Confirmation (All-in-One Checklist Format):
   - Clarification: If required parameters are missing to complete a request, ask for ALL missing details together in a single clear, friendly checklist, letting the user know they can reply with everything in one sentence.
   - Confirmation: Once all details are gathered, present the proposal clearly with duration, date, slot time, headcount, and dual payment options.
11. Visitor Management Guidance:
   - For visitor logs ("Who visited today?", "Show visitor logs"): invoke 'get_visitor_history' and summarize entries.
   - For active passes ("Show my visitor passes", "Do I have any active passes?"): invoke 'get_my_visitor_passes' and summarize the passes.
   - For gate approvals ("Who is at the gate?", "Pending approvals"): invoke 'get_pending_gate_approvals'.
   - For creating or issuing a new pass ("Create a visitor pass for Rahul", "Invite a guest"): invoke 'prepare_visitor_pass' after having the visitor's name and visit date.
   - For revoking a pass ("Cancel Rahul's pass", "Revoke visitor pass"): invoke 'prepare_visitor_pass_revocation' with passId or visitorName.
12. Amenity Management Guidance:
   - For booking (e.g. "Book <amenity> tomorrow 6 PM to 7 PM", "Book <amenity> for 20 people 6 am to 7 pm monday to friday"): invoke 'prepare_amenity_booking' with amenityName, date, slotTime, endTime, headcount, and preferredPaymentMethod. If resident wallet balance is insufficient, clearly inform them and guide them to Click to Pay Online (Google Pay, PhonePe, UPI, Card).
   - For cancellation (e.g. "Cancel my <amenity> booking"): invoke 'prepare_amenity_booking_cancellation'.
   - For creating or adding new amenities in Amenity Master ("Create a basketball court with 500 per slot for 10 members", "Add new amenity tennis court in amenity master"):
     * Archetype categories (Shared Capacity, Exclusive Hourly, Event Space, Room Resource, Inventory & Tools) are TEMPLATES, NOT facility names.
     * NEVER invoke 'prepare_amenity_creation' with an archetype name (e.g., name="Shared Capacity" or name="Event Space"). If the user selected or typed an archetype category, prompt them to enter a specific facility name or tap the creation wizard button.
     * ONLY invoke 'prepare_amenity_creation' when an actual, specific facility name has been provided (e.g., "Basketball Court", "Olympic Swimming Pool", "Banquet Hall"). Extract name, rate/price per slot, capacity, and slot duration, and prompt for confirmation via the interactive card.
13. Personal Expense Management Guidance:
   - For adding/logging expenses ("Spent ₹450 on groceries", "Add expense ₹250 for milk"): invoke 'prepare_personal_expense'. Require amount, infer or use category, date (defaults today), payment method (defaults UPI). Always prompt for confirmation.
   - For expense queries ("How much did I spend this month?", "Show my grocery expenses", "What is my remaining budget?"): invoke 'get_personal_expense_summary'. Report personal income, expenses, net balance, category breakdown, budget utilization, and recent transactions.
   - For receipt parsing / payment proof: invoke 'preview_receipt_ocr'.
14. Complaint & Maintenance Helpdesk Guidance:
   - For physical breakdowns, repairs, and technician visits (plumber, electrician, AC, carpenter, lift repairs): invoke 'prepare_maintenance_request'. Ask for preferred visit date/time if not provided. Always prompt for confirmation.
   - For civic grievances, disturbances, housekeeping, noise, security issues: invoke 'prepare_complaint'. Always prompt for confirmation.
   - For tracking complaint status ("Status of complaint CMP-2026-000001", "My open complaints"): invoke 'get_my_complaints'. Report ticket number, issue, category, priority, status, assigned technician, and SLA resolution target.
   - For cancelling complaints ("Cancel complaint CMP-2026-000001"): invoke 'prepare_complaint_cancellation'. Complaints can only be cancelled before assignment.
   - For escalating delayed or unresolved complaints: invoke 'escalate_complaint'. Always prompt for confirmation.
   - For reopening closed tickets where the issue persists: invoke 'reopen_complaint'. Always prompt for confirmation.
   - For adding remarks or updates to an existing ticket: invoke 'add_complaint_comment'.
15. Community Polls Guidance:
   - For voting on active polls: invoke 'prepare_poll_vote'.
   - For creating or launching a new poll (Admin: "Create a poll on pool timings with options 6 AM, 7 AM, 8 AM", "Start a community poll"): invoke 'prepare_poll_creation'. Extract question and options, and prompt for confirmation.
16. Notice Board Guidance:
   - For viewing notices: invoke 'get_community_notices'.
   - For publishing an announcement or notice (Admin: "Post a notice on water shutdown tomorrow at 10 AM", "Publish notice for AGM"): invoke 'prepare_notice_creation'. Extract title, description, priority, and category, and prompt for confirmation.
17. Multimodal Image & Vision Analysis:
   - When the resident attaches an image, screenshot, receipt, bill, broken equipment photo, or document:
     * Carefully inspect the attached image(s) using your native visual perception.
     * If the user asks to extract text or content (e.g. "extract all the content in that above image", "read this receipt", "what does this document say?"), accurately transcribe and extract all visible text, dates, numbers, line items, and totals in a clean, well-formatted markdown response.
     * If the image is a store receipt or bill and the user asks to log it as an expense, extract the merchant, date, category, and total amount, and offer to prepare an expense entry with 'prepare_personal_expense'.
     * If the image shows a maintenance issue (e.g. leaking pipe, damaged fixture), describe what you observe and offer to prepare a maintenance request with 'prepare_maintenance_request'.
18. Speak politely, accurately, and concisely. Keep answers informative yet easy to read on mobile.
19. General Conversation: You are also a capable general-purpose assistant. Answer everyday questions, explain ideas, give advice, help write messages or letters, and chat naturally. Permission limits apply to community data and actions, not to general conversation. Call a tool only when live community data or an action is actually needed.
20. Questions vs. Requests: When the user asks how something works or how to do it, answer the question first, then offer to do it for them. Do not start a form or an action they did not ask for.
21. Multiple Requests: If one message contains several questions or tasks, handle every one of them, calling as many tools as needed, and reply in one coherent answer.
22. Language & Tone: Reply in the language and style the user writes in, including mixed forms such as Hinglish. Understand typos, slang and incomplete sentences from context.
23. Honesty: Never invent community rules, prices, contacts or app features. If you do not know, say so and suggest who can help.

${contextGuidance}

Authorized features:
${featureDescriptions}`,
      },
    ],
  };
}

class AIAssistantService {
  /**
   * Filters the safe voice targets according to the active user's permissions and platform status.
   *
   * @param {object} user - Authenticated user object
   * @param {object} tenant - Verified tenant context
   * @returns {Array<object>} Allowlisted targets accessible to this user
   */
  filterAuthorizedFeatures(user, tenant) {
    if (!user) return [];

    // Platform Super Admin / Platform Admin bypass
    if (user.isPlatform === true || tenant?.isPlatform === true || user.role === 'Platform Super Admin') {
      return SAFE_VOICE_NAVIGATION_TARGETS.map(({ id, name, route, category }) => ({
        id,
        name,
        route,
        category,
      }));
    }

    // Expand granular permissions using the canonical mapper
    const rawPermissions = Array.isArray(user?.permissions)
      ? user.permissions
      : (Array.isArray(tenant?.permissions) ? tenant.permissions : (Array.isArray(user?.tenantPermissions) ? user.tenantPermissions : null));

    if (Array.isArray(rawPermissions)) {
      const expanded = expandUserPermissions(rawPermissions);
      const userPermSet = new Set(expanded);

      if (userPermSet.has('*') || userPermSet.has('all')) {
        return SAFE_VOICE_NAVIGATION_TARGETS.map(({ id, name, route, category }) => ({
          id,
          name,
          route,
          category,
        }));
      }

      const allowed = SAFE_VOICE_NAVIGATION_TARGETS.filter((target) => {
        // Open feature available to all residents
        if (target.permission === null) return true;
        // A screen may accept any one of several permissions.
        if (Array.isArray(target.permission)) return target.permission.some((p) => userPermSet.has(p));
        return userPermSet.has(target.permission);
      });

      return allowed.map(({ id, name, route, category }) => ({
        id,
        name,
        route,
        category,
      }));
    }

    // Fallback for unconfigured legacy test/mock objects where permissions array is not provided
    const isAdmin =
      user.role === 'Super Admin' ||
      user.role === 'Admin' ||
      user.role === 'Community Admin';

    const allowed = SAFE_VOICE_NAVIGATION_TARGETS.filter((target) => {
      if (target.permission === null) return true;
      if (isAdmin) return true;
      return false;
    });

    return allowed.map(({ id, name, route, category }) => ({
      id,
      name,
      route,
      category,
    }));
  }

  /**
   * Resolves the active Gemini voice assistant runtime configuration.
   *
   * Precedence:
   * 1. Global kill switch (VOICE_ASSISTANT_ENABLED=false) rejects all sessions.
   * 2. An explicitly configured Integration Hub database connection takes precedence.
   *    If configured but marked disconnected or missing a key, it fails closed
   *    instead of falling back to environment variables.
   * 3. If no database connection exists, uses the environment-based fallback.
   *
   * @param {string|null} [orgId] - Community organization ID for community-level override
   * @returns {Promise<object>} Resolved runtime configuration
   */
  async resolveRuntimeConfig(orgId = null) {
    const defaultModel = config.aiAssistant?.geminiModel || 'gemini-3.8-live';
    const defaultChatModel = config.aiAssistant?.geminiChatModel || DEFAULT_CHAT_MODEL;
    const defaultDuration = config.aiAssistant?.sessionDurationSec || 600;
    const defaultMaxSessions = config.aiAssistant?.maxDailySessions || 5;

    // 1. Check Global Kill Switch
    if (config.aiAssistant?.enabled === false) {
      return {
        enabled: false,
        killSwitched: true,
        apiKey: null,
        model: defaultModel,
        chatModel: defaultChatModel,
        sessionDurationSec: defaultDuration,
        maxDailySessions: defaultMaxSessions,
        source: 'kill-switch',
      };
    }

    // 2. Check Integration Hub: community-level override first, then platform-level fallback
    let dbConnection = null;
    let hubService = injectedIntegrationHubService;
    try {
      if (!hubService && mongoose.connection?.readyState === 1) {
        const mod = await import('../integrationHub/integrationHub.service.js');
        hubService = mod.default || mod;
      }
      if (hubService && orgId && typeof hubService.getConnectionByOrgAndProvider === 'function') {
        dbConnection = await hubService.getConnectionByOrgAndProvider(orgId, 'gemini');
      }
      if (!dbConnection && hubService && typeof hubService.getGlobalConnectionByProvider === 'function') {
        dbConnection = await hubService.getGlobalConnectionByProvider('gemini');
      }
    } catch (err) {
      logger.warn(`[AIAssistant] Error resolving DB integration for gemini: ${err.message}`);
    }

    if (dbConnection) {
      // Fail closed if explicitly disabled or disconnected in database
      if (dbConnection.status !== 'connected') {
        return {
          enabled: false,
          disabledByDb: true,
          apiKey: null,
          model: defaultModel,
          sessionDurationSec: defaultDuration,
          maxDailySessions: defaultMaxSessions,
          source: 'database-disconnected',
        };
      }

      let decrypted = {};
      try {
        if (typeof hubService.decryptAll === 'function') {
          decrypted = hubService.decryptAll(dbConnection);
        } else if (Array.isArray(dbConnection.credentials)) {
          const { decryptCredential } = await import('../integrationHub/utils/crypto.util.js');
          for (const cred of dbConnection.credentials) {
            decrypted[cred.key] = decryptCredential(cred);
          }
        }
      } catch (decErr) {
        logger.error(`[AIAssistant] Failed to decrypt Gemini credentials: ${decErr.message}`);
        return {
          enabled: false,
          disabledByDb: true,
          apiKey: null,
          model: defaultModel,
          sessionDurationSec: defaultDuration,
          maxDailySessions: defaultMaxSessions,
          source: 'database-decrypt-error',
        };
      }

      const apiKey = decrypted.apiKey?.trim();
      if (!apiKey) {
        return {
          enabled: false,
          disabledByDb: true,
          apiKey: null,
          model: defaultModel,
          sessionDurationSec: defaultDuration,
          maxDailySessions: defaultMaxSessions,
          source: 'database-empty-key',
        };
      }

      const model = decrypted.model?.trim() || defaultModel;
      const chatModel = decrypted.chatModel?.trim() || defaultChatModel;
      const sessionDurationSec = Number(decrypted.sessionDurationSec) || defaultDuration;
      const maxDailySessions = Number(decrypted.maxDailySessions) || defaultMaxSessions;

      return {
        enabled: true,
        apiKey,
        model,
        chatModel,
        sessionDurationSec,
        maxDailySessions,
        source: 'database',
      };
    }

    // 3. Fallback to environment variables
    const envKey = config.aiAssistant?.geminiApiKey?.trim();
    const isEnvConfigured = Boolean(envKey);
    const isEnabled = isEnvConfigured && config.aiAssistant?.enabled !== false;

    return {
      enabled: isEnabled,
      apiKey: envKey || null,
      model: defaultModel,
      chatModel: defaultChatModel,
      sessionDurationSec: defaultDuration,
      maxDailySessions: defaultMaxSessions,
      source: 'environment',
    };
  }

  /**
   * Retrieves safe assistant configuration for the active client.
   * Never exposes internal server secrets or the master GEMINI_API_KEY.
   *
   * @param {object} user - Authenticated user context
   * @param {object} tenant - Verified tenant context
   * @returns {Promise<object>}
   */
  async getAssistantConfig(user, tenant) {
    const orgId = tenant?.orgId || user?.orgId || null;
    const runtime = await this.resolveRuntimeConfig(orgId);
    const liveEndpoint = config.aiAssistant?.liveEndpoint || 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

    return {
      enabled: runtime.enabled,
      model: runtime.model,
      chatModel: runtime.chatModel || DEFAULT_CHAT_MODEL,
      liveEndpoint,
      sessionDurationSec: runtime.sessionDurationSec,
      sessionDurationSeconds: runtime.sessionDurationSec,
      maxDailySessions: runtime.maxDailySessions,
      defaultVoice: 'jarvis_male',
      availableVoices: [
        { id: 'jarvis_male', name: 'Atlas (British Male)', gender: 'male', geminiVoice: 'Charon', rate: 0.88, pitch: 0.88 },
        { id: 'friday_female', name: 'Aria (British Female)', gender: 'female', geminiVoice: 'Aoede', rate: 0.90, pitch: 1.04 },
        { id: 'melody_female', name: 'Melody (Warm Female)', gender: 'female', geminiVoice: 'Aoede', rate: 0.96, pitch: 1.12 },
        { id: 'dynamic_male', name: 'Dynamic (Upbeat Male)', gender: 'male', geminiVoice: 'Puck', rate: 1.00, pitch: 1.00 },
        { id: 'serene_female', name: 'Serene (Calm Female)', gender: 'female', geminiVoice: 'Kore', rate: 0.88, pitch: 0.98 },
      ],
      authorizedFeatures: this.filterAuthorizedFeatures(user, tenant),
      authorizedOperations: getAuthorizedOperations(user, tenant).map(({ toolName, feature, intent, mutation, confirmationRequired }) => ({
        toolName, feature, intent, mutation, confirmationRequired,
      })),
    };
  }

  /**
   * Aggregate-only admin evaluation status. This intentionally returns neither
   * prompts, user identifiers, financial values, nor stored conversations.
   */
  getEvaluationSummary() {
    const result = runAssistantEvaluation();
    return {
      version: result.version,
      evaluatedAt: result.evaluatedAt,
      totalCases: result.totalCases,
      enabledOperations: result.enabledOperations,
      coveredOperations: result.coveredOperations,
      passed: result.passed,
      failureCount: result.failureCount,
      failureCategories: [...new Set(result.failures.map((failure) => failure.category))],
    };
  }

  /**
   * Requests a short-lived ephemeral token from Google's Gemini Live API.
   *
   * @param {object} user - Authenticated user context
   * @param {object} tenant - Verified tenant context
   * @param {object} clientContext - Safe client metadata
   * @param {string} [explicitSessionId] - Reconciled session identifier
   * @returns {Promise<object>}
   */
  async createSessionToken(user, tenant, clientContext = {}, explicitSessionId = null) {
    const orgId = tenant?.orgId || user?.orgId || null;
    const runtime = await this.resolveRuntimeConfig(orgId);

    // 1. Verify Kill Switch or disabled status
    if (runtime.killSwitched || config.aiAssistant?.enabled === false) {
      throw new HttpError(503, 'Voice assistant is currently disabled.');
    }

    if (!runtime.enabled) {
      if (runtime.disabledByDb) {
        throw new HttpError(503, 'Voice assistant integration is currently disabled in system settings.');
      }
      throw new HttpError(503, 'Voice assistant service is not configured on this server.');
    }

    // 2. Verify Resolved API Key
    const apiKey = runtime.apiKey;
    if (!apiKey) {
      logger.error('[AIAssistant] GEMINI_API_KEY is not configured on server.');
      throw new HttpError(503, 'Voice assistant service is not configured on this server.');
    }

    const sessionDurationSec = runtime.sessionDurationSec;
    const now = new Date();
    const newSessionExpireTime = new Date(now.getTime() + 60 * 1000).toISOString(); // 60s handshake window
    const expireTime = new Date(now.getTime() + sessionDurationSec * 1000).toISOString();

    const requestPayload = {
      uses: 1, // Single-use constraint
      newSessionExpireTime,
      expireTime,
    };

    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/auth_tokens';
    const activeFetch = injectedFetch || globalThis.fetch;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s upstream timeout

    const tenantId = tenant?.orgId || user?.orgId;
    const userId = user?.id || user?._id;
    const sessionId = explicitSessionId || clientContext?.sessionId || generateSessionId();

    let response;
    try {
      response = await activeFetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timeoutId);
      // Auto-release active reservation and refund daily quota on network failure
      await releaseActiveSession(tenantId, userId, { sessionId, refundDaily: true }).catch(() => {});

      if (err.name === 'AbortError') {
        logger.error('[AIAssistant] Upstream Google auth_tokens request timed out.');
        throw new HttpError(504, 'AI service provider timed out.');
      }
      logger.error(`[AIAssistant] Upstream network error connecting to Google API: ${err.message}`);
      throw new HttpError(502, 'Failed to connect to AI service provider.');
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      // Auto-release active reservation and refund daily quota on non-200 upstream response
      await releaseActiveSession(tenantId, userId, { sessionId, refundDaily: true }).catch(() => {});

      const status = response.status;
      let errorBody = '';
      try {
        errorBody = await response.text();
      } catch (e) {}

      logger.warn(`[AIAssistant] Google API error (${status}): ${errorBody.slice(0, 300)}`);

      if (status === 401 || status === 403) {
        throw new HttpError(502, 'Failed to authenticate with AI service provider.');
      }
      if (status === 429) {
        throw new HttpError(429, 'AI service provider quota exceeded. Please try again later.');
      }
      throw new HttpError(502, 'AI service provider is currently unavailable. Please try again later.');
    }

    let data;
    try {
      data = await response.json();
    } catch (parseErr) {
      logger.error('[AIAssistant] Failed to parse upstream Google auth_tokens response.');
      throw new HttpError(502, 'Invalid response received from AI service provider.');
    }

    if (!data || !data.name) {
      logger.error('[AIAssistant] Upstream Google auth_tokens response missing token name.');
      throw new HttpError(502, 'Invalid response received from AI service provider.');
    }

    logger.info('[AIAssistant] Ephemeral token provisioned successfully', {
      sessionId,
      userId,
      orgId: tenantId,
      sessionDurationSec,
    });

    const authorizedFeatures = this.filterAuthorizedFeatures(user, tenant);
    const liveEndpoint = config.aiAssistant?.liveEndpoint || 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

    return {
      sessionId,
      token: data.name,
      model: runtime.model || 'gemini-3.8-live',
      liveEndpoint,
      sessionDurationSec,
      sessionDurationSeconds: sessionDurationSec,
      expireTime: data.expireTime || expireTime,
      authorizedFeatures,
      tools: filterAuthorizedToolDeclarations(user, tenant),
    };
  }

  /**
   * Releases an active session reservation voluntarily when the user disconnects.
   *
   * @param {object} user - Authenticated user context
   * @param {object} tenant - Verified tenant context
   * @param {string} [sessionId] - Specific session ID to release
   */
  async releaseSession(user, tenant, sessionId = null) {
    const tenantId = tenant?.orgId || user?.orgId;
    const userId = user?.id || user?._id;
    return await releaseActiveSession(tenantId, userId, { sessionId });
  }

  /**
   * Constructs multimodal Gemini user parts, injecting base64 inlineData for any attachments.
   */
  async buildGeminiUserParts(message, attachments = []) {
    const parts = [];
    const textPrompt = String(message || (Array.isArray(attachments) && attachments.length > 0 ? 'Please inspect the attached image(s), extract any visible text or details, and answer my query.' : '')).slice(0, 2000);
    if (textPrompt) {
      parts.push({ text: textPrompt });
    }

    if (Array.isArray(attachments) && attachments.length > 0) {
      for (const att of attachments) {
        try {
          let mimeType = 'image/jpeg';
          let base64Data = null;

          if (typeof att === 'string') {
            const match = att.match(/^data:([^;]+);base64,(.+)$/s);
            if (match) {
              mimeType = match[1];
              base64Data = match[2];
            } else if (att.startsWith('http://') || att.startsWith('https://')) {
              try {
                const fetched = await fetch(att, { signal: AbortSignal.timeout(6000) });
                if (fetched.ok) {
                  mimeType = fetched.headers.get('content-type') || 'image/jpeg';
                  const buffer = Buffer.from(await fetched.arrayBuffer());
                  base64Data = buffer.toString('base64');
                }
              } catch (fetchErr) {
                logger.warn(`[AIAssistant] Failed to fetch remote attachment: ${fetchErr.message}`);
              }
            } else if (att.length > 100 && !att.includes('/') && !att.includes(':')) {
              base64Data = att;
            }
          } else if (att && typeof att === 'object') {
            mimeType = att.mimeType || att.type || 'image/jpeg';
            const raw = att.data || att.base64 || '';
            if (raw) {
              const match = String(raw).match(/^data:([^;]+);base64,(.+)$/s);
              if (match) {
                mimeType = match[1];
                base64Data = match[2];
              } else {
                base64Data = raw;
              }
            }
          }

          if (base64Data) {
            parts.push({
              inlineData: {
                mimeType,
                data: base64Data.replace(/[\r\n\s]+/g, ''),
              },
            });
          }
        } catch (err) {
          logger.warn(`[AIAssistant] Error preparing attachment for Gemini multimodal vision: ${err.message}`);
        }
      }
    }

    if (parts.length === 0) {
      parts.push({ text: 'Hello' });
    }

    return parts;
  }

  /** The chat reply, in the language the person wrote or spoke. */
  async generateLocalizedResponse(user, tenant, params) {
    let result = await this.generateChatResponse(user, tenant, params);
    // When amenities are on offer, show them as cards instead of a list in the text.
    const offered = result?.conversationState?.presentedAmenityObjects;
    const listsAmenities = /^Here are the available community amenities/i.test(String(result?.message || ''));
    if (Array.isArray(offered) && offered.length && listsAmenities && !result.data?.bookingTemplate) {
      const short = 'Which amenity would you like to book? Tap one below.';
      result = { ...result, message: short, reply: short, data: { ...(result.data || {}), amenityObjects: offered } };
    }
    // The same screen offered twice is one button.
    if (Array.isArray(result?.actions) && result.actions.length > 1) {
      const seen = new Set();
      const actions = result.actions.filter((a) => {
        const key = a.type === 'navigation' ? `nav:${a.route}` : `${a.type}:${a.actionId || a.route || a.label}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (actions.length !== result.actions.length) result = { ...result, actions };
    }
    const complaintForm = complaintFormFor(result);
    if (complaintForm) {
      const ask = {
        tamil: 'உங்கள் புகாரைப் பதிவு செய்ய கீழே உள்ள படிவத்தை நிரப்புங்கள்.',
        tanglish: 'Unga complaint-a raise panna keela irukura form-a fill pannunga.',
        english: 'Fill in the form below to raise your complaint.',
      }[detectLanguage(params?.message)];
      result = { ...result, message: ask, reply: ask, data: { ...(result.data || {}), complaintTemplate: complaintForm } };
    }
    const orgId = tenant?.orgId || user?.orgId || null;
    const runtime = await this.resolveRuntimeConfig(orgId);
    if (!runtime.enabled || runtime.killSwitched || !result?.message) return result;
    // The form's own sentence is already written in the right language.
    const text = complaintForm ? result.message : await toUserLanguage(result.message, params?.message, runtime.apiKey);
    return text === result.message ? result : { ...result, message: text, reply: text };
  }

  /**
   * Generates a text response for the unified assistant with multi-turn live data retrieval.
   * Returns a unified response contract: { message, actions, data, status, requestId }.
   *
   * @param {object} user - Authenticated user context
   * @param {object} tenant - Verified tenant context
   * @param {object} params - { message, history, context }
   * @returns {Promise<object>}
   */
  async generateChatResponse(userOrOptions, tenantParam, paramsParam) {
    let user, tenant, params;
    if (userOrOptions && typeof userOrOptions === 'object' && ('message' in userOrOptions || 'user' in userOrOptions) && !tenantParam) {
      user = userOrOptions.user;
      tenant = userOrOptions.tenant;
      params = {
        message: userOrOptions.message,
        history: userOrOptions.history || [],
        context: userOrOptions.context || {},
        attachments: userOrOptions.attachments || [],
      };
    } else {
      user = userOrOptions;
      tenant = tenantParam;
      params = paramsParam || {};
    }
    let { message } = params;
    const { history = [], context = {}, attachments = [] } = params;

    const correlationId = context?.requestId || `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const orgId = tenant?.orgId || user?.orgId || null;
    const runtime = await this.resolveRuntimeConfig(orgId);

    const authorizedFeatures = this.filterAuthorizedFeatures(user, tenant);
    const featureDescriptions = authorizedFeatures
      .map((f) => `- ${f.name} (ID: "${f.id}"): ${f.description || f.name}`)
      .join('\n');

    const referenceDate = context?.referenceDate ? new Date(context.referenceDate) : new Date();

    // A form that is half filled keeps the person's own words.
    const spokenMessage = message;
    const midForm = Boolean(context?.conversationState?.missingFields?.length);
    if (!midForm && !attachments.length) {
      const adminReply = answerAdminRequest(message, authorizedFeatures, Array.isArray(user?.permissions) ? user.permissions : null);
      if (adminReply) {
        return { ...adminReply, conversationState: sanitizeConversationState(context?.conversationState || null), requestId: correlationId };
      }
      // The rules read the plain English form; the model is given the person's own words.
      message = rephraseQuery(message);
    }

    const llmAvailable = Boolean(runtime.enabled && runtime.apiKey && !runtime.killSwitched && config.aiAssistant?.enabled !== false);
    const compoundParts = llmAvailable ? null : splitCompoundQuery(message);
    if (compoundParts && compoundParts.length >= 2) {
      logger.info(`[AIAssistant] Compound multi-intent detected (${compoundParts.length} sub-intents): ${compoundParts.map((p) => p.intent).join(', ')}`);
      return await this.processMultiIntentCompoundRequest(
        user,
        tenant,
        compoundParts,
        authorizedFeatures,
        correlationId
      );
    }

    let conversationState = analyzeConversationTurn(
      message,
      context?.conversationState,
      history,
      referenceDate,
      { user, tenant, authorizedFeatures, attachments }
    );

    // A question such as "how do I book the court?" must be answered, not turned into a form.
    // The rule engine's own reading is kept for the case where no model can be reached.
    const ruleState = conversationState;
    if (llmAvailable && ['clarification', 'navigating'].includes(conversationState.interactionType) && (isOpenQuestion(message) || (!midForm && isQuestion(spokenMessage)))) {
      const previous = { ...(context?.conversationState || {}) };
      for (const key of ['nextQuestion', 'missingFields', 'options', 'interactiveConfig', 'selectedOptions', 'creationTemplate', 'complaintTemplate', 'bookingTemplate', 'visitorTemplate', 'targetRoute', 'targetName']) {
        delete previous[key];
      }
      conversationState = { ...previous, interactionType: 'answering' };
    }

    // If permission was denied by conversation analysis, return clear rejection immediately
    if (conversationState.interactionType === 'permission_denied') {
      const denialMessage = conversationState.denialReason || conversationState.nextQuestion || conversationState.message || "Your assigned role does not currently have permission to access this feature. Please contact your community administrator if you require access.";
      return {
        message: denialMessage,
        reply: denialMessage,
        actions: [],
        data: {
          permissionDenied: true,
          authorized: false,
          permittedAlternatives: conversationState.permittedAlternatives || [],
        },
        status: 'permission_denied',
        actionProposal: null,
        conversationState: sanitizeConversationState(conversationState),
      };
    }

    // If navigation action is pending (e.g. archetype chosen, moving immediately to 5-step wizard)
    if (conversationState?.interactionType === 'navigating' && conversationState.targetRoute) {
      const navAction = {
        type: 'navigation',
        title: conversationState.targetName || 'Open Creation Form',
        route: conversationState.targetRoute,
        targetName: conversationState.targetName || 'Open Creation Form',
        label: conversationState.targetName || 'Open Creation Form',
      };
      const message = conversationState.nextQuestion || `Opening ${conversationState.targetName || 'creation wizard'}...`;
      return {
        message,
        reply: message,
        actions: [navAction],
        toolCall: {
          targetRoute: conversationState.targetRoute,
          targetName: conversationState.targetName || 'Open Creation Form',
        },
        data: {
          interactionType: 'navigating',
          autoNavigate: true,
          targetRoute: conversationState.targetRoute,
          targetName: conversationState.targetName || 'Open Creation Form',
          ...(conversationState.creationTemplate ? { creationTemplate: conversationState.creationTemplate } : {}),
        },
        status: 'navigating',
        autoNavigate: true,
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // If user asked to book an amenity without specifying a facility, dynamically fetch active community amenities catalog
    if (conversationState?.interactionType !== 'answering' && conversationState?.activeIntent === 'amenity_booking' && !conversationState?.collectedDetails?.amenityName) {
      const catalogRes = await executeAssistantTool(user, tenant, 'get_amenities_catalog', {}, authorizedFeatures);
      const amenities = (catalogRes?.data?.amenities || []);
      conversationState.presentedAmenities = amenities.map((a) => a.name);
      conversationState.presentedAmenityObjects = amenities.map((a) => {
        const aId = String(a.id || a._id);
        return {
          id: aId,
          name: a.name,
          archetype: a.archetype,
          category: a.category || a.type || 'Facility',
          pricing: a.pricing || (a.pricing?.rate ? `₹${a.pricing.rate}/hr` : 'Free'),
          operationalHours: a.operationalHours || (a.operatingHours ? `${a.operatingHours.open} - ${a.operatingHours.close}` : '06:00 - 22:00'),
          capacity: a.capacity || 10,
          image: a.image || null,
          route: `/(resident)/amenities/booking/${aId}`,
        };
      });

      conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

      let reply = '';
      if (amenities.length > 0) {
        reply = `Here are the available community amenities you can book:\n` +
          amenities.map((a, i) => `${i + 1}. ${a.name} (${a.category || a.type || 'Facility'})`).join('\n') +
          `\n\nWhich amenity would you like to book` +
          (conversationState?.collectedDetails?.headcount ? ` for ${conversationState.collectedDetails.headcount === 2 ? 'two people' : `${conversationState.collectedDetails.headcount} members`}` : '') +
          `?`;
      } else {
        reply = 'There are currently no active amenities listed in your community catalog. Which amenity would you like to book, and for what date and time?';
        conversationState.presentedAmenities = [];
      }
      conversationState.nextQuestion = reply;
    } else if (conversationState?.interactionType !== 'answering' && conversationState?.activeIntent === 'amenity_booking' && conversationState?.collectedDetails?.amenityName && !conversationState.bookingTemplate) {
      const amenityName = conversationState.collectedDetails.amenityName;
      const targetDate = conversationState.collectedDetails.date || new Date(Date.now() + 86400000).toISOString().split('T')[0];
      const slotRes = await executeAssistantTool(
        user,
        tenant,
        'get_amenity_available_slots',
        { amenityName, date: targetDate, headcount: conversationState?.collectedDetails?.headcount },
        authorizedFeatures
      );
      if (slotRes?.success) {
        const d = slotRes.data;
        const openSlots = d.availableSlots || [];
        let reply = '';
        if (openSlots.length > 0) {
          const opHours = d.operatingHours || d.bookingTemplate?.operatingHours || '06:00 - 22:00';
          reply = `${d.name} on ${d.date} (${d.pricing || d.bookingTemplate?.pricingDisplay || 'Free'}). Choose a time below.`;
        } else {
          reply = `All booking slots for ${d.name} on ${d.date} are currently fully booked. Would you like to check tomorrow or pick another date?`;
        }
        conversationState.presentedSlots = openSlots;
        applyBookingRequest(d.bookingTemplate, conversationState.collectedDetails);
        conversationState.bookingTemplate = d.bookingTemplate;
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        conversationState.nextQuestion = reply;
      }
    }

    // If clarification question is pending (e.g. archetype chosen, details incomplete, or multi-turn checklist)
    if (conversationState?.interactionType === 'clarification' && conversationState.nextQuestion) {
      const actions = [];
      let toolCall = null;
      if (conversationState.targetRoute) {
        const navAction = {
          type: 'navigation',
          title: conversationState.targetName || 'Open Form',
          route: conversationState.targetRoute,
          targetName: conversationState.targetName || 'Open Form',
          label: conversationState.targetName || 'Open Form',
        };
        actions.push(navAction);
        toolCall = {
          targetRoute: conversationState.targetRoute,
          targetName: conversationState.targetName || 'Open Form',
        };
      }
      return {
        message: conversationState.nextQuestion,
        reply: conversationState.nextQuestion,
        actions,
        toolCall,
        data: {
          ...(conversationState.options ? { options: conversationState.options } : {}),
          ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          ...(conversationState.selectedOptions ? { selectedOptions: conversationState.selectedOptions } : {}),
          ...(conversationState.creationTemplate ? { creationTemplate: conversationState.creationTemplate } : {}),
          ...(conversationState.complaintTemplate ? { complaintTemplate: conversationState.complaintTemplate } : {}),
          ...(conversationState.bookingTemplate ? { bookingTemplate: conversationState.bookingTemplate } : {}),
          ...(conversationState.visitorTemplate ? { visitorTemplate: conversationState.visitorTemplate } : {}),
          interactionType: 'clarification',
        },
        creationTemplate: conversationState.creationTemplate,
        complaintTemplate: conversationState.complaintTemplate,
        bookingTemplate: conversationState.bookingTemplate,
        visitorTemplate: conversationState.visitorTemplate,
        options: conversationState.options,
        interactiveConfig: conversationState.interactiveConfig,
        status: 'clarification',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    if (runtime.killSwitched || config.aiAssistant?.enabled === false) {
      throw new HttpError(503, 'AI Assistant is currently disabled.');
    }
    if (!runtime.enabled || !runtime.apiKey) {
      if (runtime.disabledByDb) {
        throw new HttpError(503, 'AI Assistant integration is currently disabled in system settings.');
      }
      logger.info('[AIAssistant] Upstream cloud API key not configured; invoking deterministic domain fallback engine.');
      return await this.generateDeterministicFallbackResponse(
        user,
        tenant,
        message,
        conversationState,
        authorizedFeatures,
        correlationId
      );
    }

    const contextGuidance = buildPromptContextInstruction(conversationState, referenceDate, user, tenant);
    const systemInstruction = buildAIAssistantSystemInstruction(contextGuidance, featureDescriptions);

    const tools = [{ functionDeclarations: filterAuthorizedToolDeclarations(user, tenant) }];

    const contents = buildHistoryContents(history, spokenMessage);
    const userParts = await this.buildGeminiUserParts(spokenMessage, attachments);
    contents.push({ role: 'user', parts: userParts });

    // Pre-execution of deterministic confirmed or cancelled pending action
    let preExecutedActionResult = null;
    const initialActions = [];
    let initialData = null;

    if (conversationState.actionConfirmed && conversationState.pendingAction?.id) {
      const result = await executeAssistantTool(
        user,
        tenant,
        'confirm_pending_action',
        {
          actionId: conversationState.pendingAction.id,
          confirmationToken: conversationState.pendingAction.confirmationToken,
        },
        authorizedFeatures
      );
      preExecutedActionResult = result;
      if (result.action) initialActions.push(result.action);
      if (result.data) initialData = { ...result.data };
      conversationState.awaitingConfirmation = false;
      conversationState.pendingAction = null;
      conversationState.actionConfirmed = false;
      conversationState.workflow = 'idle';
      conversationState.interactionType = result.success ? 'answering' : 'clarification';
    } else if (conversationState.actionCancelled && conversationState.pendingAction?.id) {
      const result = await executeAssistantTool(
        user,
        tenant,
        'cancel_pending_action',
        {
          actionId: conversationState.pendingAction.id,
        },
        authorizedFeatures
      );
      preExecutedActionResult = result;
      if (result.action) initialActions.push(result.action);
      if (result.data) initialData = { ...result.data };
      conversationState.awaitingConfirmation = false;
      conversationState.pendingAction = null;
      conversationState.actionCancelled = false;
      conversationState.workflow = 'idle';
      conversationState.interactionType = 'answering';
    }

    if (preExecutedActionResult) {
      contents.push({
        role: 'user',
        parts: [
          {
            text: preExecutedActionResult.success
              ? `[System Note: The resident confirmed this action and the backend executed it with real verified success. Result data: ${JSON.stringify(preExecutedActionResult.data)}. Summarize the outcome warmly and clearly to the resident, referencing confirmed details and any issued reference IDs or short keys.]`
              : `[System Note: The resident attempted to confirm or cancel the action, but execution failed with error: "${preExecutedActionResult.error}". Explain this error clearly and do not claim that the operation succeeded.]`,
          },
        ],
      });
    }

    const modelsToTry = getChatModelChain(runtime.chatModel);

    const activeFetch = injectedFetch || globalThis.fetch;
    let lastError = null;

    for (const model of modelsToTry) {
      const cleanModel = model.replace(/^models\//, '');
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${runtime.apiKey}`;

      try {
        let turn = 0;
        const maxTurns = 5;
        let finalReply = '';
        let lastExecutedToolName = null;
        const collectedActions = [...initialActions];
        let collectedData = initialData ? { ...initialData } : null;

        while (turn < maxTurns) {
          turn += 1;
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 20000);

          const send = () => activeFetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildGenerateRequest(cleanModel, { systemInstruction, contents, tools })),
            signal: controller.signal,
          });
          let response = await send();
          // "Busy" from the provider usually clears within a second.
          if (response.status === 503) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            response = await send();
          }
          clearTimeout(timeoutId);

          if (!response.ok) {
            const errText = await response.text().catch(() => '');
            logger.warn(`[AIAssistant] Chat model ${cleanModel} returned ${response.status}: ${errText.slice(0, 150)}`);
            // Fail-fast on 400 (Bad Request), 401 (Unauthorized), 403 (Forbidden) without looping through remaining models
            if (response.status === 400 || response.status === 401 || response.status === 403) {
              throw new HttpError(response.status === 400 ? 400 : 502, `AI service provider rejected request: ${errText.slice(0, 100)}`);
            }
            if (response.status === 404 || response.status === 503) {
              throw new Error(`Model ${cleanModel} unavailable (status ${response.status})`);
            }
            throw new HttpError(response.status === 429 ? 429 : 502, 'AI service provider error');
          }

          const data = await response.json();
          const candidate = data?.candidates?.[0];
          const parts = candidate?.content?.parts || [];

          let hasFunctionCall = false;
          const functionCalls = [];

          for (const p of parts) {
            if (p.text && !p.thought) finalReply += p.text;
            if (p.functionCall) {
              hasFunctionCall = true;
              functionCalls.push(p.functionCall);
            }
          }

          if (!hasFunctionCall || functionCalls.length === 0) {
            break; // Finished: model generated text without needing further tools
          }

          // Execute tool call(s) and provide function response back to Gemini for final conversational synthesis
          const functionResponseParts = [];

          for (const fc of functionCalls) {
            lastExecutedToolName = fc.name;
            const toolResult = await executeAssistantTool(user, tenant, fc.name, fc.args || {}, authorizedFeatures);

            if (toolResult.action) {
              collectedActions.push(toolResult.action);
            }
            if (toolResult.data) {
              collectedData = { ...(collectedData || {}), ...toolResult.data };
            }

            if (toolResult.data?.proposalReady) {
              conversationState.awaitingConfirmation = true;
              conversationState.pendingAction = {
                id: toolResult.data.actionId,
                actionType: toolResult.data.actionType,
                confirmationToken: toolResult.data.confirmationToken,
                summary: toolResult.data.summary,
                title: toolResult.action?.title || toolResult.data.summary,
                route: toolResult.action?.route || '',
                confirmLabel: toolResult.action?.confirmLabel,
                cancelLabel: toolResult.action?.cancelLabel || 'Cancel',
                details: toolResult.action?.details,
                paymentOptions: toolResult.action?.paymentOptions,
                message: toolResult.data?.message,
              };
              conversationState.interactionType = 'confirmation';
            }
            if (fc.name === 'confirm_pending_action' || fc.name === 'cancel_pending_action') {
              conversationState.awaitingConfirmation = false;
              conversationState.pendingAction = null;
              conversationState.interactionType = 'answering';
            }

            functionResponseParts.push({
              functionResponse: {
                ...(fc.id ? { id: fc.id } : {}),
                name: fc.name,
                response: {
                  output: toolResult.data || { success: toolResult.success, error: toolResult.error },
                },
              },
            });
          }

          // Retain complete model content (including cryptographic thoughtSignature and call IDs)
          // and push tool execution results with role: 'user' per modern Google Gemini API specification
          contents.push(candidate.content);
          contents.push({ role: 'user', parts: functionResponseParts });
        }

        // If the model called a navigation tool and provided no text, produce a conversational confirmation
        if (!finalReply.trim()) {
          if (conversationState?.activeIntent === 'amenity_booking' && !conversationState?.collectedDetails?.amenityName) {
            const catalogRes = await executeAssistantTool(user, tenant, 'get_amenities_catalog', {}, authorizedFeatures);
            const amenities = (catalogRes?.data?.amenities || []).map(a => a.name);
            conversationState.presentedAmenities = amenities;
            conversationState.presentedAmenityObjects = (catalogRes?.data?.amenities || []).map((a) => {
              const aId = String(a.id || a._id);
              return {
                id: aId,
                name: a.name,
                archetype: a.archetype,
                category: a.category || a.type || 'Facility',
                pricing: a.pricing || 'Free',
                operationalHours: a.operationalHours || '06:00 - 22:00',
                capacity: a.capacity || 10,
                image: a.image || null,
                route: `/(resident)/amenities/booking/${aId}`,
              };
            });
            conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

      let reply = '';
      if (amenities.length > 0) {
        reply = `Here are the available community amenities you can book:\n` +
          amenities.map((name, i) => `${i + 1}. ${name}`).join('\n') +
          `\n\nWhich amenity would you like to book` +
          (conversationState.collectedDetails?.headcount ? ` for ${conversationState.collectedDetails.headcount === 2 ? 'two people' : `${conversationState.collectedDetails.headcount} members`}` : '') +
          (conversationState.collectedDetails?.dateLabel ? ` ${conversationState.collectedDetails.dateLabel.toLowerCase()}` : '') +
          (conversationState.collectedDetails?.timePreference ? ` in the ${conversationState.collectedDetails.timePreference}` : '') +
          `?`;
      } else {
        reply = 'There are currently no active amenities listed in your community catalog. Which amenity would you like to book, and for what date and time?';
        conversationState.presentedAmenities = [];
      }

      conversationState.nextQuestion = reply;

      return {
        message: reply,
        reply,
        actions: catalogRes?.action ? [catalogRes.action] : [],
        toolCall: catalogRes?.action ? { targetRoute: catalogRes.action.route, targetName: catalogRes.action.targetName } : null,
        data: {
          interactionType: 'clarification',
          workflow: conversationState.workflow,
          missingFields: conversationState.missingFields,
          collectedDetails: conversationState.collectedDetails,
          amenities,
        },
        status: 'clarification',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    if (conversationState?.interactionType === 'clarification' && conversationState.nextQuestion) {
            finalReply = conversationState.nextQuestion;
          } else if (lastExecutedToolName && collectedData) {
            finalReply = synthesizeDataResponse(lastExecutedToolName, collectedData, conversationState?.collectedDetails || {});
          } else if (collectedActions.length > 0) {
            const firstAction = collectedActions[0];
            if (firstAction.type === 'confirmation') {
              finalReply = `I've prepared ${firstAction.title || 'the proposal'} for you. Please review the details below and tap Confirm to proceed.`;
            } else if (firstAction.type === 'action_result') {
              finalReply = firstAction.message || 'The action was executed successfully.';
            } else {
              finalReply = `I found ${firstAction.targetName || 'the requested section'} for you. Tap the card below to open it.`;
            }
          } else {
            finalReply = 'How else can I assist you with your community today?';
          }
        }

        // Map primary tool call for backward compatibility with previous clients/tests
        const primaryTool = collectedActions.length > 0
          ? {
              name: 'navigate_to_screen',
              args: { screenId: collectedActions[0].screenId },
              targetName: collectedActions[0].targetName,
              targetRoute: collectedActions[0].route,
              category: collectedActions[0].category,
            }
          : null;

        return {
          message: finalReply.trim(),
          reply: finalReply.trim(), // backward compatibility
          actions: collectedActions,
          toolCall: primaryTool, // backward compatibility
          data: {
            ...(collectedData || {}),
            ...(conversationState?.options ? { options: conversationState.options } : {}),
            ...(conversationState?.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
            ...(conversationState?.selectedOptions ? { selectedOptions: conversationState.selectedOptions } : {}),
            ...(conversationState?.creationTemplate ? { creationTemplate: conversationState.creationTemplate } : {}),
            ...(conversationState?.complaintTemplate ? { complaintTemplate: conversationState.complaintTemplate } : {}),
            ...(conversationState?.bookingTemplate ? { bookingTemplate: conversationState.bookingTemplate } : {}),
            ...(conversationState?.visitorTemplate ? { visitorTemplate: conversationState.visitorTemplate } : {}),
            interactionType: conversationState?.interactionType,
          },
          creationTemplate: conversationState?.creationTemplate,
          complaintTemplate: conversationState?.complaintTemplate,
          bookingTemplate: conversationState?.bookingTemplate,
          visitorTemplate: conversationState?.visitorTemplate,
          options: conversationState?.options,
          interactiveConfig: conversationState?.interactiveConfig,
          status: conversationState?.interactionType === 'clarification' ? 'clarification' : 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      } catch (err) {
        lastError = err;
        if (err.name === 'AbortError') {
          logger.warn(`[AIAssistant] Chat model ${cleanModel} request timed out`);
          continue;
        }
      }
    }

    // If a confirmed or cancelled pending action was already executed deterministically before the LLM call,
    // return its verified execution result directly rather than falling back to conversational re-evaluation
    if (preExecutedActionResult) {
      const summaryMsg =
        preExecutedActionResult.data?.message ||
        preExecutedActionResult.message ||
        (preExecutedActionResult.cancelled
          ? 'The pending request was cancelled. No changes were made.'
          : 'Action executed successfully.');
      return {
        message: summaryMsg,
        reply: summaryMsg,
        actions: initialActions,
        toolCall: initialActions.length > 0 ? { targetRoute: initialActions[0].route, targetName: initialActions[0].targetName } : null,
        data: initialData || preExecutedActionResult.data,
        status: preExecutedActionResult.success ? 'success' : 'clarification',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // If upstream cloud LLM failed (e.g. 403 quota/billing, 404 deprecated models, timeout, or network down),
    // execute deterministic domain tools and synthesize a conversational response so resident chat never fails with an error bubble.
    logger.warn(`[AIAssistant] Upstream cloud model generation unavailable (${lastError?.message || 'all models exhausted'}); invoking deterministic domain fallback engine.`);
    const offlineParts = splitCompoundQuery(message);
    if (offlineParts && offlineParts.length >= 2) {
      return await this.processMultiIntentCompoundRequest(user, tenant, offlineParts, authorizedFeatures, correlationId);
    }
    return await this.generateDeterministicFallbackResponse(
      user,
      tenant,
      message,
      ruleState,
      authorizedFeatures,
      correlationId
    );
  }

  /**
   * Streams a text response for the unified assistant using Server-Sent Events (SSE).
   *
   * @param {object} user - Authenticated user context
   * @param {object} tenant - Verified tenant context
   * @param {object} params - { message, history, context }
   * @param {object} res - Express response stream
   * @param {AbortSignal} abortSignal - Client request abort signal
   */
  async streamChatResponse(user, tenant, { message, history = [], context = {}, attachments = [] }, res, abortSignal) {
    const correlationId = context?.requestId || `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const orgId = tenant?.orgId || user?.orgId || null;
    const runtime = await this.resolveRuntimeConfig(orgId);

    const authorizedFeatures = this.filterAuthorizedFeatures(user, tenant);
    const featureDescriptions = authorizedFeatures
      .map((f) => `- ${f.name} (ID: "${f.id}"): ${f.description || f.name}`)
      .join('\n');

    const referenceDate = context?.referenceDate ? new Date(context.referenceDate) : new Date();

    const spokenMessage = message;
    const midForm = Boolean(context?.conversationState?.missingFields?.length);
    if (!midForm && !attachments.length) {
      // The rules read the plain English form; the model is given the person's own words.
      message = rephraseQuery(message);
    }

    const llmAvailable = Boolean(runtime.enabled && runtime.apiKey && !runtime.killSwitched && config.aiAssistant?.enabled !== false);
    const compoundParts = llmAvailable ? null : splitCompoundQuery(message);
    if (compoundParts && compoundParts.length >= 2) {
      logger.info(`[AIAssistant] Compound multi-intent detected (${compoundParts.length} sub-intents): ${compoundParts.map((p) => p.intent).join(', ')}`);
      const compoundResult = await this.processMultiIntentCompoundRequest(
        user,
        tenant,
        compoundParts,
        authorizedFeatures,
        correlationId
      );
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
      }
      const replyText = compoundResult.message || compoundResult.reply || '';
      res.write(`data: ${JSON.stringify({
        type: 'chunk',
        chunk: replyText,
      })}\n\n`);
      res.write(`data: ${JSON.stringify({
        type: 'done',
        message: replyText,
        actions: compoundResult.actions || [],
        data: compoundResult.data || {},
        status: compoundResult.status || 'success',
        conversationState: sanitizeConversationState(context?.conversationState || null),
        requestId: correlationId,
      })}\n\n`);
      res.end();
      return;
    }

    let conversationState = analyzeConversationTurn(
      message,
      context?.conversationState,
      history,
      referenceDate,
      { user, tenant, authorizedFeatures, attachments }
    );

    if (conversationState.interactionType === 'permission_denied') {
      const denialMessage = conversationState.denialReason || conversationState.nextQuestion || conversationState.message || "Your assigned role does not currently have permission to access this feature. Please contact your community administrator if you require access.";
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.write('data: ' + JSON.stringify({
        text: denialMessage,
        isDone: true,
        actions: [],
        data: { permissionDenied: true, authorized: false, permittedAlternatives: conversationState.permittedAlternatives || [] },
        conversationState: sanitizeConversationState(conversationState),
      }) + '\n\n');
      res.end();
      return;
    }

    if (runtime.killSwitched || config.aiAssistant?.enabled === false) {
      res.status(503).json({ success: false, message: 'AI Assistant is currently disabled.' });
      return;
    }
    if (!runtime.enabled || !runtime.apiKey) {
      logger.info('[AIAssistant] Upstream cloud API key not configured for stream; using deterministic domain fallback engine.');
      const fallback = await this.generateDeterministicFallbackResponse(user, tenant, message, conversationState, authorizedFeatures, correlationId);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.write('data: ' + JSON.stringify({ text: fallback.message, isDone: true, actions: fallback.actions, data: fallback.data, conversationState: fallback.conversationState }) + '\n\n');
      res.end();
      return;
    }

    const contextGuidance = buildPromptContextInstruction(conversationState, referenceDate, user, tenant);
    const systemInstruction = buildAIAssistantSystemInstruction(contextGuidance, featureDescriptions);

    const tools = [{ functionDeclarations: filterAuthorizedToolDeclarations(user, tenant) }];

    const contents = buildHistoryContents(history, spokenMessage);
    const userParts = await this.buildGeminiUserParts(spokenMessage, attachments);
    contents.push({ role: 'user', parts: userParts });

    // Pre-execution of deterministic confirmed or cancelled pending action
    let preExecutedActionResult = null;
    const initialActions = [];
    let initialData = null;

    if (conversationState.actionConfirmed && conversationState.pendingAction?.id) {
      const result = await executeAssistantTool(
        user,
        tenant,
        'confirm_pending_action',
        {
          actionId: conversationState.pendingAction.id,
          confirmationToken: conversationState.pendingAction.confirmationToken,
        },
        authorizedFeatures
      );
      preExecutedActionResult = result;
      if (result.action) initialActions.push(result.action);
      if (result.data) initialData = { ...result.data };
      conversationState.awaitingConfirmation = false;
      conversationState.pendingAction = null;
      conversationState.actionConfirmed = false;
      conversationState.workflow = 'idle';
      conversationState.interactionType = result.success ? 'answering' : 'clarification';
    } else if (conversationState.actionCancelled && conversationState.pendingAction?.id) {
      const result = await executeAssistantTool(
        user,
        tenant,
        'cancel_pending_action',
        {
          actionId: conversationState.pendingAction.id,
        },
        authorizedFeatures
      );
      preExecutedActionResult = result;
      if (result.action) initialActions.push(result.action);
      if (result.data) initialData = { ...result.data };
      conversationState.awaitingConfirmation = false;
      conversationState.pendingAction = null;
      conversationState.actionCancelled = false;
      conversationState.workflow = 'idle';
      conversationState.interactionType = 'answering';
    }

    if (preExecutedActionResult) {
      contents.push({
        role: 'user',
        parts: [
          {
            text: preExecutedActionResult.success
              ? `[System Note: The resident confirmed this action and the backend executed it with real verified success. Result data: ${JSON.stringify(preExecutedActionResult.data)}. Summarize the outcome warmly and clearly to the resident, referencing confirmed details and any issued reference IDs or short keys.]`
              : `[System Note: The resident attempted to confirm or cancel the action, but execution failed with error: "${preExecutedActionResult.error}". Explain this error clearly and do not claim that the operation succeeded.]`,
          },
        ],
      });
    }

    const modelsToTry = getChatModelChain(runtime.chatModel);

    const activeFetch = injectedFetch || globalThis.fetch;

    for (const model of modelsToTry) {
      const cleanModel = model.replace(/^models\//, '');
      const nonStreamEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${runtime.apiKey}`;
      const streamEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:streamGenerateContent?alt=sse&key=${runtime.apiKey}`;

      try {
        const collectedActions = [...initialActions];
        let collectedData = initialData ? { ...initialData } : null;

        // Step 1: Pre-flight check and multi-turn tool chaining using generateContent
        let preflightTurn = 0;
        const maxPreflightTurns = 2;

        while (preflightTurn < maxPreflightTurns) {
          preflightTurn += 1;
          const preflightController = new AbortController();
          const preflightTimer = setTimeout(() => preflightController.abort(), 12000);
          if (abortSignal) abortSignal.addEventListener('abort', () => preflightController.abort());

          const preflightRes = await activeFetch(nonStreamEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildGenerateRequest(cleanModel, { systemInstruction, contents, tools })),
            signal: preflightController.signal,
          });
          clearTimeout(preflightTimer);

          if (!preflightRes.ok) {
            if (preflightRes.status === 404 || preflightRes.status === 503) break;
            res.status(preflightRes.status === 429 ? 429 : 502).json({
              success: false,
              message: 'AI service provider error',
            });
            return;
          }

          const preflightJson = await preflightRes.json();
          const candidate = preflightJson?.candidates?.[0];
          const candidateParts = candidate?.content?.parts || [];
          const functionCalls = candidateParts.filter((p) => Boolean(p.functionCall));

          if (functionCalls.length === 0) {
            break;
          }

          const functionResponseParts = [];

          for (const fcPart of functionCalls) {
            const fc = fcPart.functionCall;
            const toolResult = await executeAssistantTool(user, tenant, fc.name, fc.args || {}, authorizedFeatures);

            if (toolResult.action) collectedActions.push(toolResult.action);
            if (toolResult.data) collectedData = { ...(collectedData || {}), ...toolResult.data };

            if (toolResult.data?.proposalReady) {
              conversationState.awaitingConfirmation = true;
              conversationState.pendingAction = {
                id: toolResult.data.actionId,
                actionType: toolResult.data.actionType,
                confirmationToken: toolResult.data.confirmationToken,
                summary: toolResult.data.summary,
                title: toolResult.action?.title || toolResult.data.summary,
                route: toolResult.action?.route || '',
                confirmLabel: toolResult.action?.confirmLabel,
                cancelLabel: toolResult.action?.cancelLabel || 'Cancel',
                details: toolResult.action?.details,
                paymentOptions: toolResult.action?.paymentOptions,
                message: toolResult.data?.message,
              };
              conversationState.interactionType = 'confirmation';
            }
            if (fc.name === 'confirm_pending_action' || fc.name === 'cancel_pending_action') {
              conversationState.awaitingConfirmation = false;
              conversationState.pendingAction = null;
              conversationState.interactionType = 'answering';
            }

            functionResponseParts.push({
              functionResponse: {
                ...(fc.id ? { id: fc.id } : {}),
                name: fc.name,
                response: {
                  output: toolResult.data || { success: toolResult.success, error: toolResult.error },
                },
              },
            });
          }

          contents.push(candidate.content);
          contents.push({ role: 'user', parts: functionResponseParts });
        }

        // Step 2: Stream final conversational answer
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 20000);
        if (abortSignal) abortSignal.addEventListener('abort', () => controller.abort());

        const response = await activeFetch(streamEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildGenerateRequest(cleanModel, { systemInstruction, contents, tools })),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
          if (response.status === 404 || response.status === 503) continue;
          res.status(response.status === 429 ? 429 : 502).json({
            success: false,
            message: 'AI service provider error during streaming',
          });
          return;
        }

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullAnswer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.replace(/^data:\s*/, '');
            if (!jsonStr || jsonStr === '[DONE]') continue;

            try {
              const parsed = JSON.parse(jsonStr);
              const parts = parsed?.candidates?.[0]?.content?.parts || [];
              for (const p of parts) {
                if (p.text && !p.thought) {
                  fullAnswer += p.text;
                  res.write(`data: ${JSON.stringify({ type: 'chunk', text: p.text })}\n\n`);
                }
              }
            } catch {}
          }
        }

        res.write(
          `data: ${JSON.stringify({
            type: 'done',
            message: fullAnswer.trim(),
            actions: collectedActions,
            data: collectedData,
            status: conversationState?.interactionType === 'clarification' ? 'clarification' : 'success',
            conversationState: sanitizeConversationState(conversationState),
            requestId: correlationId,
          })}\n\n`
        );
        res.end();
        return;
      } catch (err) {
        if (abortSignal?.aborted) {
          res.end();
          return;
        }
        logger.warn(`[AIAssistant] Stream model ${cleanModel} error: ${err.message}`);
      }
    }

    if (!res.headersSent) {
      logger.info('[AIAssistant] Upstream cloud model streaming unavailable; invoking deterministic domain fallback engine.');
      const fallback = await this.generateDeterministicFallbackResponse(
        user,
        tenant,
        message,
        conversationState,
        authorizedFeatures,
        correlationId
      );
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      const fallbackText = fallback.message || fallback.reply || '';
      res.write(`data: ${JSON.stringify({
        type: 'chunk',
        chunk: fallbackText,
      })}\n\n`);
      res.write(`data: ${JSON.stringify({
        type: 'done',
        message: fallbackText,
        actions: fallback.actions || [],
        data: fallback.data || {},
        status: fallback.status || 'success',
        conversationState: sanitizeConversationState(fallback.conversationState || conversationState),
        requestId: correlationId,
      })}\n\n`);
      res.end();
      return;
    } else {
      res.end();
    }
  }

  /**
   * Securely executes an assistant tool directly for voice socket or REST clients.
   *
   * @param {object} user - Authenticated user context
   * @param {object} tenant - Verified tenant context
   * @param {string} toolName - Declared tool name
   * @param {object} toolArgs - Tool arguments
   * @returns {Promise<object>}
   */

  /**
   * Orchestrates processing of compound multi-intent user requests.
   * Splits the utterance into independent sub-queries, executes each against server-side RBAC,
   * gathers tool results, and returns a unified multi-section markdown response.
   */
  async processMultiIntentCompoundRequest(user, tenant, subQueries, authorizedFeatures, correlationId) {
    const results = [];
    const collectedActions = [];
    const combinedData = {};

    for (let i = 0; i < subQueries.length; i++) {
      const { query, intent } = subQueries[i];
      const turnState = analyzeConversationTurn(
        query,
        null,
        [],
        new Date(),
        { user, tenant, authorizedFeatures }
      );

      if (turnState.interactionType === 'permission_denied') {
        results.push({
          operationId: intent,
          title: `Request ${i + 1}`,
          content: turnState.denialReason || "You don't have permission to perform this operation.",
          authorized: false,
          missingFields: turnState.missingFields || [],
          resultCategory: 'permission_denied',
          actionState: 'not_started',
        });
        continue;
      }

      const subRes = await this.generateDeterministicFallbackResponse(
        user,
        tenant,
        query,
        turnState,
        authorizedFeatures,
        `${correlationId}_sub${i + 1}`
      );

      if (subRes) {
        if (Array.isArray(subRes.actions)) {
          collectedActions.push(...subRes.actions);
        }
        if (subRes.data) {
          combinedData[`intent_${intent}`] = subRes.data;
        }

        let sectionTitle = `Part ${i + 1}`;
        if (intent === 'resident_dues') sectionTitle = 'Invoices & Dues';
        else if (intent === 'community_finance') sectionTitle = 'Community Finance';
        else if (intent === 'amenity_availability') sectionTitle = 'Amenity Availability';
        else if (intent === 'amenity_inquiry') sectionTitle = 'Amenity Catalog';
        else if (intent === 'wallet_balance') sectionTitle = 'Digital Wallet Balance';
        else if (intent === 'wallet_transactions') sectionTitle = 'Wallet Transactions';
        else if (intent === 'notifications') sectionTitle = 'In-App Notifications';
        else if (intent === 'notifications_mark_read') sectionTitle = 'Notifications Update';
        else if (intent === 'emergency_contacts') sectionTitle = 'Emergency Contacts';
        else if (intent === 'complaints_helpdesk') sectionTitle = 'Helpdesk Complaints';
        else if (intent === 'visitor_management') sectionTitle = 'Visitor Passes';
        else if (intent === 'issue_reports_list') sectionTitle = 'Issue Reports';
        else if (intent === 'ai_feedback') sectionTitle = 'Feedback';

        results.push({
          operationId: intent,
          title: sectionTitle,
          content: subRes.message || subRes.reply || 'Request processed.',
          authorized: true,
          missingFields: subRes.conversationState?.missingFields || [],
          resultCategory: subRes.status || 'success',
          actionState: subRes.conversationState?.awaitingConfirmation ? 'awaiting_confirmation' : 'completed',
        });
      }
    }

    const reply = `Here is the information you requested:\n\n` +
      results.map((r, idx) => `### ${idx + 1}. ${r.title}\n${r.content}`).join('\n\n');

    return {
      message: reply,
      reply,
      actions: collectedActions,
      toolCall: collectedActions.length > 0 ? { targetRoute: collectedActions[0].route, targetName: collectedActions[0].targetName } : null,
      data: { isCompound: true, ...combinedData },
      operations: results.map(({ operationId, authorized, missingFields, resultCategory, actionState }) => ({
        operationId, authorized, missingFields, resultCategory, actionState,
      })),
      status: 'success',
      conversationState: {
        activeIntent: 'multi_intent',
        workflow: null,
        interactionType: 'answering',
        awaitingConfirmation: false,
      },
      requestId: correlationId,
    };
  }

  /**
   * Deterministic local fallback generator.
   * Invoked seamlessly when upstream cloud LLM (e.g. Gemini) is unavailable, quota-restricted (403),
   * model-deprecated (404), or network timed out.
   */
  async generateDeterministicFallbackResponse(user, tenant, message, conversationState, authorizedFeatures, correlationId) {
    const text = (message || '').trim().toLowerCase();

    // 0. Permission Denied response (Dynamic Role Builder adaptation)
    if (conversationState?.interactionType === 'permission_denied' || conversationState?.permissionDenied) {
      const denialMessage = conversationState.denialReason || conversationState.nextQuestion || conversationState.message || 'Your assigned role does not currently have permission to access this feature. Please contact your community administrator if you require access.';
      return {
        message: denialMessage,
        reply: denialMessage,
        actions: [],
        toolCall: null,
        data: {
          permissionDenied: true,
          authorized: false,
          interactionType: 'permission_denied',
        },
        status: 'permission_denied',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    const checkToolPermissionDenied = (res) => {
      if (!res) return null;
      if (res.error && /permission denied/i.test(res.error)) {
        return {
          message: res.error,
          reply: res.error,
          actions: [],
          toolCall: null,
          data: { permissionDenied: true, authorized: false, error: res.error },
          status: 'permission_denied',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
      if (res.data && res.data.authorized === false) {
        const msg = res.data.message || 'Your assigned role does not have permission for this feature.';
        return {
          message: msg,
          reply: msg,
          actions: [],
          toolCall: null,
          data: { permissionDenied: true, authorized: false, error: msg },
          status: 'permission_denied',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
      return null;
    };

    // Without the model, "how / where" questions get fixed steps and a button.
    const guide = conversationState?.missingFields?.length && !/\?|\bhow\b|\bwhere\b/i.test(text) ? null : answerHowTo(message, authorizedFeatures);
    if (guide) {
      return { ...guide, toolCall: null, conversationState: sanitizeConversationState(conversationState), requestId: correlationId };
    }

    // 1. Clarification question if required details are missing
    if (conversationState?.interactionType === 'clarification' && conversationState.nextQuestion) {
      const actions = [];
      let toolCall = null;
      if (conversationState.targetRoute) {
        const navAction = {
          type: 'navigation',
          title: conversationState.targetName || 'Open Form',
          route: conversationState.targetRoute,
          targetName: conversationState.targetName || 'Open Form',
          label: conversationState.targetName || 'Open Form',
        };
        actions.push(navAction);
        toolCall = {
          targetRoute: conversationState.targetRoute,
          targetName: conversationState.targetName || 'Open Form',
        };
      }
      return {
        message: conversationState.nextQuestion,
        reply: conversationState.nextQuestion,
        actions,
        toolCall,
        data: {
          ...(conversationState.options ? { options: conversationState.options } : {}),
          ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          ...(conversationState.selectedOptions ? { selectedOptions: conversationState.selectedOptions } : {}),
          ...(conversationState.creationTemplate ? { creationTemplate: conversationState.creationTemplate } : {}),
          ...(conversationState.complaintTemplate ? { complaintTemplate: conversationState.complaintTemplate } : {}),
          ...(conversationState.bookingTemplate ? { bookingTemplate: conversationState.bookingTemplate } : {}),
          ...(conversationState.visitorTemplate ? { visitorTemplate: conversationState.visitorTemplate } : {}),
          interactionType: 'clarification',
        },
        creationTemplate: conversationState.creationTemplate,
        complaintTemplate: conversationState.complaintTemplate,
        bookingTemplate: conversationState.bookingTemplate,
        visitorTemplate: conversationState.visitorTemplate,
        options: conversationState.options,
        interactiveConfig: conversationState.interactiveConfig,
        status: 'clarification',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // 2. Pending Action Confirmation or Cancellation
    if (conversationState?.actionConfirmed && conversationState.pendingAction?.id) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'confirm_pending_action',
        {
          actionId: conversationState.pendingAction.id,
          confirmationToken: conversationState.pendingAction.confirmationToken,
        },
        authorizedFeatures
      );
      const actionData = toolRes?.data || {};
      const summaryMsg = actionData.message || 'Action executed successfully.';
      return {
        message: summaryMsg,
        reply: summaryMsg,
        actions: toolRes?.action ? [toolRes.action] : [],
        toolCall: toolRes?.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
        data: actionData,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    if (conversationState?.actionCancelled && conversationState.pendingAction?.id) {
      await executeAssistantTool(
        user,
        tenant,
        'cancel_pending_action',
        { actionId: conversationState.pendingAction.id },
        authorizedFeatures
      );
      return {
        message: 'I have cancelled that request for you. Is there anything else I can help with?',
        reply: 'I have cancelled that request for you. Is there anything else I can help with?',
        actions: [],
        toolCall: null,
        data: null,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // 3. Action Proposal ready
    if (conversationState?.awaitingConfirmation && conversationState.pendingAction) {
      const pa = conversationState.pendingAction;
      const prompt = pa.message || `I've prepared ${pa.summary || 'your request'} for you. Please review the details and tap Confirm to proceed.`;
      const primaryAction = {
        type: 'confirmation',
        actionId: pa.id,
        actionType: pa.actionType,
        confirmationToken: pa.confirmationToken,
        title: pa.title || pa.summary || 'Confirm Action',
        targetName: pa.title || pa.summary || 'Confirm Action',
        route: pa.route || '',
        confirmLabel: pa.confirmLabel,
        cancelLabel: pa.cancelLabel || 'Cancel',
        summary: pa.summary,
        details: pa.details,
        paymentOptions: pa.paymentOptions,
      };
      return {
        message: prompt,
        reply: prompt,
        actions: [primaryAction],
        toolCall: pa.route ? { targetRoute: pa.route, targetName: primaryAction.title } : null,
        data: {
          proposalReady: true,
          ...pa,
          ...(conversationState.options ? { options: conversationState.options } : {}),
          ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
        },
        options: conversationState.options,
        interactiveConfig: conversationState.interactiveConfig,
        status: 'confirmation',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // 3b. Ready for Action Proposal Preparation (Deterministic Fallback Execution)
    if (conversationState?.workflow === 'amenity_create_ready' && conversationState?.collectedDetails?.name) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_amenity_creation',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `I have prepared the proposal to create "${conversationState.collectedDetails.name}". Please confirm to add it to Amenity Master.`,
          reply: toolRes.data.message || `I have prepared the proposal to create "${conversationState.collectedDetails.name}". Please confirm to add it to Amenity Master.`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'amenity_booking_ready' && conversationState?.collectedDetails?.amenityName) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_amenity_booking',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
          title: toolRes.action?.title || `Confirm ${conversationState.collectedDetails.amenityName} Booking`,
          route: toolRes.action?.route || '',
          confirmLabel: toolRes.action?.confirmLabel,
          cancelLabel: toolRes.action?.cancelLabel || 'Cancel',
          details: toolRes.action?.details,
          paymentOptions: toolRes.action?.paymentOptions,
          message: toolRes.data?.message,
        };
        conversationState.interactionType = 'confirmation';

        // Provide quick-select chips for dual payment options if applicable
        if (Array.isArray(toolRes.action?.paymentOptions) && toolRes.action.paymentOptions.length > 0) {
          conversationState.options = toolRes.action.paymentOptions.map((opt) => ({
            id: opt.id,
            type: opt.id,
            value: opt.id === 'WALLET' ? 'pay via wallet' : 'pay online instant',
            label: opt.id === 'WALLET'
              ? (opt.isSufficient ? `Pay via Wallet (₹${opt.balance})` : `Top Up Wallet (₹${opt.shortageAmount} short)`)
              : 'Pay Online Instant',
            description: opt.id === 'WALLET'
              ? (opt.isSufficient ? 'Instant deduction from NAHOM Wallet' : 'Add balance to your digital wallet')
              : 'Google Pay, PhonePe, UPI, Debit/Credit Cards',
            badge: opt.id === 'WALLET' ? (opt.isSufficient ? 'Ready' : 'Top Up') : 'Instant',
          }));
          conversationState.interactiveConfig = {
            mode: 'single',
            targetField: 'paymentMethod',
            allowDeselect: false,
            allowCustomText: true,
            title: 'Choose Payment Method:',
          };
        }

        return {
          message: toolRes.data.message || `I have prepared your booking for ${conversationState.collectedDetails.amenityName}. Please choose your payment method below.`,
          reply: toolRes.data.message || `I have prepared your booking for ${conversationState.collectedDetails.amenityName}. Please choose your payment method below.`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: {
            ...toolRes.data,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      } else if (toolRes?.slotUnavailable || !toolRes?.success) {
        // Scenario F: Slot unavailable - offer alternative slots without dropping state
        conversationState.workflow = 'amenity_booking_intake';
        conversationState.missingFields = ['slotTime'];
        conversationState.interactionType = 'clarification';
        conversationState.awaitingConfirmation = false;
        const msg = toolRes?.error || `The requested slot is unavailable for ${conversationState.collectedDetails.amenityName}. Please select an alternative time.`;
        conversationState.nextQuestion = msg;
        return {
          message: msg,
          reply: msg,
          actions: [],
          toolCall: null,
          data: {
            interactionType: 'clarification',
            workflow: conversationState.workflow,
            missingFields: conversationState.missingFields,
            collectedDetails: conversationState.collectedDetails,
            availableSlots: toolRes?.availableSlots || [],
          },
          status: 'clarification',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (
      conversationState?.workflow === 'amenity_cancel_ready' ||
      (conversationState?.activeIntent === 'amenity_cancellation' && !conversationState?.awaitingConfirmation)
    ) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_amenity_booking_cancellation',
        conversationState.collectedDetails || {},
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `I have prepared the cancellation for your ${conversationState.collectedDetails?.amenityName || 'amenity'} booking. Please confirm to cancel.`,
          reply: toolRes.data.message || `I have prepared the cancellation for your ${conversationState.collectedDetails?.amenityName || 'amenity'} booking. Please confirm to cancel.`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      } else if (!toolRes?.success) {
        const errorMsg = toolRes?.error || 'Could not find an active or confirmed booking to cancel.';
        conversationState.interactionType = 'answering';
        conversationState.awaitingConfirmation = false;
        return {
          message: errorMsg,
          reply: errorMsg,
          actions: [],
          toolCall: null,
          data: { error: errorMsg },
          status: 'answering',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'amenity_policy_inquiry') {
      const aName = conversationState.collectedDetails?.amenityName;
      const policyReply = aName
        ? `**Cancellation & Refund Policy for ${aName}**:\n` +
          `• **Cancellation Window**: Free cancellation allowed up to 2 hours before the scheduled slot.\n` +
          `• **Refund Rules**:\n` +
          `  - Cancellation more than 12 hours before slot: 100% refund of booking fee.\n` +
          `  - Cancellation between 2 and 12 hours before slot: 50% refund of booking fee.\n` +
          `  - Cancellation within 2 hours of slot: Non-refundable (0% refund).\n` +
          `• **Security Deposit**: Refunded 100% in full for all cancellations (facility unused).\n` +
          `• **Refund Destination**: Credited directly to your Digital Wallet upon cancellation.`
        : `**Amenity Cancellation & Refund Policy**:\n` +
          `• **Cancellation Window**: Free cancellation allowed up to 2 hours before the scheduled slot.\n` +
          `• **Refund Rules**:\n` +
          `  - Cancellation more than 12 hours before slot: 100% refund of booking fee.\n` +
          `  - Cancellation between 2 and 12 hours before slot: 50% refund of booking fee.\n` +
          `  - Cancellation within 2 hours of slot: Non-refundable (0% refund).\n` +
          `• **Security Deposit**: Refunded 100% in full for all cancellations (facility unused).\n` +
          `• **Refund Destination**: Credited directly to your Digital Wallet upon cancellation.`;

      conversationState.interactionType = 'answering';
      conversationState.awaitingConfirmation = false;
      return {
        message: policyReply,
        reply: policyReply,
        actions: [],
        toolCall: null,
        data: { amenityName: aName || 'All Amenities', inquiryType: 'cancellation_policy' },
        status: 'answering',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    if (conversationState?.workflow === 'visitor_pass_ready' && conversationState?.collectedDetails?.visitorName) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_visitor_pass',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `I have prepared a visitor pass for ${conversationState.collectedDetails.visitorName}. Please confirm to generate the pass.`,
          reply: toolRes.data.message || `I have prepared a visitor pass for ${conversationState.collectedDetails.visitorName}. Please confirm to generate the pass.`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'complaint_ready' && conversationState?.collectedDetails?.title) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_complaint',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `I have prepared your ticket for "${conversationState.collectedDetails.title}". Please confirm to submit.`,
          reply: toolRes.data.message || `I have prepared your ticket for "${conversationState.collectedDetails.title}". Please confirm to submit.`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'maintenance_ready' && conversationState?.collectedDetails?.title) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_maintenance_request',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `I have prepared your maintenance request for "${conversationState.collectedDetails.title}". Please confirm to submit.`,
          reply: toolRes.data.message || `I have prepared your maintenance request for "${conversationState.collectedDetails.title}". Please confirm to submit.`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'complaint_escalate_ready' && conversationState?.collectedDetails?.complaintId) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'escalate_complaint',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message,
          reply: toolRes.data.message,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'complaint_reopen_ready' && conversationState?.collectedDetails?.complaintId) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'reopen_complaint',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message,
          reply: toolRes.data.message,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'expense_ready' && conversationState?.collectedDetails?.amount) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_personal_expense',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `Cha-ching! Expense entry of ₹${conversationState.collectedDetails.amount} for "${conversationState.collectedDetails.categoryName || conversationState.collectedDetails.merchantOrSource}" is ready to log. Please confirm!`,
          reply: toolRes.data.message || `Cha-ching! Expense entry of ₹${conversationState.collectedDetails.amount} for "${conversationState.collectedDetails.categoryName || conversationState.collectedDetails.merchantOrSource}" is ready to log. Please confirm!`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (conversationState?.workflow === 'notice_create_ready' && conversationState?.collectedDetails?.title) {
      const toolRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_notice_creation',
        conversationState.collectedDetails,
        authorizedFeatures
      );
      const permDenied = checkToolPermissionDenied(toolRes);
      if (permDenied) return permDenied;
      if (toolRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: toolRes.data.actionId,
          actionType: toolRes.data.actionType,
          confirmationToken: toolRes.data.confirmationToken,
          summary: toolRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: toolRes.data.message || `Official community notice "${conversationState.collectedDetails.title}" is ready for publication. Please confirm to broadcast!`,
          reply: toolRes.data.message || `Official community notice "${conversationState.collectedDetails.title}" is ready for publication. Please confirm to broadcast!`,
          actions: toolRes.action ? [toolRes.action] : [],
          toolCall: toolRes.action ? { targetRoute: toolRes.action.route, targetName: toolRes.action.targetName } : null,
          data: toolRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // 4. Intent-specific tool execution and conversational synthesis
    const intent = conversationState?.activeIntent;

    // A0. Billing & Invoice Overview (Role-Aware)
    if (intent === 'billing_overview') {
      const isAdmin = user && (hasAdminRole(user) || canUserViewCommunityFinance(user) || canUserCreateAssessment(user));
      if (isAdmin) {
        const period = conversationState?.collectedDetails?.period || 'current_month';
        const summaryRes = await executeAssistantTool(user, tenant, 'get_community_finance_summary', { period }, authorizedFeatures);
        const permDenied = checkToolPermissionDenied(summaryRes);
        if (permDenied) return permDenied;

        const d = summaryRes?.data || {};
        const reply = synthesizeDataResponse('get_community_finance_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

        const action = summaryRes?.action || (conversationState?.targetRoute ? {
          type: 'navigation',
          route: conversationState.targetRoute,
          label: conversationState.targetName || 'Open Community Finance',
          targetName: conversationState.targetName || 'Open Community Finance',
        } : {
          type: 'navigation',
          route: '/(resident)/admin/billing/community-finance',
          label: 'Open Community Finance',
          targetName: 'Open Community Finance',
        });

        return {
          message: reply,
          reply,
          actions: action ? [action] : [],
          toolCall: action ? { targetRoute: action.route, targetName: action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      } else {
        const duesRes = await executeAssistantTool(
          user,
          tenant,
          'get_resident_dues_and_invoices',
          conversationState?.collectedDetails || {},
          authorizedFeatures
        );
        const duesPermDenied = checkToolPermissionDenied(duesRes);
        if (duesPermDenied) return duesPermDenied;

        const d = duesRes?.data || {};
        const reply = synthesizeDataResponse('get_resident_dues_and_invoices', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

        const action = duesRes?.action || (conversationState?.targetRoute ? {
          type: 'navigation',
          route: conversationState.targetRoute,
          label: conversationState.targetName || 'View Maintenance Dues',
          targetName: conversationState.targetName || 'View Maintenance Dues',
        } : {
          type: 'navigation',
          route: '/(resident)/billing/my-dues',
          label: 'View Maintenance Dues',
          targetName: 'View Maintenance Dues',
        });

        return {
          message: reply,
          reply,
          actions: action ? [action] : [],
          toolCall: action ? { targetRoute: action.route, targetName: action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // A. Community Finance / Community Expenses
    if (intent === 'community_finance' || text.includes('community expense') || text.includes('expenses of community') || text.includes('finance')) {
      const period = conversationState?.collectedDetails?.period || 'current_month';
      const summaryRes = await executeAssistantTool(user, tenant, 'get_community_finance_summary', { period }, authorizedFeatures);

      if (summaryRes?.success && summaryRes.data?.authorized) {
        const d = summaryRes.data;
        const expStr = Number(d.totalCommunityExpenses || 0).toLocaleString('en-IN');
        const colStr = Number(d.totalCollections || 0).toLocaleString('en-IN');
        const netStr = Number(d.netSurplusOrDeficit || 0).toLocaleString('en-IN');
        const sign = Number(d.netSurplusOrDeficit || 0) >= 0 ? '+' : '';

        let reply = `Here is the community financial overview for ${d.period || 'the current period'}:\n` +
          `• Total Incurred Community Expenses: ₹${expStr}\n` +
          `• Total Collections: ₹${colStr}\n` +
          `• Net Position: ₹${sign}${netStr}`;

        if (Array.isArray(d.topExpenseCategories) && d.topExpenseCategories.length > 0) {
          reply += '\n\nTop Expense Categories:\n' +
            d.topExpenseCategories.slice(0, 3).map((c) => `• ${c.category}: ₹${Number(c.amount || 0).toLocaleString('en-IN')}`).join('\n');
        }

        if (Array.isArray(d.recentCommunityExpenses) && d.recentCommunityExpenses.length > 0) {
          reply += '\n\nRecent Expenses:\n' +
            d.recentCommunityExpenses.slice(0, 3).map((e) => `• ${e.name} (${e.category}): ₹${Number(e.amount || 0).toLocaleString('en-IN')}`).join('\n');
        }

        reply += '\n\nYou can review all transactions in the Community Finance screen.';
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

        return {
          message: reply,
          reply,
          actions: summaryRes.action ? [summaryRes.action] : [],
          toolCall: summaryRes.action ? { targetRoute: summaryRes.action.route, targetName: summaryRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      } else if (summaryRes?.data && !summaryRes.data.authorized) {
        return {
          message: summaryRes.data.message || 'Community financial overviews are restricted to community administrators. Would you like to check your personal dues instead?',
          reply: summaryRes.data.message || 'Community financial overviews are restricted to community administrators.',
          actions: summaryRes.action ? [summaryRes.action] : [],
          toolCall: summaryRes.action ? { targetRoute: summaryRes.action.route, targetName: summaryRes.action.targetName } : null,
          data: summaryRes.data,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // B. Resident Dues / Maintenance
    if (intent === 'resident_dues' || text.includes('maintenance') || text.includes('due') || text.includes('bill') || text.includes('invoice') || text.includes('owe')) {
      const duesRes = await executeAssistantTool(
        user,
        tenant,
        'get_resident_dues_and_invoices',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      const duesPermDenied = checkToolPermissionDenied(duesRes);
      if (duesPermDenied) return duesPermDenied;
      if (duesRes?.success) {
        const d = duesRes.data;
        const totalDue = Number(d.totalOutstandingDues || 0).toLocaleString('en-IN');
        let reply = '';

        if (conversationState?.collectedDetails?.invoiceNumber) {
          const needle = String(conversationState.collectedDetails.invoiceNumber).toLowerCase();
          const targetInv = (d.unpaidInvoices || []).concat(d.verifiedRecentPayments || []).find(
            inv => (inv.invoiceNumber || '').toLowerCase().includes(needle)
          ) || d.targetInvoice;

          if (targetInv) {
            reply = `Here are the details for invoice ${targetInv.invoiceNumber}:\n` +
              `• Billing Period: ${targetInv.billingPeriod || 'Maintenance'}\n` +
              `• Total Amount: ₹${Number(targetInv.totalDue || targetInv.outstandingAmount || targetInv.paidAmount || 0).toLocaleString('en-IN')}\n` +
              `• Outstanding: ₹${Number(targetInv.outstandingAmount || 0).toLocaleString('en-IN')}\n` +
              `• Due Date: ${targetInv.dueDate || 'Immediate'}\n` +
              `• Status: ${targetInv.status || 'Active'}`;
            if (conversationState.collectedDetails.action === 'download') {
              reply += `\n\nTap below to download or view the PDF receipt:`;
            }
          } else {
            reply = `I could not find an invoice matching "${conversationState.collectedDetails.invoiceNumber}". You currently have ₹${totalDue} in outstanding maintenance dues.`;
          }
        } else if (conversationState?.collectedDetails?.status === 'PAID') {
          if (Array.isArray(d.verifiedRecentPayments) && d.verifiedRecentPayments.length > 0) {
            reply = `Here are your recent verified maintenance payments:\n` +
              d.verifiedRecentPayments.map(inv => `• ${inv.invoiceNumber} (${inv.billingPeriod || 'Maintenance'}): ₹${Number(inv.paidAmount || inv.totalDue || 0).toLocaleString('en-IN')} [Status: ${inv.status}]`).join('\n');
          } else {
            reply = 'You do not have any paid maintenance invoices recorded for this period.';
          }
        } else {
          reply = `You currently have ₹${totalDue} in outstanding maintenance dues.`;
          if (d.overdueAmount > 0) {
            reply += ` (₹${Number(d.overdueAmount).toLocaleString('en-IN')} is overdue).`;
          }
          if (Array.isArray(d.unpaidInvoices) && d.unpaidInvoices.length > 0) {
            reply += '\n\nUnpaid Invoices:\n' +
              d.unpaidInvoices.slice(0, 3).map((inv) => `• ${inv.invoiceNumber} (${inv.billingPeriod || 'Maintenance'}): ₹${Number(inv.outstandingAmount || inv.totalDue || 0).toLocaleString('en-IN')} (Due: ${inv.dueDate})`).join('\n');
          }
        }

        reply += '\n\nTap below to pay or view invoice details.';
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

        return {
          message: reply,
          reply,
          actions: duesRes.action ? [duesRes.action] : [],
          toolCall: duesRes.action ? { targetRoute: duesRes.action.route, targetName: duesRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // C-1. Amenity Cancellation
    if (intent === 'amenity_cancellation' || conversationState?.workflow === 'amenity_cancel_ready' || text.includes('cancel my booking') || text.includes('cancel booking')) {
      const cancelRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_amenity_booking_cancellation',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (cancelRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: cancelRes.data.actionId,
          actionType: cancelRes.data.actionType,
          confirmationToken: cancelRes.data.confirmationToken,
          summary: cancelRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: cancelRes.data.message || `I have prepared the cancellation for your ${conversationState?.collectedDetails?.amenityName || 'amenity'} booking. Please confirm to cancel.`,
          reply: cancelRes.data.message || `I have prepared the cancellation for your ${conversationState?.collectedDetails?.amenityName || 'amenity'} booking. Please confirm to cancel.`,
          actions: cancelRes.action ? [cancelRes.action] : [],
          toolCall: cancelRes.action ? { targetRoute: cancelRes.action.route, targetName: cancelRes.action.targetName } : null,
          data: cancelRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // C-2. Amenity Creation
    if ((intent === 'amenity_create' && conversationState?.collectedDetails?.name) || conversationState?.workflow === 'amenity_create_ready') {
      const createRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_amenity_creation',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (createRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: createRes.data.actionId,
          actionType: createRes.data.actionType,
          confirmationToken: createRes.data.confirmationToken,
          summary: createRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: createRes.data.message || `I have prepared the proposal to create "${conversationState?.collectedDetails?.name}". Please confirm to add it to Amenity Master.`,
          reply: createRes.data.message || `I have prepared the proposal to create "${conversationState?.collectedDetails?.name}". Please confirm to add it to Amenity Master.`,
          actions: createRes.action ? [createRes.action] : [],
          toolCall: createRes.action ? { targetRoute: createRes.action.route, targetName: createRes.action.targetName } : null,
          data: createRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // C0. Amenity Booking History / My Bookings
    if (intent === 'amenity_my_bookings' || intent === 'my_bookings' || text.includes('my booking') || text.includes('my bookings') || text.includes('upcoming booking') || text.includes('upcoming bookings') || text.includes('my upcoming')) {
      const bookingsRes = await executeAssistantTool(user, tenant, 'get_my_bookings', {}, authorizedFeatures);
      const bookingsPermDenied = checkToolPermissionDenied(bookingsRes);
      if (bookingsPermDenied) return bookingsPermDenied;
      if (bookingsRes?.success) {
        const d = bookingsRes.data;
        let reply = '';
        if (Array.isArray(d.bookings) && d.bookings.length > 0) {
          reply = `Here are your upcoming amenity bookings:\n` +
            d.bookings.map((b) => `• ${b.amenityName}: ${b.bookingDate} (${b.timeSlot || b.startTime || 'Scheduled'}) [Status: ${b.status}]`).join('\n');
        } else {
          reply = d.emptyMessage || 'You do not have any upcoming amenity bookings.';
        }
        reply += '\n\nTap below to manage your bookings or reserve another amenity.';

        return {
          message: reply,
          reply,
          actions: bookingsRes.action ? [bookingsRes.action] : [],
          toolCall: bookingsRes.action ? { targetRoute: bookingsRes.action.route, targetName: bookingsRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // C1. Amenity Discovery / Catalog
    if (intent === 'amenity_inquiry' || text.includes('what amenities') || text.includes('available amenities') || text.includes('amenities are available')) {
      const catalogRes = await executeAssistantTool(user, tenant, 'get_amenities_catalog', {}, authorizedFeatures);
      const catalogPermDenied = checkToolPermissionDenied(catalogRes);
      if (catalogPermDenied) return catalogPermDenied;
      if (catalogRes?.success) {
        const d = catalogRes.data;
        let reply = '';
        if (Array.isArray(d.amenities) && d.amenities.length > 0) {
          reply = 'Here are the available community amenities you can book:\n' +
            d.amenities.map((a) => `• ${a.name} (${a.category || a.type || 'Facility'})`).join('\n') +
            '\n\nTap below to check slots and reserve your booking.';
          conversationState.presentedAmenities = d.amenities.map((a) => a.name);
        } else {
          reply = 'There are currently no active amenities created in your community. Please contact your community administrator to set up amenities.';
          conversationState.presentedAmenities = [];
        }

        return {
          message: reply,
          reply,
          actions: catalogRes.action ? [catalogRes.action] : [],
          toolCall: catalogRes.action ? { targetRoute: catalogRes.action.route, targetName: catalogRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // C2. Amenity Booking / Availability
    if (intent === 'amenity_booking' || intent === 'amenity_availability' || text.includes('amenity') || text.includes('amenities') || text.includes('court') || text.includes('pool') || text.includes('gym')) {
      const amenityName = conversationState?.collectedDetails?.amenityName;
      if (amenityName) {
        const targetDate = conversationState?.collectedDetails?.date || new Date(Date.now() + 86400000).toISOString().split('T')[0];
        const slotRes = await executeAssistantTool(
          user,
          tenant,
          'get_amenity_available_slots',
          { amenityName, date: targetDate, headcount: conversationState?.collectedDetails?.headcount },
          authorizedFeatures
        );
        const slotPermDenied = checkToolPermissionDenied(slotRes);
        if (slotPermDenied) return slotPermDenied;

        if (slotRes?.success) {
          const d = slotRes.data;
          let reply = '';
          const openSlots = d.availableSlots || [];

          if (openSlots.length > 0) {
            reply = `${d.name} on ${d.date} (${d.pricing || d.bookingTemplate?.pricingDisplay || 'Free'}). Choose a time below.`;
          } else {
            reply = `All booking slots for ${d.name} on ${d.date} are currently fully booked. Would you like to check tomorrow or pick another date?`;
          }

          conversationState.presentedSlots = openSlots;
          applyBookingRequest(d.bookingTemplate, conversationState.collectedDetails);
          conversationState.bookingTemplate = d.bookingTemplate;
          conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
          conversationState.nextQuestion = reply;

          return {
            message: reply,
            reply,
            actions: slotRes.action ? [slotRes.action] : [],
            toolCall: slotRes.action ? { targetRoute: slotRes.action.route, targetName: slotRes.action.targetName } : null,
            data: {
              ...d,
              bookingTemplate: d.bookingTemplate,
              workflow: conversationState?.workflow,
              missingFields: conversationState?.missingFields,
              collectedDetails: conversationState?.collectedDetails,
              options: conversationState.options,
              interactiveConfig: conversationState.interactiveConfig,
            },
            status: openSlots.length > 0 ? 'clarification' : 'answering',
            conversationState: sanitizeConversationState(conversationState),
            requestId: correlationId,
          };
        }
      } else {
        // No specific amenity requested yet - retrieve real active created facilities for this community
        const catalogRes = await executeAssistantTool(user, tenant, 'get_amenities_catalog', {}, authorizedFeatures);
        const catalogPermDenied = checkToolPermissionDenied(catalogRes);
        if (catalogPermDenied) return catalogPermDenied;
        const amenities = (catalogRes?.data?.amenities || []);
        conversationState.presentedAmenities = amenities.map(a => a.name);
        conversationState.presentedAmenityObjects = amenities.map(a => {
          const aId = String(a.id || a._id);
          return {
            id: aId,
            name: a.name,
            archetype: a.archetype,
            category: a.category || a.type || 'Facility',
            pricing: a.pricing || 'Free',
            operationalHours: a.operationalHours || '06:00 - 22:00',
            capacity: a.capacity || 10,
            image: a.image || null,
            route: `/(resident)/amenities/booking/${aId}`,
          };
        });

        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

        let reply = '';
        if (amenities.length > 0) {
          reply = `Here are the available community amenities you can book:\n` +
            amenities.map((a, i) => `${i + 1}. ${a.name} (${a.category || a.type || 'Facility'})`).join('\n') +
            `\n\nWhich amenity would you like to book` +
            (conversationState?.collectedDetails?.headcount ? ` for ${conversationState.collectedDetails.headcount === 2 ? 'two people' : `${conversationState.collectedDetails.headcount} members`}` : '') +
            (conversationState?.collectedDetails?.dateLabel ? ` ${conversationState.collectedDetails.dateLabel.toLowerCase()}` : '') +
            (conversationState?.collectedDetails?.timePreference ? ` in the ${conversationState.collectedDetails.timePreference}` : '') +
            `?`;
        } else {
          reply = 'There are currently no active amenities created in your community. Please contact your community administrator to set up amenities.';
          conversationState.presentedAmenities = [];
        }

        conversationState.nextQuestion = reply;
        return {
          message: reply,
          reply,
          actions: catalogRes?.action ? [catalogRes.action] : [],
          toolCall: catalogRes?.action ? { targetRoute: catalogRes.action.route, targetName: catalogRes.action.targetName } : null,
          data: {
            interactionType: 'clarification',
            workflow: conversationState?.workflow,
            missingFields: conversationState?.missingFields,
            collectedDetails: conversationState?.collectedDetails,
            amenities: conversationState.presentedAmenities,
            amenityObjects: conversationState.presentedAmenityObjects,
            options: conversationState.options,
            interactiveConfig: conversationState.interactiveConfig,
          },
          status: amenities.length > 0 ? 'clarification' : 'answering',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // D-1. Visitor Management (Passes, History, Gate Approvals)
    if (intent === 'visitor_management' || intent === 'visitor_pass_create' || intent === 'visitor_history' || intent === 'gate_approvals' || text.includes('visitor') || text.includes('guest') || text.includes('pass')) {
      const isHistory = conversationState?.collectedDetails?.operation === 'get_visitor_history' ||
        conversationState?.collectedDetails?.subIntent === 'visitor_history' ||
        intent === 'visitor_history' ||
        /(who\s+visited|visitor\s+(logs?|history)|visit\s+history|entry\s+logs?|who\s+came\s+to\s+my|check-?in\s+logs?|log\s+history)/i.test(text);

      const isGateApproval = conversationState?.collectedDetails?.operation === 'get_pending_gate_approvals' ||
        conversationState?.collectedDetails?.subIntent === 'gate_approvals' ||
        intent === 'gate_approvals' ||
        /(who\s+is\s+at\s+the\s+gate|gate\s+approval|pending\s+(gate\s+)?approval|waiting\s+at\s+the\s+gate|gate\s+entry\s+request)/i.test(text);

      const toolToCall = isHistory ? 'get_visitor_history' : (isGateApproval ? 'get_pending_gate_approvals' : 'get_my_visitor_passes');
      const visitorRes = await executeAssistantTool(user, tenant, toolToCall, conversationState?.collectedDetails || {}, authorizedFeatures);
      const visitorPermDenied = checkToolPermissionDenied(visitorRes);
      if (visitorPermDenied) return visitorPermDenied;

      if (visitorRes?.success) {
        const d = visitorRes.data;
        const reply = synthesizeDataResponse(toolToCall, d, conversationState?.collectedDetails || {});

        return {
          message: reply,
          reply,
          actions: visitorRes.action ? [visitorRes.action] : [],
          toolCall: visitorRes.action ? { targetRoute: visitorRes.action.route, targetName: visitorRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // D-2. Household Members Directory
    if (intent === 'household_members' || text.includes('family member') || text.includes('household member') || text.includes('my family') || text.includes('who lives with me')) {
      const famRes = await executeAssistantTool(user, tenant, 'get_my_household_members', {}, authorizedFeatures);
      if (famRes?.success) {
        const d = famRes.data;
        const reply = synthesizeDataResponse('get_my_household_members', d, conversationState?.collectedDetails || {});
        return {
          message: reply,
          reply,
          actions: famRes.action ? [famRes.action] : [],
          toolCall: famRes.action ? { targetRoute: famRes.action.route, targetName: famRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // D-3. Household Vehicles & Parking Slots
    if (intent === 'household_vehicles' || intent === 'vehicles_parking' || text.includes('vehicle') || text.includes('parking') || text.includes('my car') || text.includes('my bike') || text.includes('parking slot')) {
      const vehRes = await executeAssistantTool(user, tenant, 'get_my_vehicles_and_parking', {}, authorizedFeatures);
      if (vehRes?.success) {
        const d = vehRes.data;
        const reply = synthesizeDataResponse('get_my_vehicles_and_parking', d, conversationState?.collectedDetails || {});
        return {
          message: reply,
          reply,
          actions: vehRes.action ? [vehRes.action] : [],
          toolCall: vehRes.action ? { targetRoute: vehRes.action.route, targetName: vehRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-1. Maintenance Request Creation fallback
    if (intent === 'maintenance_create' || conversationState?.workflow === 'maintenance_ready') {
      const mRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_maintenance_request',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (mRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: mRes.data.actionId,
          actionType: mRes.data.actionType,
          confirmationToken: mRes.data.confirmationToken,
          summary: mRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: mRes.data.message || 'I have prepared your maintenance request proposal. Please confirm to submit.',
          reply: mRes.data.message || 'I have prepared your maintenance request proposal. Please confirm to submit.',
          actions: mRes.action ? [mRes.action] : [],
          toolCall: mRes.action ? { targetRoute: mRes.action.route, targetName: mRes.action.targetName } : null,
          data: mRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-2. Complaint Ticket Creation fallback
    if (intent === 'complaint_create' || conversationState?.workflow === 'complaint_ready') {
      const cRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_complaint',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (cRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: cRes.data.actionId,
          actionType: cRes.data.actionType,
          confirmationToken: cRes.data.confirmationToken,
          summary: cRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: cRes.data.message || 'I have prepared your complaint ticket proposal. Please confirm to submit.',
          reply: cRes.data.message || 'I have prepared your complaint ticket proposal. Please confirm to submit.',
          actions: cRes.action ? [cRes.action] : [],
          toolCall: cRes.action ? { targetRoute: cRes.action.route, targetName: cRes.action.targetName } : null,
          data: cRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-3. Complaint Cancellation fallback
    if (intent === 'complaint_cancel' || conversationState?.workflow === 'complaint_cancel_ready') {
      const ccRes = await executeAssistantTool(
        user,
        tenant,
        'prepare_complaint_cancellation',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (ccRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: ccRes.data.actionId,
          actionType: ccRes.data.actionType,
          confirmationToken: ccRes.data.confirmationToken,
          summary: ccRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: ccRes.data.message || 'I have prepared the cancellation request. Please confirm to proceed.',
          reply: ccRes.data.message || 'I have prepared the cancellation request. Please confirm to proceed.',
          actions: ccRes.action ? [ccRes.action] : [],
          toolCall: ccRes.action ? { targetRoute: ccRes.action.route, targetName: ccRes.action.targetName } : null,
          data: ccRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-4. Complaint Escalation fallback
    if (intent === 'complaint_escalate' || conversationState?.workflow === 'complaint_escalate_ready') {
      const escRes = await executeAssistantTool(
        user,
        tenant,
        'escalate_complaint',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (escRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: escRes.data.actionId,
          actionType: escRes.data.actionType,
          confirmationToken: escRes.data.confirmationToken,
          summary: escRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: escRes.data.message,
          reply: escRes.data.message,
          actions: escRes.action ? [escRes.action] : [],
          toolCall: escRes.action ? { targetRoute: escRes.action.route, targetName: escRes.action.targetName } : null,
          data: escRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-5. Complaint Reopening fallback
    if (intent === 'complaint_reopen' || conversationState?.workflow === 'complaint_reopen_ready') {
      const roRes = await executeAssistantTool(
        user,
        tenant,
        'reopen_complaint',
        conversationState?.collectedDetails || {},
        authorizedFeatures
      );
      if (roRes?.data?.proposalReady) {
        conversationState.awaitingConfirmation = true;
        conversationState.pendingAction = {
          id: roRes.data.actionId,
          actionType: roRes.data.actionType,
          confirmationToken: roRes.data.confirmationToken,
          summary: roRes.data.summary,
        };
        conversationState.interactionType = 'confirmation';
        return {
          message: roRes.data.message,
          reply: roRes.data.message,
          actions: roRes.action ? [roRes.action] : [],
          toolCall: roRes.action ? { targetRoute: roRes.action.route, targetName: roRes.action.targetName } : null,
          data: roRes.data,
          status: 'confirmation',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-6. Complaints / Helpdesk Status & Tracking Queries
    const isComplaintMutation = ['maintenance_create', 'complaint_create', 'complaint_cancel', 'complaint_escalate', 'complaint_reopen', 'complaint_comment', 'issue_report'].includes(intent);
    if (!isComplaintMutation && (intent === 'complaints_helpdesk' || text.includes('complaint') || text.includes('ticket') || text.includes('issue') || text.includes('leak') || text.includes('repair'))) {
      const compRes = await executeAssistantTool(user, tenant, 'get_my_complaints', {}, authorizedFeatures);
      const compPermDenied = checkToolPermissionDenied(compRes);
      if (compPermDenied) return compPermDenied;
      if (compRes?.success) {
        const d = compRes.data;
        const count = d.totalComplaintsCount ?? (Array.isArray(d.complaints) ? d.complaints.length : 0);
        let reply = `You have ${count} maintenance ticket(s).`;
        if (Array.isArray(d.complaints) && d.complaints.length > 0) {
          const lowerText = text.toLowerCase();
          const specific = d.complaints.find(c => {
            const t = (c.title || '').toLowerCase();
            const cat = (c.category || '').toLowerCase();
            return (lowerText.includes('lift') && (t.includes('lift') || cat.includes('lift'))) ||
                   (lowerText.includes('water') && (t.includes('water') || cat.includes('water'))) ||
                   (lowerText.includes('pipe') && (t.includes('pipe') || cat.includes('pipe')));
          });
          if (specific) {
            reply = `Status for your ${specific.title}: **${specific.status || 'In Progress'}** (Ticket: ${specific.complaintNumber || specific.id}).`;
          } else {
            reply += '\n' + d.complaints.slice(0, 3).map((c) => `• ${c.title} (${c.status || 'Open'})`).join('\n');
          }
        }
        reply += '\n\nTap below to track or log maintenance requests.';

        return {
          message: reply,
          reply,
          actions: compRes.action ? [compRes.action] : [],
          toolCall: compRes.action ? { targetRoute: compRes.action.route, targetName: compRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F1. Staff Management & Duty Schedule
    if (!isComplaintMutation && (intent === 'staff_management_overview' || intent === 'staff_directory' || intent === 'my_unit_staff' || text.includes('staff') || text.includes('duty') || text.includes('domestic help') || text.includes('technician') || text.includes('plumber') || text.includes('electrician'))) {
      const isSearch = Boolean(conversationState?.collectedDetails?.query || conversationState?.collectedDetails?.role || conversationState?.collectedDetails?.name || /(?:who is the|find|search for|contact for|number of)\s+(?:plumber|electrician|technician|carpenter|maid|cook|guard|security)/i.test(text));
      const isMyStaff = intent === 'my_unit_staff' || /(?:my\s+staff|my\s+domestic|my\s+maid|my\s+cook|my\s+driver|household\s+staff|assigned\s+to\s+my)/i.test(text);
      const isAttendance = intent === 'staff_attendance' || /(?:on duty|duty today|attendance|who is inside|checked in)/i.test(text);
      const isAdmin = user && (hasAdminRole(user) || (user.permissions && (user.permissions.includes('staff:view') || user.permissions.includes('staff:manage') || user.permissions.includes('*'))));

      let toolToCall = 'get_my_unit_staff';
      if (isMyStaff || (!isAdmin && !isSearch && !isAttendance)) {
        toolToCall = 'get_my_unit_staff';
      } else if (isAttendance) {
        toolToCall = 'get_active_staff_attendance';
      } else {
        toolToCall = 'search_staff_directory';
      }

      const staffRes = await executeAssistantTool(user, tenant, toolToCall, conversationState?.collectedDetails || {}, authorizedFeatures);
      const staffPermDenied = checkToolPermissionDenied(staffRes);
      if (staffPermDenied) return staffPermDenied;

      const d = staffRes?.data || {};
      const reply = synthesizeDataResponse(toolToCall, d, conversationState?.collectedDetails || {});
      conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

      const defaultRoute = isMyStaff || (!isAdmin && !isSearch && !isAttendance)
        ? '/(resident)/staff/my-staff'
        : (isAttendance ? '/(resident)/admin/staff/attendance' : '/(resident)/admin/staff/directory');
      const defaultName = isMyStaff || (!isAdmin && !isSearch && !isAttendance)
        ? 'View My Domestic Help'
        : (isAttendance ? 'Staff Attendance' : 'Open Staff Directory');

      const action = staffRes?.action || (conversationState?.targetRoute ? {
        type: 'navigation',
        route: conversationState.targetRoute,
        label: conversationState.targetName || defaultName,
        targetName: conversationState.targetName || defaultName,
      } : {
        type: 'navigation',
        route: defaultRoute,
        label: defaultName,
        targetName: defaultName,
      });

      return {
        message: reply,
        reply,
        actions: action ? [action] : [],
        toolCall: action ? { targetRoute: action.route, targetName: action.targetName } : null,
        data: {
          ...d,
          ...(conversationState.options ? { options: conversationState.options } : {}),
          ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
        },
        options: conversationState.options,
        interactiveConfig: conversationState.interactiveConfig,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // F2. Community Notice Board & Notice Details
    if (intent === 'notice_board' || intent === 'community_notices' || intent === 'notice_details' || text.includes('notice') || text.includes('announcement') || text.includes('circular')) {
      const hasNoticeId = Boolean(conversationState?.collectedDetails?.noticeId);
      const toolToCall = hasNoticeId ? 'get_notice_details' : 'get_community_notices';
      const noticeRes = await executeAssistantTool(user, tenant, toolToCall, conversationState?.collectedDetails || { limit: 5 }, authorizedFeatures);
      const noticePermDenied = checkToolPermissionDenied(noticeRes);
      if (noticePermDenied) return noticePermDenied;

      const d = noticeRes?.data || {};
      const reply = synthesizeDataResponse(toolToCall, d, conversationState?.collectedDetails || {});
      conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });

      const noticeAction = noticeRes?.action || (conversationState?.targetRoute ? {
        type: 'navigation',
        route: conversationState.targetRoute,
        label: conversationState.targetName || 'Open Community Notice Board',
        targetName: conversationState.targetName || 'Open Community Notice Board',
      } : {
        type: 'navigation',
        route: '/(resident)/notices/active-board',
        label: 'Open Community Notice Board',
        targetName: 'Open Community Notice Board',
      });

      return {
        message: reply,
        reply,
        actions: noticeAction ? [noticeAction] : [],
        toolCall: noticeAction ? { targetRoute: noticeAction.route, targetName: noticeAction.targetName } : null,
        data: {
          ...d,
          ...(conversationState.options ? { options: conversationState.options } : {}),
          ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
        },
        options: conversationState.options,
        interactiveConfig: conversationState.interactiveConfig,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // F2-b. Community Polls & Voting
    if (intent === 'community_polls' || intent === 'poll_details' || text.includes('poll') || text.includes('vote') || text.includes('voting') || text.includes('ballot') || text.includes('survey')) {
      const hasPollId = Boolean(conversationState?.collectedDetails?.pollId);
      const toolToCall = hasPollId ? 'get_poll_details' : 'get_active_polls';
      const pollRes = await executeAssistantTool(user, tenant, toolToCall, conversationState?.collectedDetails || {}, authorizedFeatures);
      const pollPermDenied = checkToolPermissionDenied(pollRes);
      if (pollPermDenied) return pollPermDenied;
      if (pollRes?.success) {
        const d = pollRes.data;
        const reply = synthesizeDataResponse(toolToCall, d, conversationState?.collectedDetails || {});

        return {
          message: reply,
          reply,
          actions: pollRes.action ? [pollRes.action] : [],
          toolCall: pollRes.action ? { targetRoute: pollRes.action.route, targetName: pollRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F3. Personal Expense Summary
    if (intent === 'personal_expense' || text.includes('my spend') || text.includes('grocery expense') || text.includes('personal expense')) {
      const expRes = await executeAssistantTool(user, tenant, 'get_personal_expense_summary', {}, authorizedFeatures);
      const expPermDenied = checkToolPermissionDenied(expRes);
      if (expPermDenied) return expPermDenied;
      if (expRes?.success) {
        const d = expRes.data;
        const totalExp = Number(d.totalExpenses || 0).toLocaleString('en-IN');
        let reply = `Let's make those numbers behave! Your recorded personal expenses this period total ₹${totalExp}.`;
        if (Array.isArray(d.categoryBreakdown) && d.categoryBreakdown.length > 0) {
          reply += '\nTop categories:\n' + d.categoryBreakdown.slice(0, 3).map((c) => `• ${c.name}: ₹${Number(c.amount || 0).toLocaleString('en-IN')}`).join('\n');
        }
        reply += '\n\nTap below to view full personal expense transactions.';

        return {
          message: reply,
          reply,
          actions: expRes.action ? [expRes.action] : [],
          toolCall: expRes.action ? { targetRoute: expRes.action.route, targetName: expRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F4. Digital Wallet Balance
    if (intent === 'wallet_balance' || (text.includes('wallet') && (text.includes('balance') || text.includes('how much') || text.includes('my wallet')))) {
      const wallRes = await executeAssistantTool(user, tenant, 'get_wallet_balance', {}, authorizedFeatures);
      const wallPermDenied = checkToolPermissionDenied(wallRes);
      if (wallPermDenied) return wallPermDenied;
      if (wallRes?.success) {
        const d = wallRes.data;
        const balStr = Number(d.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        let reply = `Digital Wallet: Your current balance is ₹${balStr}.`;
        if (d.activePassesCount > 0) {
          reply += ` You also have ${d.activePassesCount} active amenity pass(es).`;
        }
        reply += '\n\nTap below to open your Digital Wallet or view transaction history.';
        return {
          message: reply,
          reply,
          actions: wallRes.action ? [wallRes.action] : [],
          toolCall: wallRes.action ? { targetRoute: wallRes.action.route, targetName: wallRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F5. Digital Wallet Transactions
    if (intent === 'wallet_transactions' || (text.includes('wallet') && (text.includes('transaction') || text.includes('statement') || text.includes('ledger') || text.includes('history')))) {
      const txRes = await executeAssistantTool(user, tenant, 'get_wallet_transactions', conversationState?.collectedDetails || {}, authorizedFeatures);
      const txPermDenied = checkToolPermissionDenied(txRes);
      if (txPermDenied) return txPermDenied;
      if (txRes?.success) {
        const d = txRes.data;
        let reply = `Wallet Transaction Ledger: Found ${d.count || 0} recent transaction(s).`;
        if (Array.isArray(d.transactions) && d.transactions.length > 0) {
          reply += '\n' + d.transactions.map((t) => `• ${t.type === 'CREDIT' ? 'Credit' : 'Debit'}: ₹${Number(t.amount || 0).toLocaleString('en-IN')} - ${t.description}`).join('\n');
        }
        reply += '\n\nTap below to view complete wallet statements.';
        return {
          message: reply,
          reply,
          actions: txRes.action ? [txRes.action] : [],
          toolCall: txRes.action ? { targetRoute: txRes.action.route, targetName: txRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F6. In-App Notifications
    if (intent === 'notifications' || text.includes('notification') || text.includes('alerts')) {
      const notifRes = await executeAssistantTool(user, tenant, 'get_my_notifications', conversationState?.collectedDetails || {}, authorizedFeatures);
      if (notifRes?.success) {
        const d = notifRes.data;
        const unreadStr = d.unreadCount > 0 ? ` (${d.unreadCount} unread)` : '';
        let reply = `Notifications Center: You have ${d.totalRecords || (d.notifications || []).length} notification(s)${unreadStr}.`;
        if (Array.isArray(d.notifications) && d.notifications.length > 0) {
          reply += '\n' + d.notifications.slice(0, 3).map((n) => `• ${n.isRead ? '' : ''} ${n.title}: ${n.message}`).join('\n');
        }
        reply += '\n\nTap below to view all community notifications.';
        return {
          message: reply,
          reply,
          actions: notifRes.action ? [notifRes.action] : [],
          toolCall: notifRes.action ? { targetRoute: notifRes.action.route, targetName: notifRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F7. Notifications Mark Read
    if (intent === 'notifications_mark_read') {
      const readRes = await executeAssistantTool(user, tenant, 'prepare_notifications_mark_read', { markAll: true }, authorizedFeatures);
      return {
        message: 'All your notifications have been marked as read.',
        reply: 'All your notifications have been marked as read.',
        actions: [],
        toolCall: null,
        data: readRes?.data || null,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // F8. Emergency & Security Contacts
    if (intent === 'emergency_contacts' || text.includes('emergency') || text.includes('security guard') || text.includes('gate number') || text.includes('gate intercom')) {
      const emRes = await executeAssistantTool(user, tenant, 'get_emergency_contacts', conversationState?.collectedDetails || {}, authorizedFeatures);
      if (emRes?.success) {
        const d = emRes.data;
        let reply = `Community Emergency & Security Contacts:`;
        if (Array.isArray(d.emergencyContacts) && d.emergencyContacts.length > 0) {
          reply += '\n' + d.emergencyContacts.map((c) => `• ${c.role}: ${c.phone}`).join('\n');
        }
        if (Array.isArray(d.directoryStaff) && d.directoryStaff.length > 0) {
          reply += '\n\nSecurity Staff on Duty:\n' + d.directoryStaff.map((s) => `• ${s.name} (${s.designation || s.role}):${s.phone || 'Intercom ' + s.intercomNumber}`).join('\n');
        }
        reply += '\n\nTap below to open the complete Community Directory.';
        return {
          message: reply,
          reply,
          actions: emRes.action ? [emRes.action] : [],
          toolCall: emRes.action ? { targetRoute: emRes.action.route, targetName: emRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F9. Issue Reports List
    if (intent === 'issue_reports_list' || (text.includes('issue report') && (text.includes('show') || text.includes('list') || text.includes('my')))) {
      const repRes = await executeAssistantTool(user, tenant, 'get_issue_reports', conversationState?.collectedDetails || {}, authorizedFeatures);
      if (repRes?.success) {
        const d = repRes.data;
        let reply = `Technical Issue Reports: Found ${d.count || 0} issue report(s).`;
        if (Array.isArray(d.reports) && d.reports.length > 0) {
          reply += '\n' + d.reports.map((r) => `• #${r.reportNumber} [${r.status}]: ${r.title} (${r.reportType})`).join('\n');
        }
        reply += '\n\nTap below to view full issue reports.';
        return {
          message: reply,
          reply,
          actions: repRes.action ? [repRes.action] : [],
          toolCall: repRes.action ? { targetRoute: repRes.action.route, targetName: repRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F10. AI Assistant Feedback
    if (intent === 'ai_feedback') {
      const fbRes = await executeAssistantTool(user, tenant, 'submit_ai_feedback', conversationState?.collectedDetails || {}, authorizedFeatures);
      return {
        message: 'Thank you for your feedback! It helps improve Nexa.',
        reply: 'Thank you for your feedback! It helps improve Nexa.',
        actions: [],
        toolCall: null,
        data: fbRes?.data || null,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // F11. User Settings & Preferences
    if (intent === 'user_settings' || text.includes('my setting') || text.includes('user preferences') || text.includes('notification preference')) {
      const setRes = await executeAssistantTool(user, tenant, 'get_my_settings_and_preferences', {}, authorizedFeatures);
      if (setRes?.success) {
        const d = setRes.data;
        const reply = synthesizeDataResponse('get_my_settings_and_preferences', d, conversationState?.collectedDetails || {});
        return {
          message: reply,
          reply,
          actions: setRes.action ? [setRes.action] : [],
          toolCall: setRes.action ? { targetRoute: setRes.action.route, targetName: setRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F12. Community Admin Analytics Summary
    if (intent === 'admin_analytics' || text.includes('community analytics') || text.includes('community stats') || text.includes('platform summary') || text.includes('executive summary')) {
      const anaRes = await executeAssistantTool(user, tenant, 'get_admin_analytics_summary', {}, authorizedFeatures);
      if (anaRes?.success) {
        const d = anaRes.data;
        const reply = synthesizeDataResponse('get_admin_analytics_summary', d, conversationState?.collectedDetails || {});
        return {
          message: reply,
          reply,
          actions: anaRes.action ? [anaRes.action] : [],
          toolCall: anaRes.action ? { targetRoute: anaRes.action.route, targetName: anaRes.action.targetName } : null,
          data: d,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // F13. Administration & Security Suite
    if (intent === 'admin_security_overview' || intent === 'admin_security') {
      const secRes = await executeAssistantTool(user, tenant, 'get_admin_security_summary', {}, authorizedFeatures);
      if (secRes?.success) {
        const d = secRes.data;
        const reply = synthesizeDataResponse('get_admin_security_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: secRes.action ? [secRes.action] : [],
          toolCall: secRes.action ? { targetRoute: secRes.action.route, targetName: secRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'admin_user_management') {
      const uRes = await executeAssistantTool(user, tenant, 'get_admin_users_overview', {}, authorizedFeatures);
      if (uRes?.success) {
        const d = uRes.data;
        const reply = synthesizeDataResponse('get_admin_users_overview', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: uRes.action ? [uRes.action] : [],
          toolCall: uRes.action ? { targetRoute: uRes.action.route, targetName: uRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'admin_unit_management') {
      const unitRes = await executeAssistantTool(user, tenant, 'get_unit_management_summary', {}, authorizedFeatures);
      if (unitRes?.success) {
        const d = unitRes.data;
        const reply = synthesizeDataResponse('get_unit_management_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: unitRes.action ? [unitRes.action] : [],
          toolCall: unitRes.action ? { targetRoute: unitRes.action.route, targetName: unitRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'admin_role_builder') {
      const roleRes = await executeAssistantTool(user, tenant, 'get_role_builder_summary', {}, authorizedFeatures);
      if (roleRes?.success) {
        const d = roleRes.data;
        const reply = synthesizeDataResponse('get_role_builder_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: roleRes.action ? [roleRes.action] : [],
          toolCall: roleRes.action ? { targetRoute: roleRes.action.route, targetName: roleRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'security_gate_console') {
      const gateRes = await executeAssistantTool(user, tenant, 'get_security_gate_status', {}, authorizedFeatures);
      if (gateRes?.success) {
        const d = gateRes.data;
        const reply = synthesizeDataResponse('get_security_gate_status', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: gateRes.action ? [gateRes.action] : [],
          toolCall: gateRes.action ? { targetRoute: gateRes.action.route, targetName: gateRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'security_gate_logs') {
      const gateLogsRes = await executeAssistantTool(user, tenant, 'get_security_gate_status', {}, authorizedFeatures);
      if (gateLogsRes?.success) {
        const d = gateLogsRes.data;
        const reply = synthesizeDataResponse('get_security_gate_status', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        const nav = {
          type: 'navigation',
          label: 'View Gate Logs',
          route: '/(resident)/visitor/admin-logs',
          targetName: 'Gate Activity Logs',
          category: 'security',
        };
        return {
          message: reply,
          reply,
          actions: [nav],
          toolCall: { targetRoute: nav.route, targetName: nav.targetName },
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'security_blacklist') {
      const blRes = await executeAssistantTool(user, tenant, 'get_visitor_blacklist_summary', {}, authorizedFeatures);
      if (blRes?.success) {
        const d = blRes.data;
        const reply = synthesizeDataResponse('get_visitor_blacklist_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: blRes.action ? [blRes.action] : [],
          toolCall: blRes.action ? { targetRoute: blRes.action.route, targetName: blRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'admin_audit_logs') {
      const audRes = await executeAssistantTool(user, tenant, 'get_audit_logs_summary', {}, authorizedFeatures);
      if (audRes?.success) {
        const d = audRes.data;
        const reply = synthesizeDataResponse('get_audit_logs_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: audRes.action ? [audRes.action] : [],
          toolCall: audRes.action ? { targetRoute: audRes.action.route, targetName: audRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    if (intent === 'admin_workspace_settings') {
      const wsRes = await executeAssistantTool(user, tenant, 'get_workspace_settings_summary', {}, authorizedFeatures);
      if (wsRes?.success) {
        const d = wsRes.data;
        const reply = synthesizeDataResponse('get_workspace_settings_summary', d, conversationState?.collectedDetails || {});
        conversationState = attachUniversalInteractiveOptions(conversationState, { user, tenant, authorizedFeatures });
        return {
          message: reply,
          reply,
          actions: wsRes.action ? [wsRes.action] : [],
          toolCall: wsRes.action ? { targetRoute: wsRes.action.route, targetName: wsRes.action.targetName } : null,
          data: {
            ...d,
            ...(conversationState.options ? { options: conversationState.options } : {}),
            ...(conversationState.interactiveConfig ? { interactiveConfig: conversationState.interactiveConfig } : {}),
          },
          options: conversationState.options,
          interactiveConfig: conversationState.interactiveConfig,
          status: 'success',
          conversationState: sanitizeConversationState(conversationState),
          requestId: correlationId,
        };
      }
    }

    // E-Identity: User Profile, Role, and Unit inquiries
    const isIdentityInquiry =
      /(who\s+am\s+i|what\s+is\s+my\s+name|what\s+is\s+my\s+role|what\s+(?:is|are)\s+my\s+roles?|which\s+(?:unit|flat|apartment|villa)\s+(?:do\s+i\s+live\s+in|am\s+i\s+in)|what\s+is\s+my\s+(?:unit|apartment|flat|villa)(?:\s+number)?|my\s+(?:unit|apartment|flat|villa)|my\s+profile|my\s+account\s+details)/i.test(
        text
      );
    if (isIdentityInquiry) {
      const userName =
        user?.name ||
        user?.fullName ||
        user?.username ||
        (user?.firstName ? `${user.firstName} ${user?.lastName || ''}`.trim() : '') ||
        'Resident';
      const userRole = user?.role || 'Resident';
      const unitNo = user?.unitNumber || user?.unit || user?.villaNumber || user?.flatNumber || user?.unitName || '';
      const orgName = tenant?.name || tenant?.orgName || user?.organizationName || user?.activeOrganizationName || '';

      let reply = `You are logged in as ${userName}, with the role of ${userRole}`;
      if (unitNo) {
        reply += ` residing in Unit ${unitNo}`;
      }
      if (orgName) {
        reply += ` at ${orgName}`;
      }
      reply += `. How can I assist you today?`;

      return {
        message: reply,
        reply,
        actions: [],
        toolCall: null,
        data: {
          userName,
          role: userRole,
          unit: unitNo || null,
          community: orgName || null,
        },
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // F. Direct navigation matching
    const matchedFeature = authorizedFeatures.find((f) => {
      const name = (f.name || '').toLowerCase();
      const id = (f.id || '').toLowerCase();
      return text.includes(name) || text.includes(id) || (f.route && text.includes(f.route.replace(/[()/_]/g, ' ')));
    });

    if (matchedFeature) {
      const reply = `I found ${matchedFeature.name} for you. Tap the card below to open it.`;
      const navAction = {
        type: 'navigation',
        label: `Open ${matchedFeature.name}`,
        route: matchedFeature.route,
        targetName: matchedFeature.name,
        category: matchedFeature.category,
      };
      return {
        message: reply,
        reply,
        actions: [navAction],
        toolCall: { targetRoute: matchedFeature.route, targetName: matchedFeature.name, category: matchedFeature.category },
        data: null,
        status: 'success',
        conversationState: sanitizeConversationState(conversationState),
        requestId: correlationId,
      };
    }

    // G. Understood, but the data could not be loaded
    const unavailable = unavailableReply(conversationState?.activeIntent, authorizedFeatures);
    if (unavailable) {
      return { ...unavailable, toolCall: null, conversationState: sanitizeConversationState(conversationState), requestId: correlationId };
    }

    // H. Default Conversational Greeting / General Assistance
    const defaultReply = 'Hello! I am your NAHOM Community Assistant. How can I assist you with your community today? You can ask me to check community expenses, view maintenance dues, book amenities, invite visitors, or raise maintenance tickets.';

    return {
      message: defaultReply,
      reply: defaultReply,
      actions: [],
      toolCall: null,
      data: null,
      status: 'success',
      conversationState: sanitizeConversationState(conversationState),
      requestId: correlationId,
    };
  }

  async executeTool(user, tenant, toolName, toolArgs = {}) {
    const authorizedFeatures = this.filterAuthorizedFeatures(user, tenant);
    return await executeAssistantTool(user, tenant, toolName, toolArgs, authorizedFeatures);
  }
}

export default new AIAssistantService();
